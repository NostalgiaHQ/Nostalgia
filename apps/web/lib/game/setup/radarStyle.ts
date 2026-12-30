// How big Counter-Strike's radar is and its shape (design/radar-size-shape.html), chosen before joining or in the Esc
// menu. Everyone starts with Medium and round; Large and rectangular is the radar as it was before there was a choice.
// Pure, so it is unit tested.
import { z } from "zod";

/** The sizes, as a share of Large's, which match/radar's RADAR_SIDE and the stylesheet's $radar-side draw. */
export const RADAR_SIZES = [
  { id: "large", name: "Large", scale: 1 },
  { id: "medium", name: "Medium", scale: 0.8 },
  { id: "small", name: "Small", scale: 0.6 },
] as const;
export const RADAR_SHAPES = [
  { id: "rectangular", name: "Rectangular" },
  { id: "round", name: "Round" },
] as const;

export type RadarSize = (typeof RADAR_SIZES)[number]["id"];
export type RadarShape = (typeof RADAR_SHAPES)[number]["id"];

export const RadarStyle = z.object({
  size: z.enum(RADAR_SIZES.map((s) => s.id)),
  shape: z.enum(RADAR_SHAPES.map((s) => s.id)),
});
export type RadarStyle = z.infer<typeof RadarStyle>;

export const DEFAULT_RADAR_STYLE: RadarStyle = { size: "medium", shape: "round" };

/** How big the radar draws, as a share of Large. */
export const radarSizeScale = (size: RadarSize): number => RADAR_SIZES.find((s) => s.id === size)!.scale;

/** The style in a few words, for the setup window's header. */
export const radarStyleSummary = ({ size, shape }: RadarStyle): string =>
  `${RADAR_SIZES.find((s) => s.id === size)!.name}, ${RADAR_SHAPES.find((s) => s.id === shape)!.name.toLowerCase()}`;
