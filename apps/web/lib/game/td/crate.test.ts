import { describe, expect, it } from "vitest";
import { radarRim } from "../match/radar";
import { whyNot } from "./build";
import { crateMark, crateSpot } from "./crate";
import { readTdLine, type Td, TD_LINES } from "./feed";
import { tdMarks } from "./radarMarks";

const one = (n: number) => String.fromCharCode(35 + n);
const at = (state: number, col: number, row: number) => one(state) + one(col) + one(row);
const field = (td: Td | null, text: string, now = 0) => readTdLine(td, TD_LINES.crate, text, now);
const plan = { cols: 4, rows: 3, squares: Array.from({ length: 12 }, () => 2) };
const eye = { x: 32, y: -96, z: 64, yaw: 0, pitch: 0 };

describe("the supply crate", () => {
  it("is told of as it comes down, as it lands, and when it is gone", () => {
    const falls = field(null, at(1, 3, 1), 500);
    expect(falls.crate).toEqual({ falling: true, cell: [3, 1], since: 500 });
    const stands = field(falls, at(2, 3, 1), 7000);
    expect(stands.crate).toEqual({ falling: false, cell: [3, 1], since: 500 });
    expect(field(stands, one(0)).crate).toBeNull();
    // Another one is a new one.
    expect(field(stands, at(1, 0, 0), 9000).crate?.since).toBe(9000);
  });

  it("keeps turrets off its square", () => {
    const td = { ...field(null, at(1, 3, 1)), plan };
    expect(whyNot(td, [3, 1])).toBe("A crate is coming down there");
    expect(whyNot(field(td, at(2, 3, 1)), [3, 1])).toBe("Open the crate first");
    expect(whyNot(td, [2, 1])).toBeNull();
  });

  it("has a mark over it, or an arrow at the side it is past", () => {
    const spot = crateSpot({ ...field(null, at(2, 3, 1)), plan })!;
    expect(spot).toEqual([224, -96, 56]);
    expect(crateMark(eye, spot, { x: 0.2, y: 0.9 })).toEqual({ x: 0.2, y: 0.72, past: null, metres: 5 });
    expect(crateMark({ ...eye, yaw: 90 }, spot, null).past).toBe("right");
    expect(crateMark({ ...eye, yaw: 270 }, spot, null).past).toBe("left");
    expect(crateMark({ ...eye, yaw: -60 }, spot, { x: -1.4, y: 0 })).toMatchObject({ past: "left", x: -0.88 });
  });

  it("is on the radar, also when it is out of reach", () => {
    const rim = radarRim("round", 140, 6);
    const shapes = (td: Td) => tdMarks(td, eye, 140, rim, 0).map(({ shape }) => shape);
    expect(shapes(field(null, at(2, 80, 1)))).toContain("crate");
    expect(shapes(field(null, one(0)))).not.toContain("crate");
  });
});
