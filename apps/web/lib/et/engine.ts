// ET: Legacy in the page (our build of it: github.com/NostalgiaHQ, web/ in the fork). The engine asks the page for its
// packets and console commands once a frame, tells it how the connection goes and what a HUD needs, and leaves the keys
// and the mouse to it. The hooks are listed at the top of the fork's web/page.c and web/hud.c.
import { type EngineFiles, packIn } from "../shared/engineFiles";
import { type EngineProgram as Program, fetchProgram } from "../shared/engineProgram";
import type { PackFile } from "../shared/packFiles";
import type { Size } from "../shared/pictureSize";
import { engineArguments, enginePicture, GAME_CODE, HOME } from "./commands";

/** What the engine tells a HUD of the page's own (web/hud.c). */
export type HudHooks = {
  /** The player's numbers, after each picture in which one of them changed. */
  onHud(numbers: Int32Array): void;
  /** Who and what is where, after each snapshot of the match. */
  onMarks(numbers: Int32Array): void;
  onEvent(kind: string, a: number, b: number, c: number, d: number, text: string): void;
  /** A configstring that is new; -1 with the map's name first, when all of them follow. */
  onConfig(index: number, text: string): void;
  onServerCommand(text: string): void;
  /** Once a map: what the map is, as JSON. */
  onMap(json: string): void;
};

/** What our build takes from the page, beside Emscripten's own settings. */
export type EngineOptions = HudHooks & {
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
  /** When one of them changes. `screen` is of SCREEN's bits; `message` says why the last game ended. */
  onState(state: number, ping: number, screen: number, message: string): void;
  /** The game has ended for good; null after a plain quit. Nothing runs after this. */
  onStop(error: string | null): void;
  onAbort(reason: unknown): void;
  preRun: ((module: { FS: EngineFiles }) => void)[];
  instantiateWasm(imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance) => void): object;
};

/** The running program, as Emscripten gives it. */
export type EngineModule = {
  FS: EngineFiles;
  ccall(name: string, result: "number" | null, types: "string"[], values: string[]): number;
  _Web_Key(key: number, down: number): void;
  _Web_Mouse(dx: number, dy: number): void;
  _Web_Resize(width: number, height: number): void;
  _Web_OwnHud(on: number): void;
  resumeMainLoop?(): void;
  SDL2?: { audioContext?: Pick<AudioContext, "state" | "resume" | "suspend"> };
};
export type StartEngine = (options: EngineOptions) => Promise<EngineModule>;
export type EngineProgram = Program<StartEngine>;

/** Fetches the engine from beside the page. It draws with WebGL 2 only. */
export const fetchEngine = (base: string, signal: AbortSignal): Promise<EngineProgram> =>
  fetchProgram("etjs", ["webgl2"], base, signal);

/** What the page does with the running engine. */
export type Engine = {
  /** A key or a button by the game's own number (keys.ts). */
  key(number: number, down: boolean): void;
  /** The mouse moved this far. The game's sensitivity applies. */
  turn(dx: number, dy: number): void;
  resize(size: Size): void;
  /** The page draws the HUD, and the game's own and its menus stay shut; everything is told again. */
  ownHud(on: boolean): void;
  /** A command for the server, sent at once. False when it can't be now: outside a match, too long, or too many wait. */
  send(text: string): boolean;
  /** Browsers start a page's sound only in the player's own press; and it is silent while the page can't be seen. */
  sound(on: boolean): void;
  /** Runs a frame now, commands and all. A page that closes, or is hidden, gets none from the browser. */
  frame(): void;
  /** The game's files on this device, in the order the engine has them. A later one's come before an earlier one's. */
  packs: readonly PackFile[];
};

export type EngineHooks = HudHooks &
  Pick<EngineOptions, "netSend" | "netRecv" | "nextCommand" | "onState" | "onStop"> & {
    line(text: string): void;
    /** The engine broke down: nothing runs after this. */
    onCrash(reason: unknown): void;
    /** The browser took the canvas's graphics away: the engine can't draw again in this page. */
    onGraphicsLost(): void;
  };

/** A pack in the folder the engine reads it from. */
export type Placed = { folder: string; name: string; data: Uint8Array };

/** What the engine compares of a pack: the folder of the game's code comes after the game's own, then the name. */
const rank = ({ folder, name }: Placed): string => `${folder === GAME_CODE ? 1 : 0}${name.toUpperCase()}`;

/** The packs as the engine sorts them (FS_AddGameDirectory). */
const inEngineOrder = (packs: readonly Placed[]): Placed[] =>
  packs.toSorted((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0));

type Page = Pick<Window, "addEventListener" | "requestAnimationFrame">;

/** Runs the program's next frame at once: its loop asks the browser for a frame, and is given this one instead. */
function frameNow(module: EngineModule, page: Page): void {
  const later = page.requestAnimationFrame;
  let frame: FrameRequestCallback | undefined;
  page.requestAnimationFrame = (run) => {
    frame = run;
    return 0;
  };
  try {
    module.resumeMainLoop?.();
  } finally {
    page.requestAnimationFrame = later;
  }
  frame?.(performance.now());
}

/** Starts the engine on `canvas`, with `packs` in place. */
export async function startEngine(
  { start, code }: EngineProgram,
  canvas: HTMLCanvasElement,
  size: Size,
  packs: Placed[],
  { line, onCrash, onGraphicsLost, ...hooks }: EngineHooks,
  page: Page = window,
): Promise<Engine> {
  canvas.addEventListener("webglcontextlost", onGraphicsLost, { once: true });
  // A fault inside a frame reaches no hook: the browser reports it, and the engine draws no more.
  page.addEventListener("error", ({ error }: ErrorEvent) => {
    if (error instanceof WebAssembly.RuntimeError) onCrash(error);
  });
  const picture = enginePicture(size);
  // The engine looks its canvas up by this name, when it starts and for each new size.
  Object.assign(canvas, picture, { id: "canvas" });
  const files: PackFile[] = [];
  const module = await start({
    ...hooks,
    canvas,
    arguments: engineArguments(picture),
    print: line,
    printErr: line,
    onAbort: onCrash,
    preRun: [
      ({ FS }) => {
        FS.mkdirTree(HOME);
        // The engine's file system takes each buffer as it is: a pack is never in memory twice.
        for (const { folder, name, data } of inEngineOrder(packs.splice(0))) {
          const path = `/${folder}/${name}`;
          FS.mkdirTree(`/${folder}`);
          files.push(packIn(FS, path, data.length));
          FS.writeFile(path, data, { canOwn: true });
        }
      },
    ],
    instantiateWasm(imports, done) {
      WebAssembly.instantiate(code, imports).then(done, onCrash);
      return {};
    },
  });
  return {
    key: (number, down) => module._Web_Key(number, down ? 1 : 0),
    turn: (dx, dy) => module._Web_Mouse(dx, dy),
    resize(next) {
      const { width, height } = enginePicture(next);
      module._Web_Resize(width, height);
    },
    ownHud: (on) => module._Web_OwnHud(on ? 1 : 0),
    send: (text) => module.ccall("Web_Send", "number", ["string"], [text]) === 1,
    sound(on) {
      const context = module.SDL2?.audioContext;
      if (!context || context.state === "closed" || (context.state === "running") === on) return;
      void (on ? context.resume() : context.suspend()).catch(() => {});
    },
    frame: () => frameNow(module, page),
    packs: files,
  };
}
