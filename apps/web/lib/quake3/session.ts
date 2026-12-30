// One game of Quake III Arena on the page, from the press of Play to its end: it fetches the engine and the packs, starts
// the engine, joins the server and follows the connection. The page reads `snapshot` and calls the rest. The engine can
// start once in a page's life, so another game is another page load.
import type { Transport } from "../game/transport/types";
import { type Box, joinCommands, pictureSize, resizeCommands, type Size, viewCommands } from "./commands";
import { ASK_REASON, endedBecause, joiningAt, reasonIn, refusalIn } from "./connection";
import { commandQueue, type EngineHooks, type EngineProgram, packetQueue } from "./engine";
import { type HudLink, openHud } from "./hud/link";
import type { Pack, PackDeps, PackList, PackProgress } from "./packs";
import type { Quake3Setup } from "./setup";

/** What the player waits for now, in this order; then the game, and its end. */
export type Step = "engine" | "files" | "map" | "join" | "playing" | "ended";

export type SessionView = {
  step: Step;
  /** The packs' way here, once the server has listed them. */
  files: PackProgress | null;
  /** The game has shown since the join, so a wait now is for the next map. */
  played: boolean;
  /** Frames the engine drew in the last second, and the way to the server and back in milliseconds. 0 outside a game. */
  fps: number;
  ping: number;
  /** Why the game ended, once it has. */
  reason: string | null;
};

export type Session = {
  /** The match, for our HUD over the game. */
  hud: HudLink;
  snapshot(): SessionView;
  subscribe(changed: () => void): () => void;
  /** The player changed their setup during the game. */
  change(setup: Quake3Setup): void;
  /** The canvas fills another box: the window changed size, or went full screen. */
  resize(box: Box): void;
  /** Leaves the server. Resolves once it has been told, so the page may go. */
  leave(): Promise<void>;
};

export type SessionDeps = {
  setup: Quake3Setup;
  box: Box;
  /** This browser's secret for the server, by which it knows its admins again. */
  adminKey?: string;
  /** The password of a server that has one. */
  serverPassword?: string;
  transport: Transport;
  fetchEngine(signal: AbortSignal): Promise<EngineProgram>;
  listPacks(signal: AbortSignal): Promise<PackList>;
  loadPacks(
    list: PackList,
    install: (pack: Pack, data: Uint8Array) => void,
    deps: Pick<PackDeps, "signal" | "progress">,
  ): Promise<void>;
  startEngine(
    program: EngineProgram,
    size: Size,
    packs: { base: string; files: Map<string, Uint8Array> },
    hooks: EngineHooks,
  ): Promise<void>;
};

/** A new picture size starts the renderer again, so a window on the move is waited for. */
export const RESIZE_WAIT_MS = 300;
/** A join that gets no further for this long has failed. A large map takes a slow computer some seconds. */
export const STUCK_MS = 45_000;
/** How long the engine has to say why it left the server. */
export const REASON_WAIT_MS = 500;
/** How long the goodbye has to reach the server: a few frames. */
export const GOODBYE_MS = 150;

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function openSession(deps: SessionDeps): Session {
  let { setup, box } = deps;
  const { transport } = deps;
  const stop = new AbortController();
  const packets = packetQueue();
  let frames = 0;
  const commands = commandQueue(() => frames++);
  const { hooks: hudHooks, ...hud } = openHud(commands.run, setup.hud);
  const listeners = new Set<() => void>();
  let view: SessionView = { step: "engine", files: null, played: false, fps: 0, ping: 0, reason: null };
  let running = false;
  let leaving = false;
  /** The engine has begun to connect: it starts disconnected, before it has read the command to. */
  let joined = false;
  /** The size the engine draws at, or will once it has read its commands. */
  let drawn: Size = pictureSize(setup, box);
  let resizing: ReturnType<typeof setTimeout> | undefined;
  let stuck: ReturnType<typeof setTimeout> | undefined;
  let asking: ReturnType<typeof setTimeout> | undefined;

  const show = (next: Partial<SessionView>) => {
    if (view.step === "ended") return;
    view = { ...view, ...next };
    for (const changed of listeners) changed();
  };

  const counting = setInterval(() => {
    const fps = frames;
    frames = 0;
    if (view.step === "playing" && fps !== view.fps) show({ fps });
  }, 1000);

  function end(reason: string): void {
    if (view.step === "ended") return;
    for (const timer of [resizing, stuck, asking]) clearTimeout(timer);
    clearInterval(counting);
    // The engine goes on with its own menu, unseen: silence it.
    if (running) commands.run("set s_volume 0", "set s_musicvolume 0", "disconnect");
    stop.abort();
    show({ step: "ended", reason, fps: 0, ping: 0 });
    // Nothing more to send but the goodbye.
    setTimeout(() => transport.close(), GOODBYE_MS);
  }

  /** Starts the wait for the next step again. */
  function watch(): void {
    clearTimeout(stuck);
    stuck = setTimeout(() => end("The server isn't answering."), STUCK_MS);
  }

  /** The engine left the server: it knows why, and answers in its console (`line`). */
  function askReason(): void {
    clearTimeout(stuck);
    commands.run(ASK_REASON);
    asking = setTimeout(() => end(endedBecause("")), REASON_WAIT_MS);
  }

  const hooks: EngineHooks = {
    ...hudHooks,
    netSend: (bytes) => transport.send(bytes.slice()),
    netRecv: (heap, at, max) => packets.take(heap, at, max),
    nextCommand: commands.next,
    onState(state, ping) {
      if (view.step === "ended" || asking) return;
      const at = joiningAt(state);
      if (at === "playing") {
        clearTimeout(stuck);
        show({ step: at, ping, played: true });
      } else if (at !== "none") {
        if (at !== view.step) watch();
        show({ step: at, ping: 0, fps: 0 });
      } else if (joined) askReason();
      if (at !== "none") joined = true;
    },
    line(text) {
      const reason = asking ? reasonIn(text) : null;
      if (reason !== null) return end(endedBecause(reason));
      const refused = view.step === "map" ? refusalIn(text) : null;
      if (refused) end(refused);
    },
    onAbort: (reason) => {
      console.error("[quake3] the engine stopped:", reason);
      end("The game stopped working.");
    },
    onGraphicsLost: () => end("The browser stopped drawing the game. Its graphics may have run out of memory."),
    // `quit` in the console.
    onExit: () => end("The game was closed."),
  };

  async function join(): Promise<void> {
    const { signal } = stop;
    const files = new Map<string, Uint8Array>();
    const engine = deps.fetchEngine(signal).then((program) => {
      show({ step: "files" });
      return program;
    });
    const packs = deps.listPacks(signal).then(async (list) => {
      await deps.loadPacks(list, (pack, data) => files.set(pack.name, data), {
        signal,
        progress: (progress) => show({ files: progress }),
      });
      return list;
    });
    const [program, { base }] = await Promise.all([engine, packs]);
    signal.throwIfAborted();
    show({ step: "map" });
    // Only now: the server's ticket lasts a minute, and downloads may take longer.
    transport.onDatagram(packets.push);
    transport.onClose(() => end("The connection to the server was lost."));
    await transport.ready;
    signal.throwIfAborted();
    // What was changed or resized during the downloads counts too.
    drawn = pictureSize(setup, box);
    commands.run(...joinCommands(setup, box, deps.adminKey, deps.serverPassword));
    running = true;
    watch();
    await deps.startEngine(program, drawn, { base, files }, hooks);
  }
  // `end` aborts the rest, whose own errors then say nothing new.
  void join().catch((error: unknown) => {
    if (view.step === "ended") return;
    console.error("[quake3]", error);
    end(message(error));
  });

  function applyView(): void {
    if (running) commands.run(...viewCommands(setup, box));
  }

  function applySize(): void {
    clearTimeout(resizing);
    resizing = setTimeout(() => {
      const next = pictureSize(setup, box);
      if (!running || (next.width === drawn.width && next.height === drawn.height)) return;
      drawn = next;
      commands.run(...resizeCommands(next));
      applyView();
    }, RESIZE_WAIT_MS);
  }

  return {
    hud,
    snapshot: () => view,
    subscribe(changed) {
      listeners.add(changed);
      return () => void listeners.delete(changed);
    },
    change(next) {
      const sized = next.size !== setup.size;
      setup = next;
      hud.show(setup.hud);
      // The mouse's speed depends on the picture's size, so with a new size it waits for that.
      if (sized) applySize();
      else applyView();
    },
    resize(next) {
      box = next;
      applySize();
    },
    async leave() {
      if (leaving) return;
      leaving = true;
      end("You left the server.");
      await new Promise((resolve) => setTimeout(resolve, GOODBYE_MS));
    },
  };
}
