import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isFull, lookSoon } from "./places";

describe("the places of a server", () => {
  it("are all taken when as many play, and never on a server that doesn't say how many it has", () => {
    expect([isFull({ players: 15 }, 16), isFull({ players: 16 }, 16), isFull({ players: 0 }, 0)]).toEqual([
      false,
      true,
      false,
    ]);
  });
});

describe("a look before the game starts", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("has the server's answer", async () => {
    const now = { map: "oasis", players: 16 };
    expect(await lookSoon(async () => now)).toBe(now);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("goes on without one that fails or takes too long", async () => {
    expect(
      await lookSoon(async () => {
        throw new TypeError("Failed to fetch");
      }),
    ).toBeNull();
    const slow = lookSoon(() => new Promise(() => {}), 1500);
    vi.advanceTimersByTime(1500);
    expect(await slow).toBeNull();
  });
});
