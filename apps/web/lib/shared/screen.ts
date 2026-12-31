// What a game's screen needs of the session it shows (components/shared/useGameScreen.ts), whatever the game.
import type { JoinView } from "./join";
import type { Box } from "./pictureSize";

export type GameView = JoinView & {
  /** Frames the engine drew in the last second, and the way to the server and back in milliseconds. 0 outside a game. */
  fps: number;
  ping: number;
  /** Why the game ended, once it has. */
  reason: string | null;
};

/** The server a page plays on, as it was when the page opened. */
export type ScreenServer = {
  name: string;
  map: string;
  players: number;
  slots: number;
  /** Its mode, in words. The page's root has it as `data-mode`, for the colours. */
  modeName: string;
};

export type ScreenSession<Setup> = {
  snapshot(): GameView;
  subscribe(changed: () => void): () => void;
  /** The player changed their setup during the game. */
  change(setup: Setup): void;
  /** The canvas fills another box: the window changed size, or went full screen. */
  resize(box: Box): void;
  /** Leaves the server. Resolves once it has been told, so the page may go. */
  leave(): Promise<void>;
};

/** Before the player has pressed Play. */
export const NOT_STARTED: GameView = { step: "engine", files: null, played: false, fps: 0, ping: 0, reason: null };
