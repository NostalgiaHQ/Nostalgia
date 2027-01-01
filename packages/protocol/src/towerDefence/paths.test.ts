import { expect, test } from "vitest";
import { BREAK, fieldOf, HIGH, LOW, NO_WAY, NOTHING, route, type Standing } from "./paths.ts";
import { parsePlan } from "./plan.ts";

/** A hall three squares wide. Turrets are drawn over it: l low, h high. */
function hall(...rows: string[]) {
  const plan = parsePlan("hall", ["#########", "#S.....E#", "#S..P..E#", "#S.....E#", "#########"].join("\n"));
  const standing = new Uint8Array(plan.cols * plan.rows);
  rows.forEach((row, r) =>
    [...row].forEach((mark, c) => {
      const on: Standing = mark === "l" ? LOW : mark === "h" ? HIGH : NOTHING;
      standing[(r + 1) * plan.cols + c] = on;
    }),
  );
  return { plan, standing };
}
const start = 2 * 9 + 1;
const go = ({ plan, standing }: ReturnType<typeof hall>, size: 1 | 2, leaps = false) => {
  const walker = { size, leaps };
  return route(plan, standing, walker, fieldOf(plan, standing, walker), start);
};

test("with nothing in the way a creature walks straight to the exit", () => {
  const { squares, walled } = go(hall(), 1);
  expect(squares).toEqual([19, 20, 21, 22, 23, 24, 25]);
  expect(walled).toBe(false);
});

test("a creature goes round a turret, through the one gap left", () => {
  const { squares, walled } = go(hall("...h.....", "...h.....", "........."), 1);
  expect(walled).toBe(false);
  expect(squares).toContain(3 * 9 + 3);
  expect(squares).not.toContain(2 * 9 + 3);
});

test("a gap one square wide lets a small creature by, and a big one has to break through", () => {
  const gap = hall("...h.....", "...h.....", ".........");
  expect(go(gap, 1).walled).toBe(false);
  expect(go(gap, 2).walled).toBe(true);
  expect(go(hall("...h.....", ".........", "........."), 2).walled).toBe(false);
});

test("walled off, a creature comes at the thinnest part of the wall", () => {
  const { squares, walled } = go(hall("...hh....", "...hh....", "...h....."), 1);
  expect(walled).toBe(true);
  expect(squares.filter((at) => [30, 31].includes(at))).toEqual([30, 31]);
});

test("a leaping creature crosses a wall of low turrets, not of high ones", () => {
  expect(go(hall("...l.....", "...l.....", "...l....."), 1, true).walled).toBe(false);
  expect(go(hall("...l.....", "...l.....", "...l....."), 1, false).walled).toBe(true);
  expect(go(hall("...h.....", "...h.....", "...h....."), 1, true).walled).toBe(true);
});

test("nothing reaches the exit through rock", () => {
  const plan = parsePlan("split", ["#######", "#S.#PE#", "#######"].join("\n"));
  const field = fieldOf(plan, new Uint8Array(21), { size: 1, leaps: false });
  expect(field[8]).toBe(NO_WAY);
  expect(BREAK).toBeLessThan(NO_WAY);
});
