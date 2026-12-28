// Holds the match state for the in-game screens. React reads it with useSyncExternalStore (see useMatch).
import { apply, initialState, type MatchState } from "./state";

type Message = Parameters<typeof apply>[1];

/** A state that screens watch: they hear of it only when a change makes a new one. */
export class Store<S> {
  private readonly listeners = new Set<() => void>();

  constructor(private state: S) {}

  readonly get = (): S => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  update(change: (state: S) => S): void {
    const next = change(this.state);
    if (next === this.state) return;
    this.state = next;
    for (const listener of this.listeners) listener();
  }
}

export class MatchStore extends Store<MatchState> {
  constructor() {
    super(initialState());
  }

  dispatch(message: Message, now = Date.now()): void {
    this.update((s) => apply(s, message, now));
  }
}
