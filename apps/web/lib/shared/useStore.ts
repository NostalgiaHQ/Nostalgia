"use client";

// Reads one part of a store's state; the component re-renders only when that part changes.
import { useSyncExternalStore } from "react";
import type { Store } from "./store";

export function useStore<S, T>(store: Store<S>, select: (state: S) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.get()),
    () => select(store.get()),
  );
}
