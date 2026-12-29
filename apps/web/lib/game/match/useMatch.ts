"use client";

// Reads one part of the match state; the component re-renders only when that part changes.
import { useStore } from "../../shared/useStore";
import type { MatchState } from "./state";
import type { MatchStore } from "./store";

export function useMatch<T>(store: MatchStore, select: (state: MatchState) => T): T {
  return useStore(store, select);
}

export { useStore };
