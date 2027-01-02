import { expect, it, vi } from "vitest";
import { keepManifests } from "./kept";

function kept(known: readonly string[] = ["de_a", "de_b", "de_c"]) {
  let time = 0;
  const make = vi.fn((map: string) => (known.includes(map) ? { map } : undefined));
  return { make, get: keepManifests(make, () => time), wait: (ms: number) => void (time += ms) };
}
const run = {};

it("makes a map's list once a minute", () => {
  const { make, get, wait } = kept();
  const first = get("de_a", run);
  wait(59_999);
  expect(get("de_a", run)).toBe(first);
  expect(make).toHaveBeenCalledTimes(1);
  wait(1);
  get("de_a", run);
  expect(make).toHaveBeenCalledTimes(2);
});

it("keeps the map being played and the next one, and no more", () => {
  const { make, get } = kept();
  for (const map of ["de_a", "de_b", "de_a", "de_b"]) get(map, run);
  expect(make).toHaveBeenCalledTimes(2);
  get("de_c", run);
  get("de_b", run);
  expect(make).toHaveBeenCalledTimes(3);
  get("de_a", run);
  expect(make).toHaveBeenCalledTimes(4);
});

it("forgets them when the server starts again, and keeps none while it isn't running", () => {
  const { make, get } = kept();
  get("de_a", run);
  get("de_a", {});
  expect(make).toHaveBeenCalledTimes(2);
  get("de_a", null);
  get("de_a", null);
  expect(make).toHaveBeenCalledTimes(4);
});

it("looks again for a map that wasn't there", () => {
  const { make, get } = kept([]);
  expect(get("de_new", run)).toBeUndefined();
  expect(get("de_new", run)).toBeUndefined();
  expect(make).toHaveBeenCalledTimes(2);
});
