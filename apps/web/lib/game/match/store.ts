// Holds the match state for the in-game screens. React reads it through useMatch.
import { Store } from "../../shared/store";
import { apply, initialState, type MatchState } from "./state";

type Message = Parameters<typeof apply>[1];

export class MatchStore extends Store<MatchState> {
  constructor() {
    super(initialState());
  }

  dispatch(message: Message, now = Date.now()): void {
    this.update((s) => apply(s, message, now));
  }
}

export { Store };
