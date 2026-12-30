// The chat's pictures (design/chat-emotes.html, B Characters): the mode's character in a mood, or a named one, as a
// sticker with a white edge. Drawn in the page, so it is sharp on any screen and there is no file to wait for. Shapes, not
// elements: the games' screens draw them with React and Nostalgia Server's page without.
import { type EmoteMode, type EmoteName, isMood } from "./codes.ts";
import type { Drawing, Shape } from "./draw.ts";
import { HEAD_ART } from "./heads.ts";
import { MOOD_ART } from "./moods.ts";
import { NAMED_ART } from "./named.ts";

/** How far the white edge stands out of the drawing. */
const EDGE = 1.2;
/** The picture's box, with room for the edge. */
export const EMOTE_BOX = "-2 -2 36 36";

export const drawingOf = (mode: EmoteMode, name: EmoteName): Drawing =>
  isMood(name) ? [...HEAD_ART[mode], ...MOOD_ART[name]] : NAMED_ART[name];

const edgeOf = ({ fill, width = 0, ...shape }: Shape): Shape => ({
  ...shape,
  ...(fill && { fill: "#fff" }),
  stroke: "#fff",
  width: width + EDGE * 2,
});

/** Every shape of a picture from the bottom up: the white edge, then the drawing. */
export function layersOf(mode: EmoteMode, name: EmoteName): Drawing {
  const drawing = drawingOf(mode, name);
  return [...drawing.map(edgeOf), ...drawing];
}

/** A shape as an SVG path's attributes, by their names in SVG. */
export function pathOf({ d, fill, stroke, width, dash, turn }: Shape): Record<string, string | number> {
  return {
    d,
    fill: fill ?? "none",
    ...(stroke && { stroke, "stroke-width": width ?? 0 }),
    ...(dash && { "stroke-dasharray": dash, "stroke-linecap": "butt" }),
    ...(turn && { transform: `rotate(${turn.join(" ")})` }),
  };
}
