import { describe, expect, it, vi } from "vitest";
import { Store } from "../../shared/store";
import { type Match, withConfig, withEvent, withHud } from "./match";
import { CS } from "./config";
import { partsOf, steady } from "./parts";
import { matchOf } from "./preview/scene";
import { both, derived, shared, whileSame } from "./source";

describe("what is the same stays the same object", () => {
  it("as a whole and by its parts", () => {
    const before = { a: { b: 1 }, list: [{ c: 1 }, { c: 2 }] };
    expect(shared(before, structuredClone(before))).toBe(before);
    const next = shared(before, { a: { b: 1 }, list: [{ c: 1 }, { c: 3 }] });
    expect(next).not.toBe(before);
    expect(next.a).toBe(before.a);
    expect(next.list[0]).toBe(before.list[0]);
    expect(next.list[1]).toEqual({ c: 3 });
  });

  it("but not with a part more or less, or of another kind", () => {
    expect(shared([1, 2], [1])).toEqual([1]);
    expect(shared<object>({ a: 1, b: undefined }, { a: 1 })).toEqual({ a: 1 });
    expect(shared<object>({ a: undefined }, { b: undefined })).toEqual({ b: undefined });
    expect(shared<unknown>({ a: 1 }, null)).toBeNull();
    const map = new Map([[1, 2]]);
    expect(shared(new Map([[1, 2]]), map)).toBe(map);
  });
});

describe("a source made of another", () => {
  it("tells its listeners only what is new", () => {
    const store = new Store({ n: 1, other: 0 });
    const twice = derived(store, ({ n }) => ({ n: n * 2 }));
    const heard = vi.fn();
    const stop = twice.subscribe(heard);
    store.update((state) => ({ ...state, other: 1 }));
    expect(heard).not.toHaveBeenCalled();
    store.update((state) => ({ ...state, n: 2 }));
    expect(heard).toHaveBeenCalledTimes(1);
    expect(twice.get()).toEqual({ n: 4 });
    stop();
    store.update((state) => ({ ...state, n: 3 }));
    expect(heard).toHaveBeenCalledTimes(1);
    // Asked, it is right all the same.
    expect(twice.get()).toEqual({ n: 6 });
  });

  it("is made once for all who listen", () => {
    const store = new Store(1);
    const make = vi.fn((n: number) => n + 1);
    const next = derived(store, make);
    const stops = [next.subscribe(() => {}), next.subscribe(() => {})];
    store.update(() => 2);
    expect(make).toHaveBeenCalledTimes(2);
    stops.forEach((stop) => stop());
  });

  it("hears two sources", () => {
    const [a, b] = [new Store(1), new Store(10)];
    const sum = derived(both(a, b), ([one, other]) => one + other);
    const heard = vi.fn();
    sum.subscribe(heard);
    b.update(() => 20);
    a.update(() => 2);
    expect([sum.get(), heard.mock.calls.length]).toEqual([22, 2]);
  });

  it("keeps a state while what is needed of it is the same", () => {
    const store = new Store({ n: 1, other: 0 });
    const kept = whileSame(store, ({ n }) => [n]);
    const first = kept.get();
    store.update((state) => ({ ...state, other: 1 }));
    expect(kept.get()).toBe(first);
    store.update((state) => ({ ...state, n: 2 }));
    expect(kept.get()).toEqual({ n: 2, other: 1 });
  });
});

describe("the parts of the HUD", () => {
  const start = matchOf({});
  const step = (state: Match, ms: number, more: Partial<Match["numbers"]> = {}): Match =>
    withHud(state, { ...state.numbers!, time: state.time + ms, ...more });

  it("leave the match as it was while only what moves is another", () => {
    const store = new Store(start);
    const still = steady(store);
    const first = still.get();
    store.update((state) => step(state, 16, { x: 5, yaw: 90, stamina: 1 }));
    expect(still.get()).toBe(first);
    store.update((state) => step(state, 16, { health: 50 }));
    expect(still.get()).not.toBe(first);
    const hurt = still.get();
    // What goes away by itself is looked at from time to time.
    store.update((state) => step(state, 260));
    expect(still.get()).not.toBe(hurt);
  });

  it("speak up only for what they show", () => {
    const store = new Store(start);
    const parts = partsOf(store, steady(store));
    const heard = (Object.keys(parts) as (keyof typeof parts)[]).map((name) => {
      const listener = vi.fn();
      parts[name].subscribe(listener);
      return { name, listener };
    });
    const spoke = (change: (state: Match) => Match) => {
      heard.forEach(({ listener }) => listener.mockClear());
      store.update(change);
      return heard.filter(({ listener }) => listener.mock.calls.length > 0).map(({ name }) => name);
    };
    expect(spoke((state) => step(state, 16, { stamina: 500, charge: 460, x: 0 }))).toEqual([]);
    expect(spoke((state) => step(state, 16, { health: 60 }))).toEqual(["own"]);
    expect(spoke((state) => step(state, 16, { clip: 21 }))).toEqual(["arms"]);
    expect(spoke((state) => withEvent(state, "death", 9, 8, 0, 0, ""))).toEqual(["kills"]);
    expect(spoke((state) => withConfig(state, CS.voteText, "nextmap"))).toEqual([]);
    expect(spoke((state) => withConfig(state, CS.voteTime, String(state.time)))).toEqual(["ask"]);
  });
});
