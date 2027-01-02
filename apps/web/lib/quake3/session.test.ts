import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Transport } from "../game/transport/types";
import { STATE } from "../shared/connection";
import type { EngineHooks } from "./engine";
import { openSession, REASON_WAIT_MS, RESIZE_WAIT_MS, type SessionDeps, STUCK_MS } from "./session";
import { startSetup } from "./setup";

const BOX = { width: 1440, height: 900, ratio: 2 };
const LIST = { base: "demoq3", packs: [{ name: "pak0.pk3", size: 1, tag: "t" }] };

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** A session with a pretend engine: `hooks` is the page's side of it once it has started. */
function open(over: Partial<SessionDeps> = {}) {
  const sent: number[][] = [];
  const link = { closed: false, close: (_reason: string) => {}, deliver: (_packet: ArrayBuffer) => {} };
  const transport: Transport = {
    ready: Promise.resolve(),
    send: (bytes) => void sent.push([...bytes]),
    onDatagram: (listener) => void (link.deliver = listener),
    onClose: (listener) => void (link.close = listener),
    close: () => void (link.closed = true),
  };
  const engine: { hooks?: EngineHooks; files?: string[]; size?: unknown } = {};
  const setup = { ...startSetup(), name: "BunnyHop" };
  const session = openSession({
    setup,
    adminKey: "k3y",
    box: BOX,
    transport,
    fetchEngine: async () => ({ start: async () => {}, code: {} as WebAssembly.Module }),
    listPacks: async () => LIST,
    loadPacks: async (list, install, { progress }) => {
      install(list.packs[0]!, new Uint8Array(1));
      progress({ received: 1, total: 1, download: 0, name: null });
    },
    startEngine: async (_program, size, packs, hooks) => {
      Object.assign(engine, { hooks, size, files: [...packs.files.keys()] });
    },
    ...over,
  });
  /** One frame of the engine: the commands it was given. */
  const frame = () => {
    const commands: string[] = [];
    for (let next = engine.hooks!.nextCommand(); next; next = engine.hooks!.nextCommand()) commands.push(next);
    return commands;
  };
  const started = () => vi.advanceTimersByTimeAsync(0);
  const play = async () => {
    await started();
    frame();
    for (const state of [STATE.connecting, STATE.loading, STATE.primed]) engine.hooks!.onState(state, 0);
    engine.hooks!.onState(STATE.active, 24);
  };
  return { session, setup, engine, frame, started, play, link, sent };
}

describe("joining", () => {
  it("goes from the engine and the packs to the map and the game", async () => {
    const { session, engine, frame, started } = open();
    const steps: string[] = [];
    session.subscribe(() => {
      const { step } = session.snapshot();
      if (steps.at(-1) !== step) steps.push(step);
    });
    expect(session.snapshot().step).toBe("engine");
    await started();
    expect(engine.files).toEqual(["pak0.pk3"]);
    expect(engine.size).toEqual({ width: 1728, height: 1080 });
    // The engine reports itself disconnected before it reads the command to connect.
    engine.hooks!.onState(STATE.disconnected, 0);
    expect(session.snapshot().step).toBe("map");
    expect(frame().at(-1)).toMatch(/^connect /);
    for (const state of [STATE.connecting, STATE.connected, STATE.loading, STATE.primed])
      engine.hooks!.onState(state, 0);
    engine.hooks!.onState(STATE.active, 24);
    expect(steps).toEqual(["files", "map", "join", "playing"]);
    expect(session.snapshot()).toMatchObject({ ping: 24, played: true, files: { received: 1 } });
  });

  it("carries packets both ways, each its own copy", async () => {
    const { engine, started, link, sent } = open();
    await started();
    const heap = Uint8Array.from([1, 2, 3]);
    engine.hooks!.netSend(heap.subarray(1));
    heap.fill(0);
    expect(sent).toEqual([[2, 3]]);
    link.deliver(Uint8Array.from([9]).buffer);
    expect(engine.hooks!.netRecv(heap, 0, 3)).toBe(1);
    expect(heap[0]).toBe(9);
  });

  it("opens the connection only after the packs are here", async () => {
    let ready = false;
    let loaded: () => void = () => {};
    const transport = {
      get ready() {
        ready = true;
        return Promise.resolve();
      },
      send() {},
      onDatagram() {},
      onClose() {},
      close() {},
    };
    const { started } = open({ transport, loadPacks: () => new Promise<void>((resolve) => (loaded = resolve)) });
    await started();
    expect(ready).toBe(false);
    loaded();
    await started();
    expect(ready).toBe(true);
  });

  it("ends with what went wrong", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { session, started } = open({ listPacks: () => Promise.reject(Error("The server has no game files.")) });
    await started();
    expect(session.snapshot()).toMatchObject({ step: "ended", reason: "The server has no game files." });
  });

  it("gives up on a server that never answers, and on a full one at once", async () => {
    const quiet = open();
    await quiet.started();
    quiet.engine.hooks!.onState(STATE.connecting, 0);
    await vi.advanceTimersByTimeAsync(STUCK_MS);
    expect(quiet.session.snapshot().reason).toBe("The server isn't answering.");

    const full = open();
    await full.started();
    full.engine.hooks!.onState(STATE.challenging, 0);
    full.engine.hooks!.line("Server is full");
    expect(full.session.snapshot().reason).toBe("The server is full.");
  });
});

describe("in the game", () => {
  it("counts the engine's frames", async () => {
    const { session, frame, play } = open();
    await play();
    await vi.advanceTimersByTimeAsync(1000);
    for (let i = 0; i < 144; i++) frame();
    await vi.advanceTimersByTimeAsync(1000);
    expect(session.snapshot().fps).toBe(144);
  });

  it("shows the wait for the next map", async () => {
    const { session, engine, play } = open();
    await play();
    engine.hooks!.onState(STATE.connected, 0);
    expect(session.snapshot()).toMatchObject({ step: "map", played: true });
    engine.hooks!.onState(STATE.active, 20);
    expect(session.snapshot().step).toBe("playing");
  });

  it("changes the weapon and the mouse at once, and restarts the picture only for another size", async () => {
    const { session, setup, frame, play } = open();
    await play();
    session.change({ ...setup, weapon: false });
    expect(frame()).toContain("set cg_drawGun 0");
    session.change({ ...setup, weapon: false, size: "720" });
    expect(frame()).toEqual([]);
    await vi.advanceTimersByTimeAsync(RESIZE_WAIT_MS);
    const commands = frame();
    expect(commands).toContain("set r_customheight 720");
    expect(commands.indexOf("vid_restart")).toBeLessThan(
      commands.findIndex((one) => one.startsWith("set sensitivity")),
    );
  });

  it("waits for a window on the move, and does nothing when it comes back", async () => {
    const { session, frame, play } = open();
    await play();
    for (const width of [1400, 1200, 1000]) session.resize({ ...BOX, width });
    await vi.advanceTimersByTimeAsync(RESIZE_WAIT_MS);
    expect(frame().filter((one) => one === "vid_restart")).toHaveLength(1);
    session.resize({ ...BOX, width: 900 });
    session.resize({ ...BOX, width: 1000 });
    await vi.advanceTimersByTimeAsync(RESIZE_WAIT_MS);
    expect(frame()).toEqual([]);
  });
});

describe("the end of a game", () => {
  it("says why the engine left the server", async () => {
    const { session, engine, frame, play, link } = open();
    await play();
    engine.hooks!.onState(STATE.disconnected, 0);
    expect(session.snapshot().step).toBe("playing");
    expect(frame()).toEqual(["com_errorMessage"]);
    engine.hooks!.line('"com_errorMessage" is:"Server disconnected - was kicked^7"');
    expect(session.snapshot()).toMatchObject({ step: "ended", reason: "You were kicked from the server.", fps: 0 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(link.closed).toBe(true);
  });

  it("ends without a reason when the engine gives none", async () => {
    const { session, engine, play } = open();
    await play();
    engine.hooks!.onState(STATE.disconnected, 0);
    await vi.advanceTimersByTimeAsync(REASON_WAIT_MS);
    expect(session.snapshot().reason).toBe("The game left the server.");
  });

  it("comes when the connection drops, and stays the first reason", async () => {
    const { session, engine, play, link } = open();
    await play();
    link.close("gone");
    engine.hooks!.onState(STATE.disconnected, 0);
    engine.hooks!.onExit(0);
    expect(session.snapshot().reason).toBe("The connection to the server was lost.");
  });

  it("comes at once when the browser takes the graphics away, during the join too", async () => {
    const { session, engine, started } = open();
    await started();
    engine.hooks!.onState(STATE.loading, 0);
    engine.hooks!.onGraphicsLost();
    expect(session.snapshot()).toMatchObject({ step: "ended", reason: expect.stringContaining("stopped drawing") });
  });

  it("tells the server before the page goes", async () => {
    const { session, frame, play, link } = open();
    await play();
    let left = false;
    void session.leave().then(() => (left = true));
    expect(frame()).toContain("disconnect");
    expect(link.closed).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect([left, link.closed]).toEqual([true, true]);
  });
});
