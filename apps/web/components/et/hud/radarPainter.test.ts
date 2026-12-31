import { afterEach, describe, expect, it, vi } from "vitest";
import type { RadarFrame } from "@/lib/et/hud/view";
import type { Inks } from "./inks";
import { radarPainter } from "./radarPainter";

const INKS: Inks = {
  ink: "ink",
  soft: "soft",
  accent: "accent",
  ally: "ally",
  axis: "axis",
  low: "low",
  deep: () => "deep",
  figures: "figures",
  type: "type",
};

/** As much of a canvas as the painter asks for: it keeps the colours that were filled, and what was drawn onto it. */
class Canvas {
  readonly fills: string[] = [];
  readonly drawn: Canvas[] = [];
  width = 200;
  height = 200;
  getContext(): CanvasRenderingContext2D {
    const own: Record<string, unknown> = {
      canvas: this,
      fill: () => this.fills.push(String(own.fillStyle)),
      drawImage: (picture: Canvas) => this.drawn.push(picture),
    };
    return new Proxy(own, {
      get: (_, name: string) => own[name] ?? (() => {}),
      set: (_, name: string, value) => ((own[name] = value), true),
    }) as unknown as CanvasRenderingContext2D;
  }
}

afterEach(() => void vi.unstubAllGlobals());

describe("the round map", () => {
  it("has the mates at its ring in the colour of the side one is on now", () => {
    vi.stubGlobal("document", { createElement: () => new Canvas() });
    vi.stubGlobal("Path2D", Object);
    const canvas = new Canvas();
    const paint = radarPainter(canvas.getContext(), INKS, 1);
    const frame: RadarFrame = {
      picture: null,
      dots: [],
      winds: [],
      rim: [{ key: "1", kind: "mate", turn: 90, strength: 1 }],
    };
    /** The colour of the point: what is painted last. */
    const mate = (side: "allies" | "axis") => {
      paint(frame, null, side);
      return canvas.drawn.at(-1)!.fills.at(-1);
    };
    expect([mate("allies"), mate("axis"), mate("allies")]).toEqual(["ally", "axis", "ally"]);
  });
});
