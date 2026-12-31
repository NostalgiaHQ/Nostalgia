// One game on the page, from the press of Play to its end: it fetches the engine and the packs, starts the engine, joins
// the server and follows the connection. The page reads `snapshot` and calls the rest. The engine can start once in a
// page's life, so another game is another page load. Quake III Arena's by itself; a game on its engine brings what it
// does its own way (`SessionGame`).
import type { Transport } from "../game/transport/types";
import { joiningAt } from "../shared/connection";
import { type MapPacks, type MapShelf, openShelf, packsFor, type Place } from "../shared/mapPacks";
import type { Pack, PackDeps, PackList } from "../shared/packs";
import { type Box, pictureSize, type PictureSize, type Size } from "../shared/pictureSize";
import { type GameView, NOT_STARTED, type ScreenSession } from "../shared/screen";
import { commandQueue, packetQueue } from "../shared/queues";
import { joinCommands, resizeCommands, viewCommands } from "./commands";
import { ASK_REASON, endedBecause, missingMapIn, reasonIn, refusalIn } from "./connection";
import type { EngineHooks, EngineProgram, EngineStart } from "./engine";
import { type HudGame, QUAKE3 } from "./hud/game";
import { type HudLink, openHud } from "./hud/link";
import type { HudState } from "./hud/match";
import type { Quake3Setup } from "./setup";

/** The part of a player's setup the session itself reads. */
type AnySetup = { size: PictureSize; hud: boolean };

/** What sets a game on this engine apart. */
export type SessionGame<Setup extends AnySetup, S extends HudState> = {
  /** Its id, for the browser's console. */
  id: string;
  hud: HudGame<S>;
  /** What the engine is told once it runs, as joinCommands says. */
  join(setup: Setup, box: Box, adminKey?: string, serverPassword?: string): string[];
  /** What may change during the game. */
  view(setup: Setup, box: Box): string[];
  settings?: readonly [string, string][];
  /** It has a pack for each map, so the player gets each as it is needed. */
  maps?: MapPacks;
  /** A vote for a map as the game words it, with the map's name as its first group. */
  votedMap?: RegExp;
};

const QUAKE3_GAME: SessionGame<Quake3Setup, HudState> = {
  id: "quake3",
  hud: QUAKE3,
  join: joinCommands,
  view: viewCommands,
};

export type Session<Setup = Quake3Setup, S extends HudState = HudState> = ScreenSession<Setup> & {
  /** The match, for our HUD over the game. */
  hud: HudLink<S>;
};

export type SessionDeps<Setup = Quake3Setup> = {
  setup: Setup;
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
  startEngine(program: EngineProgram, size: Size, packs: EngineStart, hooks: EngineHooks): Promise<void>;
  /** Where the server is now, or null when it can't say. For a game with packs by map. */
  place?(): Promise<Place | null>;
};

/** A new picture size starts the renderer again, so a window on the move is waited for. */
export const RESIZE_WAIT_MS = 300;
/** A join that gets no further for this long has failed. A large map takes a slow computer some seconds. */
export const STUCK_MS = 45_000;
/** How long the engine has to say why it left the server. */
export const REASON_WAIT_MS = 500;
/** How long the goodbye has to reach the server: a few frames. */
export const GOODBYE_MS = 150;
/** The server's page asks the game server for its map every 2 s, so a new map is asked about after that. */
export const PLACE_WAIT_MS = 3000;

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const openSession = (deps: SessionDeps): Session => openGameSession(QUAKE3_GAME, deps);

export function openGameSession<Setup extends AnySetup, S extends HudState>(
  game: SessionGame<Setup, S>,
  deps: SessionDeps<Setup>,
): Session<Setup, S> {
  let { setup, box } = deps;
  const { transport } = deps;
  const stop = new AbortController();
  const packets = packetQueue();
  let frames = 0;
  const commands = commandQueue(() => frames++);
  const { hooks: hudHooks, ...hud } = openHud(commands.run, setup.hud, game.hud);
  const listeners = new Set<() => void>();
  let view: GameView = NOT_STARTED;
  let running = false;
  let leaving = false;
  /** The engine has begun to connect: it starts disconnected, before it has read the command to. */
  let joined = false;
  /** The size the engine draws at, or will once it has read its commands. */
  let drawn: Size = pictureSize(setup, box);
  let resizing: ReturnType<typeof setTimeout> | undefined;
  let stuck: ReturnType<typeof setTimeout> | undefined;
  let asking: ReturnType<typeof setTimeout> | undefined;
  let looking: ReturnType<typeof setTimeout> | undefined;
  /** The packs of single maps, once the first ones are here. */
  let shelf: MapShelf | undefined;
  /** The map the engine had no pack for, until it plays: it is fetched once. */
  let missed: string | null = null;

  const show = (next: Partial<GameView>) => {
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
    for (const timer of [resizing, stuck, asking, looking]) clearTimeout(timer);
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

  /** Brings a map's pack while the player plays. What fails here is tried again when the map starts. */
  function ahead(map: string | null | undefined): void {
    if (map) void shelf?.bring(map).catch(() => {});
  }

  /** A map has started: the next one's pack comes while it plays. */
  function lookAhead(): void {
    clearTimeout(looking);
    if (!shelf || !deps.place) return;
    looking = setTimeout(() => void deps.place?.().then((place) => ahead(place?.next)), PLACE_WAIT_MS);
  }

  /** The server went to a map whose pack didn't come ahead of it. It is fetched now, and the player joins again. */
  async function fetchMap(map: string): Promise<void> {
    clearTimeout(asking);
    asking = undefined;
    joined = false;
    missed = map;
    show({ step: "files", files: null });
    if (!(await shelf?.bring(map, (files) => view.step === "files" && show({ files }))))
      throw Error(`This server is on ${map}, and has no files of that map for players.`);
    stop.signal.throwIfAborted();
    show({ step: "map" });
    watch();
    // For the same map the engine wouldn't look for packs again by itself: starting its renderer again does that.
    commands.run("vid_restart", ...game.join(setup, box, deps.adminKey, deps.serverPassword));
  }

  function failed(error: unknown): void {
    if (view.step === "ended") return;
    console.error(`[${game.id}]`, error);
    end(message(error));
  }

  // Players vote on a map: it may be next.
  const { votedMap } = game;
  if (votedMap) hud.store.subscribe(() => ahead(votedMap.exec(hud.store.get().vote?.text ?? "")?.[1]));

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
        if (view.step !== "playing") {
          missed = null;
          lookAhead();
        }
        show({ step: at, ping, played: true });
      } else if (at !== "none") {
        if (at !== view.step) watch();
        show({ step: at, ping: 0, fps: 0 });
      } else if (joined) askReason();
      if (at !== "none") joined = true;
    },
    line(text) {
      const reason = asking ? reasonIn(text) : null;
      const map = reason === null ? null : missingMapIn(reason);
      if (map && shelf && map !== missed) return void fetchMap(map).catch(failed);
      if (reason !== null) return end(endedBecause(reason));
      const refused = view.step === "map" ? refusalIn(text) : null;
      if (refused) end(refused);
    },
    onAbort: (reason) => {
      console.error(`[${game.id}] the engine stopped:`, reason);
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
    let put = (name: string, data: Uint8Array): void => void files.set(name, data);
    const load = (list: PackList, progress: PackDeps["progress"]) =>
      deps.loadPacks(list, (pack, data) => put(pack.name, data), { signal, progress });
    const packs = deps.listPacks(signal).then(async (list) => {
      const place = game.maps && (await deps.place?.());
      if (game.maps && !place) throw Error("The server couldn't say which map it is on.");
      const first = game.maps && place ? packsFor(list, place.map, game.maps) : list;
      await load(first, (progress) => show({ files: progress }));
      if (game.maps && place) shelf = openShelf(list, game.maps, place.map, load);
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
    commands.run(...game.join(setup, box, deps.adminKey, deps.serverPassword));
    running = true;
    watch();
    await deps.startEngine(
      program,
      drawn,
      { base, files, settings: game.settings },
      {
        ...hooks,
        onStore: (store) => void (put = store),
      },
    );
  }
  // `end` aborts the rest, whose own errors then say nothing new.
  void join().catch(failed);

  function applyView(): void {
    if (running) commands.run(...game.view(setup, box));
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
