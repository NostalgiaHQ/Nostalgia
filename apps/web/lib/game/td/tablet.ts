// The live picture on the glass of the builder's tablet. The tablet's model (apps/server/native/tablet) has the corners of
// its screen as attachments, which the game moves with it; laid out here as the CSS matrix that puts a flat element
// exactly on those four corners. Pure, so it is unit tested.

/** The tablet's model, as the server's plugin puts it in hand. */
export const TABLET_MODEL = "models/nostalgia/v_tablet.mdl";
/** The size its screen is laid out at, in the shape of the model's glass (tablet.ts SCREEN). */
export const GLASS = { width: 570, height: 390 } as const;

export type Spot = { x: number; y: number };
/** Top left, top right, bottom right, bottom left. */
export type Corners = readonly [Spot, Spot, Spot, Spot];

/** The game draws what is in hand as in a mirror (cl_righthand): left and right change places, so that text can be read. */
export function unmirrored([a, b, c, d]: Corners): Corners {
  const turn = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
  return turn < 0 ? [b, a, d, c] : [a, b, c, d];
}

/** The `matrix3d()` that lays an element of this size, turned about its top left corner, on four corners. Null when they are no quad. */
export function onCorners(width: number, height: number, [a, b, c, d]: Corners): string | null {
  const [dx1, dx2, sx] = [b.x - c.x, d.x - c.x, a.x - b.x + c.x - d.x];
  const [dy1, dy2, sy] = [b.y - c.y, d.y - c.y, a.y - b.y + c.y - d.y];
  const size = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(size) < 1) return null;
  const g = (sx * dy2 - dx2 * sy) / size;
  const h = (dx1 * sy - sx * dy1) / size;
  const across = [b.x - a.x + g * b.x, b.y - a.y + g * b.y, 0, g].map((v) => v / width);
  const down = [d.x - a.x + h * d.x, d.y - a.y + h * d.y, 0, h].map((v) => v / height);
  return `matrix3d(${[...across, ...down, 0, 0, 1, 0, a.x, a.y, 0, 1].map((v) => +v.toFixed(8)).join(",")})`;
}
