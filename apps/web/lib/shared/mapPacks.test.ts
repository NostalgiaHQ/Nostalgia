import { describe, expect, it, vi } from "vitest";
import { type MapPacks, openShelf, packsFor } from "./mapPacks";
import type { PackList, PackProgress } from "./packs";

const pack = (name: string) => ({ name, size: 1, tag: name });
const LIST: PackList = { base: "baseoa", packs: ["common", "map-a", "map-b", "zz-code"].map(pack) };
const PACKS: MapPacks = { mapOf: ({ name }) => /^map-(.+)$/.exec(name)?.[1] ?? null };
const names = ({ packs }: PackList) => packs.map(({ name }) => name);

describe("packs by map", () => {
  it("starts a game with what every map needs and the pack of its own, in the server's order", () => {
    expect(names(packsFor(LIST, "A", PACKS))).toEqual(["common", "map-a", "zz-code"]);
    expect(names(packsFor(LIST, "unknown", PACKS))).toEqual(["common", "zz-code"]);
  });

  it("brings a map's pack once, however many wait for it, and says how far it is to each", async () => {
    let arrive: (progress: PackProgress) => void = () => {};
    let done = () => {};
    const load = vi.fn((_: PackList, told: (progress: PackProgress) => void) => {
      arrive = told;
      return new Promise<void>((resolve) => (done = resolve));
    });
    const shelf = openShelf(LIST, PACKS, "a", load);
    const ahead = shelf.bring("b");
    const half: PackProgress = { received: 1, total: 2, download: 2, name: "map-b" };
    arrive(half);
    const seen = vi.fn();
    const waiting = shelf.bring("B", seen);
    expect(seen).toHaveBeenCalledWith(half);
    done();
    expect(await Promise.all([ahead, waiting])).toEqual([true, true]);
    expect(await shelf.bring("b")).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
    expect(names(load.mock.calls[0]![0])).toEqual(["map-b"]);
  });

  it("has the first map already, and says when the server lists none for a map", async () => {
    const load = vi.fn(async () => {});
    const shelf = openShelf(LIST, PACKS, "a", load);
    expect(await shelf.bring("a")).toBe(true);
    expect(await shelf.bring("c")).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it("tries again after a download that failed", async () => {
    const load = vi.fn().mockRejectedValueOnce(Error("lost")).mockResolvedValue(undefined);
    const shelf = openShelf(LIST, PACKS, "a", load);
    await expect(shelf.bring("b")).rejects.toThrow("lost");
    expect(await shelf.bring("b")).toBe(true);
  });
});
