import { describe, expect, it, vi } from "vitest";
import * as z from "zod";
import { keep, readKept } from "./keptSetup";

const SHAPE = { name: z.string().min(1), volume: z.number() };
const START = { name: "Guest", volume: 60 };
const storage = (kept: string | null) => ({ getItem: () => kept });

describe("a kept setup", () => {
  it("starts over only in the parts that can't be read", () => {
    expect(readKept(storage('{"name":"Mongoose","volume":"loud"}'), "key", SHAPE, START)).toEqual({
      name: "Mongoose",
      volume: 60,
    });
    expect(readKept(storage('{"volume":20,"older":true}'), "key", SHAPE, START)).toEqual({ name: "Guest", volume: 20 });
  });

  it("is the start without storage, or with something else in it", () => {
    const refused = {
      getItem: () => {
        throw new DOMException("no");
      },
    };
    for (const one of [null, storage(null), storage("{"), storage("7"), refused])
      expect(readKept(one, "key", SHAPE, START)).toEqual(START);
  });

  it("isn't missed when the storage is full", () => {
    const setItem = vi.fn(() => {
      throw new DOMException("full");
    });
    expect(() => keep({ setItem }, "key", START)).not.toThrow();
    expect(setItem).toHaveBeenCalledWith("key", JSON.stringify(START));
  });
});
