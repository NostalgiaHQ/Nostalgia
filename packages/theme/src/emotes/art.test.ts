import { describe, expect, it } from "vitest";
import { drawingOf, layersOf, pathOf } from "./art.ts";
import { EMOTE_MODES, emotesOf, NAMED } from "./codes.ts";
import { NAMED_ART } from "./named.ts";

describe("the emoticons' pictures", () => {
  it("draw every picture of every mode, on characters of their own", () => {
    for (const mode of EMOTE_MODES)
      for (const name of emotesOf(mode)) expect(drawingOf(mode, name).length, `${mode} ${name}`).toBeGreaterThan(0);
    expect(new Set(EMOTE_MODES.map((mode) => JSON.stringify(drawingOf(mode, "smile")))).size).toBe(EMOTE_MODES.length);
  });

  it("have none that no mode uses", () => {
    expect(Object.keys(NAMED_ART).sort()).toEqual([...new Set(Object.values(NAMED).flat())].sort());
  });

  it("lie on a white edge as wide on every side", () => {
    const drawing = drawingOf("classic", "bomb");
    const layers = layersOf("classic", "bomb");
    expect(layers.slice(drawing.length)).toEqual(drawing);
    for (const [i, edge] of layers.slice(0, drawing.length).entries()) {
      expect(edge).toMatchObject({ d: drawing[i]!.d, stroke: "#fff", width: (drawing[i]!.width ?? 0) + 2.4 });
      expect(edge.fill).toBe(drawing[i]!.fill && "#fff");
    }
  });

  it("are paths of SVG", () => {
    expect(pathOf({ d: "M0 0h1", stroke: "#000", width: 2, dash: "2 1", turn: [45, 1, 2] })).toEqual({
      d: "M0 0h1",
      fill: "none",
      stroke: "#000",
      "stroke-width": 2,
      "stroke-dasharray": "2 1",
      "stroke-linecap": "butt",
      transform: "rotate(45 1 2)",
    });
    expect(pathOf({ d: "M0 0h1", fill: "#fff" })).toEqual({ d: "M0 0h1", fill: "#fff" });
  });
});
