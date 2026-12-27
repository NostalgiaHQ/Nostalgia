// Whether this computer can draw a game at all. An engine that gets no WebGL context fails deep in its own start-up
// with an error that says nothing to a player, so a join asks first, before it downloads anything.

export type WebGLVersion = "webgl2" | "webgl";

export const NO_GRAPHICS =
  "The game needs 3D graphics (WebGL), and they're off or missing here. In a browser, turn on graphics acceleration in " +
  "its settings and restart it. If it's on already, update the graphics driver.";

type Losing = { loseContext(): void };
type ProbeContext = { getExtension(name: "WEBGL_lose_context"): Losing | null };
/** The part of a canvas the check uses. */
export type ProbeCanvas = { getContext(version: WebGLVersion): unknown };

/**
 * Throws NO_GRAPHICS unless the browser gives a context of one of `versions`. It asks on a canvas of its own, since a
 * canvas keeps its first context and the engine asks for its own kind, and gives that context back at once.
 */
export function requireGraphics(
  versions: readonly WebGLVersion[],
  makeCanvas: () => ProbeCanvas = () => document.createElement("canvas"),
): void {
  const canvas = makeCanvas();
  for (const version of versions) {
    const context = canvas.getContext(version) as ProbeContext | null;
    if (!context) continue;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return;
  }
  throw new Error(NO_GRAPHICS);
}
