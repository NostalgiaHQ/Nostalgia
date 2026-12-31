// One game of Enemy Territory on the page, from the press of Play to its end: it fetches the engine and the packs, starts
// the engine, joins the server and follows the connection. The page reads `snapshot` and calls the rest. The engine can
// start once in a page's life, so another game is another page load.
import type { Transport } from "../game/transport/types";
import { joiningAt } from "../shared/connection";
import type { JoinView } from "../shared/join";
import { folderOf, type Pack, type PackDeps, type PackList } from "../shared/packs";
import type { PackFile } from "../shared/packFiles";
import { type Box, pictureSize, type Size } from "../shared/pictureSize";
import { commandQueue, packetQueue } from "../shared/queues";
import { GIVE_UP, joinCommands, LEAVE, nameCommand, viewCommands } from "./commands";
import { endedBecause, refusalIn } from "./connection";
import type { Engine, EngineHooks, EngineProgram, HudHooks, Placed } from "./engine";
import { HUD_NAMES } from "./hud/numbers";
import { type Controls, jumpHold } from "./input";
import type { EtSetup } from "./setup";
import type { Tab } from "./tab";

export type SessionView = JoinView & {
  /** Frames the engine drew in the last second, and the way to the server and back in milliseconds. 0 outside a game. */
  fps: number;
  ping: number;
  /** What is over the game and how the player is: SCREEN's bits (connection.ts). */
  screen: number;
  /** The player lies wounded and holds the jump key down: they may want to give up, and the page asks (`giveUp`). */
  givingUp: boolean;
  /** Why the game ended, once it has. */
  reason: string | null;
};

/** What a HUD may do with the game. */
export type HudGame = {
  /** Console commands, for the engine's next frame. */
  run(...commands: string[]): void;
  /** A command for the server, at once. False when it can't be sent now: it may be tried again. */
  send(text: string): boolean;
  /** The running engine with the game's files, or null before it runs. */
  engine(): Engine | null;
};

/** What a HUD hears: the engine's hooks, and the game's files once the engine has them. */
export type HudEars = HudHooks & { onPacks?(packs: readonly PackFile[]): void };

/** The page's own HUD, and what it wants to hear. */
export type OpenHud<Hud> = (game: HudGame) => { hud: Hud; hooks: HudEars };

export type Session<Hud> = Tab & {
  /** The match, for our HUD over the game. */
  hud: Hud;
  /** Where the player's keys and mouse go (input.ts). */
  controls: Controls;
  snapshot(): SessionView;
  subscribe(changed: () => void): () => void;
  /** The player changed their setup during the game. */
  change(setup: EtSetup): void;
  /** The canvas fills another box: the window changed size, or went full screen. */
  resize(box: Box): void;
  /** The wounded player waits for no medic, and comes back with the next reinforcements. */
  giveUp(): void;
  /** Leaves the server. Resolves once it has been told, so the page may go. */
  leave(): Promise<void>;
};

export type SessionDeps<Hud> = {
  setup: EtSetup;
  box: Box;
  /** This browser's secret for the server, by which it knows the player again. */
  adminKey?: string;
  /** The password of a server that has one. */
  serverPassword?: string;
  transport: Transport;
  openHud: OpenHud<Hud>;
  fetchEngine(signal: AbortSignal): Promise<EngineProgram>;
  listPacks(signal: AbortSignal): Promise<PackList>;
  loadPacks(
    list: PackList,
    install: (pack: Pack, data: Uint8Array) => void,
    deps: Pick<PackDeps, "signal" | "progress">,
  ): Promise<void>;
  startEngine(program: EngineProgram, size: Size, packs: Placed[], hooks: EngineHooks): Promise<Engine>;
};

/** A window on the move is waited for: each new size makes the engine lay out its picture again. */
export const RESIZE_WAIT_MS = 150;
/** A join that gets no further for this long has failed. A large map takes a slow computer some seconds. */
export const STUCK_MS = 45_000;
/** How long the goodbye has to reach the server: a few frames. */
export const GOODBYE_MS = 150;
/**
 * A server that stops says so, and then the connection drops. The engine reads that in a frame or two, so it has this long
 * to give the reason.
 */
export const LAST_WORDS_MS = 600;
const LOST = "The connection to the server was lost.";
/** How often a hidden page runs a frame. The server lets go of a player it hears nothing from for a minute. */
export const HIDDEN_FRAME_MS = 1000;

/** Which of the player's numbers is not 0 while a jump would send them, wounded, to wait for the reinforcements. */
const TAP_OUT = HUD_NAMES.indexOf("tapOut");

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function openSession<Hud>(deps: SessionDeps<Hud>): Session<Hud> {
  let { setup, box } = deps;
  const { transport } = deps;
  const stop = new AbortController();
  const packets = packetQueue();
  let frames = 0;
  const commands = commandQueue(() => frames++);
  const listeners = new Set<() => void>();
  let view: SessionView = {
    step: "engine",
    files: null,
    played: false,
    fps: 0,
    ping: 0,
    screen: 0,
    givingUp: false,
    reason: null,
  };
  /** The engine, while it runs. */
  let engine: Engine | null = null;
  let leaving = false;
  /** The engine has begun to connect: it starts disconnected, before it has read the command to. */
  let joined = false;
  /** The connection has dropped, and the engine may still say why. */
  let lost = false;
  /** The size the engine draws at. */
  let drawn: Size = pictureSize(setup, box);
  let resizing: ReturnType<typeof setTimeout> | undefined;
  let stuck: ReturnType<typeof setTimeout> | undefined;
  let unseen: ReturnType<typeof setInterval> | undefined;

  const {
    hud,
    hooks: { onPacks, ...hudHooks },
  } = deps.openHud({
    run: commands.run,
    send: (text) => engine?.send(text) ?? false,
    engine: () => engine,
  });
  const jump = jumpHold(
    (number, down) => engine?.key(number, down),
    (givingUp) => show({ givingUp }),
  );

  function show(next: Partial<SessionView>): void {
    if (view.step === "ended") return;
    view = { ...view, ...next };
    for (const changed of listeners) changed();
  }

  const counting = setInterval(() => {
    const fps = frames;
    frames = 0;
    if (view.step === "playing" && fps !== view.fps) show({ fps });
  }, 1000);

  /** `stopped`: the engine runs no more. Otherwise it says goodbye, also one that starts only now. */
  function end(reason: string, stopped = false): void {
    if (view.step === "ended") return;
    for (const timer of [resizing, stuck]) clearTimeout(timer);
    for (const timer of [counting, unseen]) clearInterval(timer);
    if (stopped) engine = null;
    else commands.run(...LEAVE);
    stop.abort();
    show({ step: "ended", reason, fps: 0, ping: 0, screen: 0, givingUp: false });
    // Nothing more to send but the goodbye.
    setTimeout(() => transport.close(), GOODBYE_MS);
  }

  /**
   * The player goes. The engine says goodbye in a frame, which it runs here: the browser draws none for a page on its way
   * out, and on a slow computer the next one may come after GOODBYE_MS.
   */
  function goodbye(): void {
    if (view.step === "ended") return;
    end("You left the server.");
    engine?.frame();
  }

  /** Starts the wait for the next step again. */
  function watch(): void {
    clearTimeout(stuck);
    stuck = setTimeout(() => end("The server isn't answering."), STUCK_MS);
  }

  const hooks: EngineHooks = {
    ...hudHooks,
    onHud(numbers) {
      jump.wounded((numbers[TAP_OUT] ?? 0) !== 0);
      hudHooks.onHud(numbers);
    },
    netSend: (bytes) => transport.send(bytes.slice()),
    netRecv: (heap, at, max) => packets.take(heap, at, max),
    nextCommand: commands.next,
    onState(state, ping, screen, said) {
      const at = joiningAt(state);
      if (at === "none") {
        if (joined) end(!said && lost ? LOST : endedBecause(said));
        return;
      }
      joined = true;
      if (at === "playing") {
        clearTimeout(stuck);
        show({ step: at, ping, screen, played: true });
        return;
      }
      if (at !== view.step) watch();
      jump.wounded(false);
      show({ step: at, ping: 0, fps: 0, screen });
    },
    line(text) {
      const refused = view.step === "map" ? refusalIn(text) : null;
      if (refused) end(refused);
    },
    onStop(error) {
      if (error) console.error("[et] the engine stopped:", error);
      end(error ? "The game stopped working." : "The game was closed.", true);
    },
    onCrash(reason) {
      console.error("[et] the engine broke down:", reason);
      end("The game stopped working.", true);
    },
    onGraphicsLost: () => end("The browser stopped drawing the game. Its graphics may have run out of memory."),
  };

  async function join(): Promise<void> {
    const { signal } = stop;
    const placed: Placed[] = [];
    const engineHere = deps.fetchEngine(signal).then((program) => {
      show({ step: "files" });
      return program;
    });
    const packsHere = deps
      .listPacks(signal)
      .then((list) =>
        deps.loadPacks(
          list,
          (pack, data) => void placed.push({ folder: folderOf(list, pack), name: pack.name, data }),
          { signal, progress: (progress) => show({ files: progress }) },
        ),
      );
    const [program] = await Promise.all([engineHere, packsHere]);
    signal.throwIfAborted();
    show({ step: "map" });
    // Only now: the server's ticket lasts a minute, and downloads may take longer.
    transport.onDatagram(packets.push);
    transport.onClose(() => {
      lost = true;
      setTimeout(() => end(LOST), LAST_WORDS_MS);
    });
    await transport.ready;
    signal.throwIfAborted();
    // What was changed or resized during the downloads counts too.
    drawn = pictureSize(setup, box);
    commands.run(...joinCommands(setup, deps.adminKey, deps.serverPassword));
    watch();
    const running = await deps.startEngine(program, drawn, placed, hooks);
    if (view.step === "ended") return;
    engine = running;
    engine.ownHud(true);
    onPacks?.(engine.packs);
  }
  // `end` aborts the rest, whose own errors then say nothing new.
  void join().catch((error: unknown) => {
    if (view.step === "ended") return;
    console.error("[et]", error);
    end(message(error), true);
  });

  function applySize(): void {
    clearTimeout(resizing);
    resizing = setTimeout(() => {
      const next = pictureSize(setup, box);
      if (!engine || view.step === "ended" || (next.width === drawn.width && next.height === drawn.height)) return;
      drawn = next;
      engine.resize(next);
    }, RESIZE_WAIT_MS);
  }

  return {
    hud,
    controls: {
      key: (number, down) => jump.key(number, down),
      turn: (dx, dy) => engine?.turn(dx, dy),
      pressed: () => engine?.sound(true),
    },
    snapshot: () => view,
    subscribe(changed) {
      listeners.add(changed);
      return () => void listeners.delete(changed);
    },
    change(next) {
      const before = setup;
      setup = next;
      if (view.step === "ended") return;
      if (engine) {
        if (next.name !== before.name) commands.run(nameCommand(next));
        commands.run(...viewCommands(next));
      }
      if (next.size !== before.size) applySize();
    },
    resize(next) {
      box = next;
      applySize();
    },
    giveUp: () => void engine?.send(GIVE_UP),
    away(hidden) {
      clearInterval(unseen);
      if (view.step === "ended") return;
      engine?.sound(!hidden);
      if (hidden) unseen = setInterval(() => engine?.frame(), HIDDEN_FRAME_MS);
    },
    close: goodbye,
    async leave() {
      if (leaving) return;
      leaving = true;
      goodbye();
      await new Promise((resolve) => setTimeout(resolve, GOODBYE_MS));
    },
  };
}
