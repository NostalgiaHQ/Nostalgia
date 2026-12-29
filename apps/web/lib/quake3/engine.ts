// ioquake3 in the page (our build of it: github.com/NostalgiaHQ/Nostalgia-ioquake3, NOSTALGIA.md there). The engine asks
// the page for its packets and console commands once a frame, and tells it how the connection goes.
import { requireGraphics } from "../game/engine/graphics";
import type { Size } from "./commands";
import { engineArguments } from "./commands";
import type { HudHooks } from "./hud/link";
import type { PackFile } from "./hud/portraits";

/** What the engine's script gives once it runs. */
export type EngineFiles = {
  mkdirTree(path: string): void;
  writeFile(path: string, data: Uint8Array, options?: { canOwn?: boolean }): void;
  open(path: string, flags: "r"): object;
  read(file: object, into: Uint8Array, offset: number, length: number, at: number): number;
  close(file: object): void;
};

/** What our build of ioquake3 takes from the page, beside Emscripten's own settings. */
export type EngineOptions = Omit<HudHooks, "onPacks"> & {
  canvas: HTMLCanvasElement;
  arguments: string[];
  print(line: string): void;
  printErr(line: string): void;
  /** A packet for the server. It is a view into the engine's memory: copy it to keep it. */
  netSend(bytes: Uint8Array): void;
  /** Writes the next packet from the server at `at` and returns its length, or 0 when none waits. */
  netRecv(heap: Uint8Array, at: number, max: number): number;
  /** The next console command, or nothing: that ends the frame's commands. */
  nextCommand(): string | undefined;
  onState(state: number, ping: number): void;
  onAbort(reason: unknown): void;
  onExit(code: number): void;
  preRun: ((module: { FS: EngineFiles }) => void)[];
  instantiateWasm(imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance) => void): object;
};
export type StartEngine = (options: EngineOptions) => Promise<unknown>;
export type EngineProgram = { start: StartEngine; code: WebAssembly.Module };

/** Packets from the server until the engine's next frame takes them. */
export type PacketQueue = {
  push(packet: ArrayBuffer): void;
  take(heap: Uint8Array, at: number, max: number): number;
};

/**
 * A tab in the background draws no frames, so nothing takes the packets: past this many the oldest go, as they would
 * from a socket's full buffer.
 */
export const MAX_WAITING = 512;

export function packetQueue(limit = MAX_WAITING): PacketQueue {
  let waiting: ArrayBuffer[] = [];
  let first = 0;
  return {
    push(packet) {
      waiting.push(packet);
      if (waiting.length - first > limit) first++;
      // Moves the queue to the front now and then, not at every packet.
      if (first > limit) {
        waiting = waiting.slice(first);
        first = 0;
      }
    },
    take(heap, at, max) {
      while (first < waiting.length) {
        const packet = waiting[first++]!;
        if (first === waiting.length) {
          waiting = [];
          first = 0;
        }
        // The engine reads an empty answer as no more packets, so one it can't take is passed over.
        if (packet.byteLength === 0 || packet.byteLength > max) continue;
        heap.set(new Uint8Array(packet), at);
        return packet.byteLength;
      }
      return 0;
    },
  };
}

export type CommandQueue = {
  run(...commands: string[]): void;
  /** The engine's `nextCommand`. */
  next(): string | undefined;
};

/** Console commands until the engine asks. It asks until there is none, once a frame, so `frame` counts its frames. */
export function commandQueue(frame: () => void = () => {}): CommandQueue {
  const waiting: string[] = [];
  return {
    run: (...commands) => void waiting.push(...commands),
    next() {
      const command = waiting.shift();
      if (command === undefined) frame();
      return command;
    },
  };
}

/** Fetches the engine from beside the page and compiles it as it arrives. Fails first where it couldn't draw. */
export async function fetchEngine(base: string, signal: AbortSignal): Promise<EngineProgram> {
  // ioquake3 asks for WebGL 2, then makes do with WebGL 1.
  requireGraphics(["webgl2", "webgl"]);
  const script = new URL("ioquake3.js", base).href;
  const code = fetch(new URL("ioquake3.wasm", base), { signal });
  const [module, compiled] = await Promise.all([
    // A bundler leaves an address it can't know alone.
    import(/* webpackIgnore: true */ /* @vite-ignore */ script) as Promise<{ default: StartEngine }>,
    WebAssembly.compileStreaming(code),
  ]);
  return { start: module.default, code: compiled };
}

export type EngineHooks = Pick<
  EngineOptions,
  "netSend" | "netRecv" | "nextCommand" | "onState" | "onAbort" | "onExit"
> &
  HudHooks & {
    line(text: string): void;
    /** The browser took the canvas's graphics away: the engine can't draw again in this page. */
    onGraphicsLost(): void;
  };

/** A pack where the engine has it, read a part at a time. */
const packIn = (FS: EngineFiles, path: string, size: number): PackFile => ({
  size,
  read(at, length) {
    const bytes = new Uint8Array(length);
    const file = FS.open(path, "r");
    try {
      FS.read(file, bytes, 0, length, at);
    } finally {
      FS.close(file);
    }
    return bytes;
  },
});

/** Starts the engine on `canvas` with the packs in `files`, by name, in the folder `base`. */
export async function startEngine(
  { start, code }: EngineProgram,
  canvas: HTMLCanvasElement,
  size: Size,
  { base, files }: { base: string; files: Map<string, Uint8Array> },
  { line, onGraphicsLost, onPacks, ...hooks }: EngineHooks,
): Promise<void> {
  canvas.addEventListener("webglcontextlost", onGraphicsLost, { once: true });
  await start({
    ...hooks,
    canvas,
    arguments: engineArguments(base, size),
    print: line,
    printErr: line,
    preRun: [
      ({ FS }) => {
        FS.mkdirTree(`/${base}`);
        // The engine's file system takes each buffer as it is: a pack is never in memory twice.
        const packs: PackFile[] = [];
        for (const [name, data] of files) {
          const path = `/${base}/${name}`;
          packs.push(packIn(FS, path, data.length));
          FS.writeFile(path, data, { canOwn: true });
        }
        files.clear();
        onPacks(packs);
      },
    ],
    instantiateWasm(imports, done) {
      WebAssembly.instantiate(code, imports).then(done, hooks.onAbort);
      return {};
    },
  });
}
