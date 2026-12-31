"use client";

// The player's keys and mouse, on their way from the page to the running game (lib/et/input.ts). The page listens before
// the engine starts, so before there is a game to tell.
import { useCallback, useRef } from "react";
import { type Controls, type Input, openInput } from "@/lib/et/input";

export interface GameInput {
  /** Whose the keys are from now on. */
  to: (controls: Controls) => void;
  /** For components/shared/useGameScreen.ts. */
  guard: (target: Window, held: () => boolean, canvas: HTMLCanvasElement | null) => () => void;
  /** Lets go of all that is held down. */
  release: () => void;
}

export function useInput(): GameInput {
  const game = useRef<Controls | null>(null);
  const input = useRef<Input | null>(null);
  return {
    to: useCallback((controls) => void (game.current = controls), []),
    guard: useCallback((target, held, canvas) => {
      if (!canvas) return () => {};
      const controls: Controls = {
        key: (number, down) => game.current?.key(number, down),
        turn: (dx, dy) => game.current?.turn(dx, dy),
        pressed: () => game.current?.pressed(),
      };
      input.current = openInput({ window: target, document, canvas }, controls, () => !held());
      return input.current.stop;
    }, []),
    release: useCallback(() => input.current?.release(), []),
  };
}
