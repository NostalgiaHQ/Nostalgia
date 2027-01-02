// What frag16.com keeps in the visitor's browser: the favourites, and whether they like the table or the cards. Storage
// can be missing, full or hold anything, and the page works without it.
import type { Favourites } from "./view";

export type Layout = "table" | "cards";
type Store = Pick<Storage, "getItem" | "setItem">;

export const FAVOURITES_KEY = "frag16.favourites";
/** Also read by the page's first script (pages/frag16/index.astro), before anything is drawn. */
export const LAYOUT_KEY = "frag16.layout";

/** The browser's storage, or nothing where it is turned off: only asking for it may throw. */
export function storage(): Store | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function readFavourites(store: Store | undefined): Set<string> {
  try {
    const saved: unknown = JSON.parse(store?.getItem(FAVOURITES_KEY) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.filter((one) => typeof one === "string") : []);
  } catch {
    return new Set();
  }
}

export const readLayout = (store: Store | undefined): Layout => {
  try {
    return store?.getItem(LAYOUT_KEY) === "cards" ? "cards" : "table";
  } catch {
    return "table";
  }
};

function write(store: Store | undefined, key: string, value: string): void {
  try {
    store?.setItem(key, value);
  } catch {
    // Full, or turned off: the choice lasts as long as the page is open.
  }
}
export const saveFavourites = (store: Store | undefined, favourites: Favourites): void =>
  write(store, FAVOURITES_KEY, JSON.stringify([...favourites]));
export const saveLayout = (store: Store | undefined, layout: Layout): void => write(store, LAYOUT_KEY, layout);
