import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_GRAPHICS } from "../game/engine/graphics";
import type { EngineFiles } from "../shared/engineFiles";
import type { PackFile } from "../shared/packFiles";
import { type EngineOptions, fetchEngine, startEngine } from "./engine";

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
