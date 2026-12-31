// Things that change, and who hears of it: a source tells its listeners, and others are made out of it. What is made is the
// same object until something in it is another, so a drawing is left alone while there is nothing new to draw.

/** Something that changes, and who wants to hear of it. */
export interface Source<T> {
  get(): T;
  subscribe(listener: () => void): () => void;
}

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/** `next` with every part of `before` that says the same in its place: so the same things stay the same objects. */
export function shared<T>(before: T, next: T): T {
  if (Object.is(before, next)) return before;
  if (Array.isArray(before) && Array.isArray(next)) {
    const made = next.map((item, i) => shared(before[i], item));
    return (made.length === before.length && made.every((item, i) => item === before[i]) ? before : made) as T;
  }
  if (!isPlain(before) || !isPlain(next)) return next;
  const keys = Object.keys(next);
  const made: Record<string, unknown> = {};
  let same = keys.length === Object.keys(before).length;
  for (const key of keys) {
    made[key] = shared(before[key], next[key]);
    same &&= key in before && made[key] === before[key];
  }
  return (same ? before : made) as T;
}

/** A source made out of another one. It is worked out when it is asked for, and at each change while somebody listens. */
export function derived<S, T>(from: Source<S>, make: (state: S) => T): Source<T> {
  const listeners = new Set<() => void>();
  let seen: S | undefined;
  let made: { value: T } | null = null;
  let stop: (() => void) | null = null;
  const get = (): T => {
    const state = from.get();
    if (made && state === seen) return made.value;
    seen = state;
    const value = make(state);
    made = { value: made ? shared(made.value, value) : value };
    return made.value;
  };
  const changed = () => {
    const before = made?.value;
    if (get() !== before) for (const listener of listeners) listener();
  };
  return {
    get,
    subscribe(listener) {
      if (listeners.size === 0) {
        get();
        stop = from.subscribe(changed);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        stop?.();
        stop = null;
      };
    },
  };
}

/** Two sources as one. */
export function both<A, B>(a: Source<A>, b: Source<B>): Source<readonly [A, B]> {
  let last: readonly [A, B] | null = null;
  return {
    get() {
      const next = [a.get(), b.get()] as const;
      if (last && last[0] === next[0] && last[1] === next[1]) return last;
      return (last = next);
    },
    subscribe(listener) {
      const stops = [a.subscribe(listener), b.subscribe(listener)];
      return () => stops.forEach((stop) => stop());
    },
  };
}

/** The source's state as it was while all that `needs` takes from it is the same. */
export function whileSame<S>(from: Source<S>, needs: (state: S) => readonly unknown[]): Source<S> {
  let seen: S | undefined;
  let given: { state: S; needs: readonly unknown[] } | null = null;
  return {
    get() {
      const state = from.get();
      if (given && state === seen) return given.state;
      seen = state;
      const now = needs(state);
      if (!given || now.some((one, i) => one !== given!.needs[i])) given = { state, needs: now };
      return given.state;
    },
    subscribe: from.subscribe,
  };
}
