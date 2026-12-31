import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SHAPES, SIGNS } from "@/lib/et/hud/art";
import { CLASS_NAMES, SIDES } from "@/lib/et/hud/classes";
import { RANKS } from "@/lib/et/hud/skills";
import { Face } from "../Faces";
import { RankIcon, SideIcon, SignIcon } from "../Signs";
import { heightWithin, WeaponIcon } from "../Weapons";
import { placed, solid, turned } from "./parts";

const drawn = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

describe("the drawings of Enemy Territory", () => {
  it("has one for every sign and every weapon the HUD names", () => {
    for (const sign of SIGNS) expect(drawn(createElement(SignIcon, { sign })), sign).toMatch(/<svg.*<path/);
    for (const art of SHAPES) expect(drawn(createElement(WeaponIcon, { art })), art).toMatch(/<svg.*<path/);
  });

  it("has a face for each class of each side, and no two are alike", () => {
    const faces = SIDES.flatMap((side) => CLASS_NAMES.map((cls) => drawn(createElement(Face, { cls, side }))));
    expect(new Set(faces).size).toBe(SIDES.length * CLASS_NAMES.length);
  });

  it("has a sign for each side and for each rank", () => {
    expect(drawn(createElement(SideIcon, { side: "axis" }))).not.toBe(
      drawn(createElement(SideIcon, { side: "allies" })),
    );
    for (let level = 1; level < RANKS.length; level++)
      expect(drawn(createElement(RankIcon, { level })), String(level)).toContain("<path");
  });

  it("names itself to a screen reader only where nothing beside it says the same", () => {
    expect(drawn(createElement(SignIcon, { sign: "medic" }))).toContain('aria-hidden="true"');
    expect(drawn(createElement(SignIcon, { sign: "medic", label: "Medic" }))).toMatch(/role="img".*Medic/);
  });

  it("keeps a wide weapon within its room", () => {
    const [free, narrow] = [heightWithin("panzerfaust", 25, 500), heightWithin("panzerfaust", 25, 30)];
    expect(free).toBe(25);
    expect(narrow).toBeLessThan(25);
  });
});

describe("parts of a drawing", () => {
  it("are turned around a point that stays where it is", () => {
    const [part] = turned(90, [solid("M12 12h4")]);
    const [a, b, c, d, e, f] = part!.matrix!;
    const at = (x: number, y: number) => [a * x + c * y + e, b * x + d * y + f].map((n) => Math.round(n * 1000) / 1000);
    expect(at(12, 12)).toEqual([12, 12]);
    expect(at(16, 12)).toEqual([12, 16]);
  });

  it("are placed inside parts that are placed already", () => {
    const inner = placed([2, 0, 0, 2, 0, 0], [solid("M1 1")]);
    const [part] = placed([1, 0, 0, 1, 5, 0], inner);
    expect(part!.matrix).toEqual([2, 0, 0, 2, 5, 0]);
  });
});
