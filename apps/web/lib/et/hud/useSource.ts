"use client";

// Reads the match's parts in a component, which renders again only when its part is another.
import { useMemo, useSyncExternalStore } from "react";
import type { Match } from "./match";
import { derived, type Source } from "./source";

export const useSource = <T>(source: Source<T>): T => useSyncExternalStore(source.subscribe, source.get, source.get);

/**
 * A view made out of the match and of what the component holds: the step of joining with its picks, the list of the voice
 * menu that is open. `make` is a function kept by useCallback: a new one makes the view anew.
 */
export function useView<T>(match: Source<Match>, make: (state: Match) => T): T {
  return useSource(useMemo(() => derived(match, make), [match, make]));
}
