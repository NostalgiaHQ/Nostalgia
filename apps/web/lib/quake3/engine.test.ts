import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_GRAPHICS } from "../game/engine/graphics";
import { commandQueue, type EngineFiles, type EngineOptions, fetchEngine, packetQueue, startEngine } from "./engine";
import type { PackFile } from "./hud/portraits";

const packet = (...bytes: number[]) => Uint8Array.from(bytes).buffer;

describe("packets for the engine", () => {
  it("are taken in order, into the engine's memory, until none waits", () => {
    const queue = packetQueue();
    queue.push(packet(1, 2));
    queue.push(packet(3));
    const heap = new Uint8Array(8);
    expect(queue.take(heap, 4, 4)).toBe(2);
    expect([...heap]).toEqual([0, 0, 0, 0, 1, 2, 0, 0]);
    expect(queue.take(heap, 0, 4)).toBe(1);
    expect(queue.take(heap, 0, 4)).toBe(0);
  });

  it("pass over one the engine has no room for, instead of stopping at it", () => {
    const queue = packetQueue();
    queue.push(packet(1, 2, 3));
    queue.push(packet());
    queue.push(packet(9));
    const heap = new Uint8Array(4);
    expect(queue.take(heap, 0, 2)).toBe(1);
    expect(heap[0]).toBe(9);
  });

  it("lose the oldest while a hidden tab takes none", () => {
    const queue = packetQueue(3);
    for (let i = 1; i <= 50; i++) queue.push(packet(i));
    const heap = new Uint8Array(1);
    const taken: number[] = [];
    while (queue.take(heap, 0, 1)) taken.push(heap[0]!);
    expect(taken).toEqual([48, 49, 50]);
  });
});

describe("commands for the engine", () => {
  it("go one at a time, and an empty answer ends a frame", () => {
    const frame = vi.fn();
    const queue = commandQueue(frame);
    queue.run("set a 1", "vid_restart");
    expect([queue.next(), queue.next()]).toEqual(["set a 1", "vid_restart"]);
    expect(frame).not.toHaveBeenCalled();
    expect(queue.next()).toBeUndefined();
    expect(frame).toHaveBeenCalledTimes(1);
  });
});

describe("fetching the engine", () => {
  afterEach(() => void vi.unstubAllGlobals());

  it("stops at once on a computer that can't draw it", async () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
    await expect(fetchEngine("http://play/", new AbortController().signal)).rejects.toThrow(NO_GRAPHICS);
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe("starting the engine", () => {
  it("hands each pack over without a copy, in the folder the server reads", async () => {
    const files = new Map([["pak0.pk3", new Uint8Array([1])]]);
    const pack = files.get("pak0.pk3");
    const made: unknown[][] = [];
    const close = vi.fn();
    const onPacks = vi.fn<(packs: readonly PackFile[]) => void>();
    const FS: EngineFiles = {
      mkdirTree: (path) => void made.push([path]),
      writeFile: (path, data, options) => void made.push([path, data, options]),
      open: (path) => ({ path }),
      read: (_file, into, offset, length, at) => {
        into.set(pack!.subarray(at, at + length), offset);
        return length;
      },
      close,
    };
    let options: EngineOptions | undefined;
    const line = vi.fn();
    const canvas = new EventTarget();
    const onGraphicsLost = vi.fn();
    await startEngine(
      {
        start: async (given) => {
          options = given;
          for (const run of given.preRun) run({ FS });
        },
        code: {} as WebAssembly.Module,
      },
      canvas as unknown as HTMLCanvasElement,
      { width: 1728, height: 1080 },
      { base: "demoq3", files },
      {
        line,
        onGraphicsLost,
        netSend: () => {},
        netRecv: () => 0,
        nextCommand: () => undefined,
        onState: () => {},
        onAbort: () => {},
        onExit: () => {},
        onSnap: () => {},
        onEvent: () => {},
        onConfig: () => {},
        onServerCommand: () => {},
        onPacks,
      },
    );
    const [read] = onPacks.mock.calls[0]![0];
    expect(read!.size).toBe(1);
    expect([...read!.read(0, 1)]).toEqual([1]);
    expect(close).toHaveBeenCalledTimes(1);
    expect(made).toEqual([["/demoq3"], ["/demoq3/pak0.pk3", pack, { canOwn: true }]]);
    expect(files.size).toBe(0);
    expect(options?.arguments).toContain("demoq3");
    options?.printErr("said");
    expect(line).toHaveBeenCalledWith("said");
    canvas.dispatchEvent(new Event("webglcontextlost"));
    expect(onGraphicsLost).toHaveBeenCalledTimes(1);
  });
});
