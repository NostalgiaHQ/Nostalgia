// An engine's own two files, its script and its code, from beside the page.
import { requireGraphics, type WebGLVersion } from "../game/engine/graphics";

export type EngineProgram<Start> = { start: Start; code: WebAssembly.Module };

/**
 * Fetches the engine `name` from beside the page at `base` and compiles it as it arrives. Fails first where none of the
 * kinds of graphics it draws with is there.
 */
export async function fetchProgram<Start>(
  name: string,
  graphics: readonly WebGLVersion[],
  base: string,
  signal: AbortSignal,
): Promise<EngineProgram<Start>> {
  requireGraphics(graphics);
  const script = new URL(`${name}.js`, base).href;
  const code = fetch(new URL(`${name}.wasm`, base), { signal });
  const [module, compiled] = await Promise.all([
    // A bundler leaves an address it can't know alone.
    import(/* webpackIgnore: true */ /* @vite-ignore */ script) as Promise<{ default: Start }>,
    WebAssembly.compileStreaming(code),
  ]).catch((cause: unknown) => {
    signal.throwIfAborted();
    // What the network fails with, in the browser's own words.
    if (!(cause instanceof TypeError)) throw cause;
    throw Error("The game's engine didn't load. Check your connection, then play again.", { cause });
  });
  return { start: module.default, code: compiled };
}
