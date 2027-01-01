import { expect, test } from "vitest";
import { AFTER, cut, type Stereo, TURN } from "./cut.ts";

const RATE = 1000;
const song: Stereo = [
  Float32Array.from({ length: 9 * RATE }, (_, i) => Math.sin(i * 0.37) * 0.5),
  Float32Array.from({ length: 9 * RATE }, (_, i) => Math.cos(i * 0.11) * 0.5),
];

test("the song plays as it is to the loop's end, and goes on there as after the loop's beginning", () => {
  const made = cut(song, { from: 2, loop: 5 }, RATE);
  made.forEach((side, which) => {
    expect(side).toHaveLength((7 + AFTER) * RATE);
    expect(side.slice(0, (7 - TURN) * RATE)).toEqual(song[which]!.slice(0, (7 - TURN) * RATE));
    // Wherever in these seconds a player turns back, both ends are the same.
    expect(side.slice(7 * RATE)).toEqual(side.slice(2 * RATE, (2 + AFTER) * RATE));
    // No click at the turn: never a larger step than the songs' own.
    for (let i = (7 - TURN) * RATE; i < 7 * RATE; i++) expect(Math.abs(side[i]! - side[i - 1]!)).toBeLessThan(0.3);
  });
});

test("a loop that the song is too short for stops the tool", () => {
  expect(() => cut(song, { from: 5, loop: 5 }, RATE)).toThrow("longer than the song");
});
