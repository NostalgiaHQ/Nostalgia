"use client";

// Reads one part of the match state; the component re-renders only when that part changes.
import { useSyncExternalStore } from "react";
import type { MatchState } from "./state";
import type { MatchStore, Store } from "./store";

export function useStore<S, T>(store: Store<S>, select: (state: S) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.get()),
    () => select(store.get()),
  );
}

export function useMatch<T>(store: MatchStore, select: (state: MatchState) => T): T {
  return useStore(store, select);
}
