import { expect, it } from "vitest";
import { FACES, faceSvg } from "./etFaces.ts";

const drawings = Object.values(FACES).flatMap((side) => Object.values(side));

it("draws every class on both sides, no two alike", () => {
  expect(drawings).toHaveLength(10);
  expect(new Set(drawings).size).toBe(10);
});

it("keeps the cross on a grey helmet inside a disc, never bare", () => {
  const bare = "M29.2 9.5h5.6v3.7h3.7v5.6h-3.7v3.7h-5.6v-3.7h-3.7v-5.6h3.7z";
  expect(FACES.allies.medic).toContain(bare);
  expect(FACES.axis.medic).not.toContain(bare);
  expect(FACES.axis.medic).toContain('<circle cx="32" cy="15" r="7"');
});

it("shows our side's when nobody says which", () => {
  expect(faceSvg("medic")).toBe(faceSvg("medic", "allies"));
  expect(faceSvg("medic")).toContain('viewBox="7 3 50 50"');
});
