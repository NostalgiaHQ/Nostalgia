// ioquake3 in the page (our build of it: github.com/NostalgiaHQ/Nostalgia-ioquake3, NOSTALGIA.md there). The engine asks
// the page for its packets and console commands once a frame, and tells it how the connection goes.
import { type EngineFiles, packIn } from "../shared/engineFiles";
import { type EngineProgram as Program, fetchProgram } from "../shared/engineProgram";
import type { PackFile } from "../shared/packFiles";
import type { Size } from "../shared/pictureSize";
import { engineArguments } from "./commands";
import type { HudHooks } from "./hud/link";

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
export type EngineProgram = Program<StartEngine>;

/** Fetches the engine from beside the page. ioquake3 asks for WebGL 2, then makes do with WebGL 1. */
export const fetchEngine = (base: string, signal: AbortSignal): Promise<EngineProgram> =>
  fetchProgram("ioquake3", ["webgl2", "webgl"], base, signal);

export type EngineHooks = Pick<
  EngineOptions,
  "netSend" | "netRecv" | "nextCommand" | "onState" | "onAbort" | "onExit"
> &
  HudHooks & {
    line(text: string): void;
    /** The browser took the canvas's graphics away: the engine can't draw again in this page. */
    onGraphicsLost(): void;
  };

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
