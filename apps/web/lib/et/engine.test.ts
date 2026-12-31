import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_GRAPHICS } from "../game/engine/graphics";
import type { EngineFiles } from "../shared/engineFiles";
import {
  type EngineHooks,
  type EngineModule,
  type EngineOptions,
  fetchEngine,
  type Placed,
  startEngine,
} from "./engine";

const nothing = () => {};
const HOOKS: EngineHooks = {
  onHud: nothing,
  onMarks: nothing,
  onEvent: nothing,
  onConfig: nothing,
  onServerCommand: nothing,
  onMap: nothing,
  netSend: nothing,
  netRecv: () => 0,
  nextCommand: () => undefined,
  onState: nothing,
  onStop: nothing,
  line: nothing,
  onCrash: nothing,
  onGraphicsLost: nothing,
};

/** A pretend engine, and what the page did with it. */
async function start(over: Partial<EngineHooks> = {}, packs: Placed[] = []) {
  const did: unknown[][] = [];
  const written = new Map<string, Uint8Array>();
  const FS: EngineFiles = {
    mkdirTree: (path) => void did.push(["folder", path]),
    writeFile: (path, data, options) => {
      did.push(["file", path, options]);
      written.set(path, data);
    },
    open: (path) => ({ path }),
    read: (file, into, offset, length, at) => {
      into.set(written.get((file as { path: string }).path)!.subarray(at, at + length), offset);
      return length;
    },
    close: nothing,
  };
  const later = vi.fn(() => 7);
  const page = Object.assign(new EventTarget(), { requestAnimationFrame: later as typeof requestAnimationFrame });
  const audioContext = {
    state: "suspended" as AudioContextState,
    resume: async () => void (audioContext.state = "running"),
    suspend: async () => void (audioContext.state = "suspended"),
  };
  const frame = vi.fn();
  const program: EngineModule = {
    FS,
    ccall: (name, _result, _types, [text]) => {
      did.push([name, text]);
      return text === "no" ? 0 : 1;
    },
    _Web_Key: (key, down) => void did.push(["key", key, down]),
    _Web_Mouse: (dx, dy) => void did.push(["mouse", dx, dy]),
    _Web_Resize: (width, height) => void did.push(["resize", width, height]),
    _Web_OwnHud: (on) => void did.push(["hud", on]),
    resumeMainLoop: () => void page.requestAnimationFrame(frame),
    SDL2: { audioContext },
  };
  let options: EngineOptions | undefined;
  const canvas = Object.assign(new EventTarget(), { id: "", width: 0, height: 0 });
  const engine = await startEngine(
    {
      start: async (given) => {
        options = given;
        for (const run of given.preRun) run(program);
        return program;
      },
      code: {} as WebAssembly.Module,
    },
    canvas as unknown as HTMLCanvasElement,
    { width: 1727, height: 1080 },
    packs,
    { ...HOOKS, ...over },
    page as unknown as Window,
  );
  return { engine, did, written, canvas, page, later, frame, audioContext, options: options! };
}

afterEach(() => void vi.unstubAllGlobals());

describe("fetching the engine", () => {
  it("stops at once on a computer without WebGL 2, the only kind it draws with", async () => {
    const fetched = vi.fn();
    const kinds: string[] = [];
    vi.stubGlobal("fetch", fetched);
    vi.stubGlobal("document", {
      createElement: () => ({
        getContext: (kind: string) => {
          kinds.push(kind);
          return null;
        },
      }),
    });
    await expect(fetchEngine("http://play/", new AbortController().signal)).rejects.toThrow(NO_GRAPHICS);
    expect(kinds).toEqual(["webgl2"]);
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe("starting the engine", () => {
  it("hands each pack over without a copy, in its own folder, before the program runs", async () => {
    const base = new Uint8Array([1, 2, 3]);
    const packs: Placed[] = [
      { folder: "etmain", name: "pak0.pk3", data: base },
      { folder: "legacy", name: "legacy.pk3", data: new Uint8Array([9]) },
    ];
    const { did, written, engine } = await start({}, packs);
    expect(did).toEqual([
      ["folder", "/home"],
      ["folder", "/etmain"],
      ["file", "/etmain/pak0.pk3", { canOwn: true }],
      ["folder", "/legacy"],
      ["file", "/legacy/legacy.pk3", { canOwn: true }],
    ]);
    expect(written.get("/etmain/pak0.pk3")).toBe(base);
    // The page holds on to none of them.
    expect(packs).toEqual([]);
    expect(engine.packs.map(({ size }) => size)).toEqual([3, 1]);
    expect([...(await engine.packs[0]!.read(1, 2))]).toEqual([2, 3]);
  });

  it("gives the canvas the size the engine is told, and the name it looks for", async () => {
    const { canvas, options } = await start();
    expect(canvas.id).toBe("canvas");
    expect([canvas.width, canvas.height]).toEqual([1726, 1080]);
    expect(options.arguments).toContain("1726");
  });

  it("tells of a crash, whichever way it comes, and of lost graphics", async () => {
    const onCrash = vi.fn();
    const onGraphicsLost = vi.fn();
    const { page, canvas, options } = await start({ onCrash, onGraphicsLost });
    const fault = (error: unknown) => page.dispatchEvent(Object.assign(new Event("error"), { error }));
    fault(new TypeError("of the page"));
    expect(onCrash).not.toHaveBeenCalled();
    fault(new WebAssembly.RuntimeError("unreachable"));
    options.onAbort("no memory");
    expect(onCrash).toHaveBeenCalledTimes(2);
    canvas.dispatchEvent(new Event("webglcontextlost"));
    expect(onGraphicsLost).toHaveBeenCalledTimes(1);
  });
});

describe("the packs for the page to read", () => {
  it("are in the engine's own order: by name, and the game's code over them", async () => {
    const name = (folder: string, file: string, size: number): Placed => ({
      folder,
      name: file,
      data: new Uint8Array(size),
    });
    const { engine } = await start({}, [
      name("legacy", "a.pk3", 4),
      name("etmain", "pak1.pk3", 3),
      name("etmain", "PAK0.pk3", 2),
      name("etmain", "mp_bin.pk3", 1),
    ]);
    expect(engine.packs.map(({ size }) => size)).toEqual([1, 2, 3, 4]);
  });
});

describe("the running engine", () => {
  it("takes keys, the mouse, a size, the page's HUD and commands", async () => {
    const { engine, did } = await start();
    did.length = 0;
    engine.key(119, true);
    engine.key(119, false);
    engine.turn(-3, 4);
    engine.resize({ width: 1281, height: 720 });
    engine.ownHud(true);
    expect([engine.send("team r 1"), engine.send("no")]).toEqual([true, false]);
    expect(did).toEqual([
      ["key", 119, 1],
      ["key", 119, 0],
      ["mouse", -3, 4],
      ["resize", 1280, 720],
      ["hud", 1],
      ["Web_Send", "team r 1"],
      ["Web_Send", "no"],
    ]);
  });

  it("runs a frame when the browser gives none", async () => {
    const { engine, page, later, frame } = await start();
    engine.frame();
    expect(frame).toHaveBeenCalledTimes(1);
    expect(later).not.toHaveBeenCalled();
    expect(page.requestAnimationFrame).toBe(later);
  });

  it("starts and stops its sound", async () => {
    const { engine, audioContext } = await start();
    const resume = vi.spyOn(audioContext, "resume");
    engine.sound(true);
    engine.sound(true);
    expect(audioContext.state).toBe("running");
    expect(resume).toHaveBeenCalledTimes(1);
    engine.sound(false);
    expect(audioContext.state).toBe("suspended");
    audioContext.state = "closed";
    engine.sound(true);
    expect(resume).toHaveBeenCalledTimes(1);
  });
});
