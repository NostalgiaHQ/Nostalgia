// What the browser does with the page around a match: hides it behind another tab, and closes it. Platform code with the
// window passed in, so it is unit tested.

/** The session's side of it (session.ts). */
export type Tab = {
  /** Nobody sees the page now, or they do again. */
  away(hidden: boolean): void;
  /** The page is on its way out. */
  close(): void;
};

type Page = Pick<Window, "addEventListener" | "removeEventListener"> & {
  document: Pick<Document, "hidden" | "addEventListener" | "removeEventListener">;
};

export function watchTab(page: Page, tab: Tab): () => void {
  const seen = () => tab.away(page.document.hidden);
  const gone = () => tab.close();
  page.document.addEventListener("visibilitychange", seen);
  // Every way out of a page ends in this one: a closed tab, a reload, a link. Chrome calls its listeners in the order they
  // came, also one that captures: whoever closes the connection here has to leave the goodbye its time (hostConnection's
  // close in lib/game/transport/webTransport.ts does).
  page.addEventListener("pagehide", gone);
  return () => {
    page.document.removeEventListener("visibilitychange", seen);
    page.removeEventListener("pagehide", gone);
  };
}

/** What a phone or a tablet is told before anything of the game downloads. */
export const NEEDS_MOUSE =
  "Enemy Territory needs a keyboard and a mouse, so it can't be played on a phone or a tablet. Open this page on a computer.";

/**
 * Whether the device has a mouse or a touchpad. No page is told of a keyboard, but where one of these is, so is the other.
 * A pen points as finely as a mouse, so it has to hover over things as well.
 */
export const hasMouse = (page: Pick<Window, "matchMedia">): boolean =>
  page.matchMedia("(any-pointer: fine) and (any-hover: hover)").matches;
