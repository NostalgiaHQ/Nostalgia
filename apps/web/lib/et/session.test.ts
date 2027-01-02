import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Transport } from "../game/transport/types";
import { STATE } from "../shared/connection";
import type { Engine, EngineHooks, Placed } from "./engine";
import { HUD_NAMES } from "./hud/numbers";
import {
  HIDDEN_FRAME_MS,
  type HudEars,
  type HudGame,
  openSession,
  RESIZE_WAIT_MS,
  type SessionDeps,
  STUCK_MS,
  LAST_WORDS_MS,
} from "./session";
import { startSetup } from "./setup";

const BOX = { width: 1440, height: 900, ratio: 2 };
const LIST = {
  base: "etmain",
  packs: [
    { name: "pak0.pk3", size: 1, tag: "t" },
    { name: "legacy.pk3", size: 1, tag: "u", folder: "legacy" },
  ],
};
const SPACE = 32;
const PROGRAM = { start: async () => ({}) as never, code: {} as WebAssembly.Module };

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** A session with a pretend engine and HUD. */
function open(over: Partial<SessionDeps<HudGame>> = {}) {
  const sent: number[][] = [];
  const link = { closed: false, close: (_reason: string) => {}, deliver: (_packet: ArrayBuffer) => {} };
  const transport: Transport = {
    ready: Promise.resolve(),
    send: (bytes) => void sent.push([...bytes]),
    onDatagram: (listener) => void (link.deliver = listener),
    onClose: (listener) => void (link.close = listener),
    close: () => void (link.closed = true),
  };
  const started: { hooks?: EngineHooks; packs?: Placed[]; size?: unknown } = {};
  /** The commands of each of the engine's frames. */
  const frame = () => {
    const commands: string[] = [];
    for (let next = started.hooks!.nextCommand(); next; next = started.hooks!.nextCommand()) commands.push(next);
    return commands;
  };
  const engine = {
    key: vi.fn(),
    turn: vi.fn(),
    resize: vi.fn(),
    ownHud: vi.fn(),
    send: vi.fn((_text: string) => true),
    sound: vi.fn(),
    frame: vi.fn(() => void frame()),
    packs: [{ size: 1, read: () => new Uint8Array(1) }],
  } satisfies Engine;
  const ears = {
    onHud: vi.fn(),
    onMarks: vi.fn(),
    onEvent: vi.fn(),
    onConfig: vi.fn(),
    onServerCommand: vi.fn(),
    onMap: vi.fn(),
    onPacks: vi.fn(),
  } satisfies HudEars;
  const setup = { ...startSetup(), name: "Mole" };
  const session = openSession<HudGame>({
    setup,
    adminKey: "k3y",
    box: BOX,
    transport,
    openHud: (game) => ({ hud: game, hooks: ears }),
    fetchEngine: async () => PROGRAM,
    listPacks: async () => LIST,
    loadPacks: async (list, install, { progress }) => {
      for (const pack of list.packs) install(pack, new Uint8Array(1));
      progress({ received: 2, total: 2, download: 0, name: null });
    },
    startEngine: async (_program, size, packs, hooks) => {
      Object.assign(started, { hooks, size, packs });
      return engine;
    },
    ...over,
  });
  const start = () => vi.advanceTimersByTimeAsync(0);
  const state = (now: number, message = "") => started.hooks!.onState(now, now === STATE.active ? 24 : 0, 0, message);
  const play = async () => {
    await start();
    frame();
    for (const now of [STATE.connecting, STATE.loading, STATE.primed, STATE.active]) state(now);
  };
  const lie = (wounded: number) => {
    const numbers = new Int32Array(HUD_NAMES.length);
    numbers[HUD_NAMES.indexOf("tapOut")] = wounded;
    started.hooks!.onHud(numbers);
  };
  return { session, setup, started, engine, ears, frame, start, state, play, lie, link, sent };
}

describe("joining", () => {
  it("goes from the engine and the packs to the map and the game", async () => {
    const { session, started, engine, ears, frame, start, state } = open();
    const steps: string[] = [];
    session.subscribe(() => {
      const { step } = session.snapshot();
      if (steps.at(-1) !== step) steps.push(step);
    });
    expect(session.snapshot().step).toBe("engine");
    await start();
    expect(started.packs!.map(({ folder, name }) => `${folder}/${name}`)).toEqual([
      "etmain/pak0.pk3",
      "legacy/legacy.pk3",
    ]);
    expect(started.size).toEqual({ width: 1728, height: 1080 });
    expect(engine.ownHud).toHaveBeenCalledWith(true);
    expect(ears.onPacks).toHaveBeenCalledWith(engine.packs);
    // The engine reports itself disconnected before it reads the command to connect.
    state(STATE.disconnected);
    expect(session.snapshot().step).toBe("map");
    expect(frame().at(-1)).toMatch(/^connect /);
    for (const now of [STATE.connecting, STATE.connected, STATE.loading, STATE.primed, STATE.active]) state(now);
    expect(steps).toEqual(["files", "map", "join", "playing"]);
    expect(session.snapshot()).toMatchObject({ ping: 24, played: true, files: { received: 2 } });
  });

  it("carries packets both ways, each its own copy", async () => {
    const { started, start, link, sent } = open();
    await start();
    const heap = Uint8Array.from([1, 2, 3]);
    started.hooks!.netSend(heap.subarray(1));
    heap.fill(0);
    expect(sent).toEqual([[2, 3]]);
    link.deliver(Uint8Array.from([9]).buffer);
    expect(started.hooks!.netRecv(heap, 0, 3)).toBe(1);
    expect(heap[0]).toBe(9);
  });

  it("opens the connection only after the packs are here", async () => {
    let asked = false;
    let loaded: () => void = () => {};
    const transport = {
      get ready() {
        asked = true;
        return Promise.resolve();
      },
      send() {},
      onDatagram() {},
      onClose() {},
      close() {},
    };
    const { start } = open({ transport, loadPacks: () => new Promise<void>((resolve) => (loaded = resolve)) });
    await start();
    expect(asked).toBe(false);
    loaded();
    await start();
    expect(asked).toBe(true);
  });

  it("starts with what was changed during the downloads", async () => {
    let loaded: () => void = () => {};
    const { session, setup, started, frame, start } = open({
      loadPacks: () => new Promise<void>((resolve) => (loaded = resolve)),
    });
    await start();
    session.change({ ...setup, name: "Badger", size: "720" });
    loaded();
    await start();
    expect(started.size).toEqual({ width: 1152, height: 720 });
    expect(frame()[0]).toBe('set name "Badger"');
  });

  it("ends with what went wrong", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { session, start } = open({ listPacks: () => Promise.reject(Error("The server has no game files.")) });
    await start();
    expect(session.snapshot()).toMatchObject({ step: "ended", reason: "The server has no game files." });
  });

  it("gives up on a server that never answers, and at once on one that is full or wants another password", async () => {
    const quiet = open();
    await quiet.start();
    quiet.state(STATE.connecting);
    await vi.advanceTimersByTimeAsync(STUCK_MS);
    expect(quiet.session.snapshot().reason).toBe("The server isn't answering.");

    const full = open();
    await full.start();
    full.state(STATE.challenging);
    full.started.hooks!.line("     812 Server is full.");
    expect(full.session.snapshot().reason).toBe("The server is full.");
    expect(full.frame()).toContain("disconnect");

    const locked = open();
    await locked.start();
    locked.state(STATE.connecting);
    locked.state(STATE.disconnected, "Invalid password");
    expect(locked.session.snapshot().reason).toMatch(/password/i);
  });

  it("leaves again when the player went while the engine was starting", async () => {
    let run: (engine: Engine) => void = () => {};
    const { session, engine, started, frame, start } = open({
      startEngine: async (_program, _size, _packs, hooks) => {
        started.hooks = hooks;
        return new Promise<Engine>((resolve) => (run = resolve));
      },
    });
    await start();
    void session.leave();
    run(engine);
    await start();
    const commands = frame();
    expect(commands.indexOf("disconnect")).toBeGreaterThan(commands.findIndex((one) => one.startsWith("connect ")));
    expect(engine.ownHud).not.toHaveBeenCalled();
  });
});

describe("in the game", () => {
  it("counts the engine's frames", async () => {
    const { session, frame, play } = open();
    await play();
    await vi.advanceTimersByTimeAsync(1000);
    for (let i = 0; i < 120; i++) frame();
    await vi.advanceTimersByTimeAsync(1000);
    expect(session.snapshot().fps).toBe(120);
  });

  it("shows the wait for the next map", async () => {
    const { session, state, play } = open();
    await play();
    state(STATE.connected);
    expect(session.snapshot()).toMatchObject({ step: "map", played: true });
    state(STATE.active);
    expect(session.snapshot().step).toBe("playing");
  });

  it("changes the settings at once, the name only when it is another, and the size after a moment", async () => {
    const { session, setup, engine, frame, play } = open();
    await play();
    session.change({ ...setup, weapon: false });
    expect(frame()).toContain("set cg_drawGun 0");
    session.change({ ...setup, name: "Badger", size: "720" });
    expect(frame()[0]).toBe('set name "Badger"');
    expect(engine.resize).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(RESIZE_WAIT_MS);
    expect(engine.resize.mock.calls).toEqual([[{ width: 1152, height: 720 }]]);
  });

  it("waits for a window on the move, and does nothing when it comes back", async () => {
    const { session, engine, play } = open();
    await play();
    for (const width of [1400, 1200, 1000]) session.resize({ ...BOX, width });
    await vi.advanceTimersByTimeAsync(RESIZE_WAIT_MS);
    expect(engine.resize).toHaveBeenCalledTimes(1);
    session.resize({ ...BOX, width: 900 });
    session.resize({ ...BOX, width: 1000 });
    await vi.advanceTimersByTimeAsync(RESIZE_WAIT_MS);
    expect(engine.resize).toHaveBeenCalledTimes(1);
  });

  it("takes the player's keys and mouse, and starts the sound with their first press", async () => {
    const { session, engine, play } = open();
    // Before the engine runs there is nobody to tell.
    session.controls.key(119, true);
    session.controls.pressed();
    await play();
    session.controls.key(119, true);
    session.controls.turn(4, -2);
    session.controls.pressed();
    expect(engine.key.mock.calls).toEqual([[119, true]]);
    expect(engine.turn).toHaveBeenCalledWith(4, -2);
    expect(engine.sound).toHaveBeenCalledWith(true);
  });

  it("asks before a wounded player gives up", async () => {
    const { session, engine, ears, lie, play } = open();
    await play();
    lie(1);
    expect(ears.onHud).toHaveBeenCalledTimes(1);
    session.controls.key(SPACE, true);
    expect(session.snapshot().givingUp).toBe(true);
    expect(engine.key).not.toHaveBeenCalled();
    session.controls.key(SPACE, false);
    expect(session.snapshot().givingUp).toBe(false);
    session.giveUp();
    expect(engine.send).toHaveBeenCalledWith("forcetapout");
    lie(0);
    session.controls.key(SPACE, true);
    expect(engine.key).toHaveBeenCalledWith(SPACE, true);
  });

  it("gives the HUD the engine, commands and everything it tells", async () => {
    const { session, started, engine, ears, frame, play } = open();
    expect([session.hud.engine(), session.hud.send("score")]).toEqual([null, false]);
    await play();
    expect(session.hud.engine()).toBe(engine);
    expect(session.hud.send("score")).toBe(true);
    session.hud.run("set cg_x 1", "set cg_y 2");
    expect(frame()).toEqual(["set cg_x 1", "set cg_y 2"]);
    const hooks = started.hooks!;
    hooks.onConfig(-1, "oasis");
    hooks.onMap("{}");
    hooks.onMarks(new Int32Array(1));
    hooks.onEvent("death", 1, 2, 3, 4, "");
    hooks.onServerCommand('chat "hello"');
    for (const heard of [ears.onConfig, ears.onMap, ears.onMarks, ears.onEvent, ears.onServerCommand])
      expect(heard).toHaveBeenCalledTimes(1);
  });

  it("stays connected behind another tab, in silence", async () => {
    const { session, engine, play } = open();
    await play();
    session.away(true);
    expect(engine.sound).toHaveBeenLastCalledWith(false);
    await vi.advanceTimersByTimeAsync(3 * HIDDEN_FRAME_MS);
    expect(engine.frame).toHaveBeenCalledTimes(3);
    session.away(false);
    expect(engine.sound).toHaveBeenLastCalledWith(true);
    await vi.advanceTimersByTimeAsync(3 * HIDDEN_FRAME_MS);
    expect(engine.frame).toHaveBeenCalledTimes(3);
  });
});

describe("the end of a game", () => {
  it("says why the engine left the server", async () => {
    const { session, state, play, link } = open();
    await play();
    state(STATE.disconnected, "Server Disconnected - player kicked");
    expect(session.snapshot()).toMatchObject({
      step: "ended",
      reason: expect.stringMatching(/^You were kicked from the server/),
      fps: 0,
    });
    await vi.advanceTimersByTimeAsync(1000);
    expect(link.closed).toBe(true);
  });

  it("comes when the connection drops, and stays the first reason", async () => {
    const { session, started, state, play, link } = open();
    await play();
    link.close("gone");
    state(STATE.disconnected, "");
    started.hooks!.onStop(null);
    expect(session.snapshot().reason).toBe("The connection to the server was lost.");
  });

  it("is the server's own, where that comes with the connection's end, and else that it was lost", async () => {
    const stopped = open();
    await stopped.play();
    stopped.link.close("gone");
    await vi.advanceTimersByTimeAsync(100);
    expect(stopped.session.snapshot().step).toBe("playing");
    stopped.state(STATE.disconnected, "Server disconnected - Server quit");
    await vi.advanceTimersByTimeAsync(LAST_WORDS_MS);
    expect(stopped.session.snapshot().reason).toBe("The server ended the game.");

    const cut = open();
    await cut.play();
    cut.link.close("gone");
    await vi.advanceTimersByTimeAsync(LAST_WORDS_MS);
    expect(cut.session.snapshot()).toMatchObject({ step: "ended", reason: "The connection to the server was lost." });
  });

  it("comes when the engine breaks down or has nothing to draw with, and asks nothing more of a dead engine", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = open();
    await broken.play();
    broken.started.hooks!.onCrash(new Error("unreachable"));
    expect(broken.session.snapshot().reason).toBe("The game stopped working.");
    broken.session.close();
    broken.session.controls.key(119, true);
    expect(broken.engine.frame).not.toHaveBeenCalled();
    expect(broken.engine.key).not.toHaveBeenCalled();

    const dark = open();
    await dark.start();
    dark.state(STATE.loading);
    dark.started.hooks!.onGraphicsLost();
    expect(dark.session.snapshot().reason).toContain("stopped drawing");
  });

  it("tells the server before the page goes, also on a computer that draws slowly", async () => {
    const said: string[] = [];
    const { session, engine, frame, play, link } = open();
    await play();
    engine.frame.mockImplementation(() => void said.push(...frame()));
    let left = false;
    void session.leave().then(() => (left = true));
    // At once: the browser's next frame may come after the page has gone.
    expect(said).toContain("disconnect");
    expect(link.closed).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect([left, link.closed]).toEqual([true, true]);
  });

  it("tells the server also when the tab closes, in a frame of its own", async () => {
    const said: string[] = [];
    const { session, engine, frame, play } = open();
    await play();
    engine.frame.mockImplementation(() => void said.push(...frame()));
    session.close();
    expect(said).toContain("disconnect");
  });
});
