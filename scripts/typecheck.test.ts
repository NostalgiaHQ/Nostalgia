import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { expect, it } from "vitest";
import { checked, failing } from "./typecheck.ts";

it("covers every workspace with a type check, and the two apps outside them", () => {
  const folders = checked(resolve(import.meta.dirname, ".."));
  expect(folders).toEqual(expect.arrayContaining(["apps/client", "apps/server", "apps/site", "packages/content"]));
  expect(folders.length).toBeGreaterThan(15);
  expect(new Set(folders).size).toBe(folders.length);
});

it("runs every check, a few at a time, and names those that fail", async () => {
  let [now, most] = [0, 0];
  const ran: number[] = [];
  const failed = await failing([1, 2, 3, 4, 5, 6, 7], 3, async (part) => {
    most = Math.max(most, ++now);
    await wait(2);
    now--;
    ran.push(part);
    return part % 3 !== 0;
  });
  expect(ran.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(most).toBe(3);
  expect(failed.sort()).toEqual([3, 6]);
});
