// The next thing on a page takes the focus when the one that had it is gone: the setup's card with its Play button gives
// way to the wait, and a screen reader would else fall silent at the top of the page.
import { type RefObject, useEffect } from "react";

/** Whether nothing on the page has the focus. */
export const isLost = ({ activeElement, body }: Pick<Document, "activeElement" | "body">): boolean =>
  activeElement === null || activeElement === body;

/** Focuses `target` as it comes, but never takes the focus from anything. */
export function useLostFocus(target: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (isLost(document)) target.current?.focus({ preventScroll: true });
  }, [target]);
}
