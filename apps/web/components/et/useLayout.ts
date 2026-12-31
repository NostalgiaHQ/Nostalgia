"use client";

// The player's keyboard, for the names of its keys (lib/et/keyNames.ts). Asked once, by the first key that is drawn.
import { useEffect } from "react";
import type { Layout } from "@/lib/et/keyNames";
import { Store } from "@/lib/shared/store";
import { useStore } from "@/lib/shared/useStore";

/** navigator.keyboard, which TypeScript's DOM library leaves out and only some browsers have. */
type Keyboard = { getLayoutMap?: () => Promise<Layout> };

const layout = new Store<Layout | null>(null);
let asked = false;

function ask(): void {
  if (asked) return;
  asked = true;
  const { keyboard } = navigator as Navigator & { keyboard?: Keyboard };
  // Refused, or not there: the keys keep their English names.
  void keyboard?.getLayoutMap?.().then(
    (map) => layout.update(() => map),
    () => {},
  );
}

/** Null where the browser doesn't tell. */
export function useLayout(): Layout | null {
  useEffect(ask, []);
  return useStore(layout, (map) => map);
}
