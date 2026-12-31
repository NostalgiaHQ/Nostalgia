// The browser's storage for the play pages. A browser may refuse it: some private windows throw on access.

const open = (which: "localStorage" | "sessionStorage"): Storage | null => {
  try {
    return window[which];
  } catch {
    return null;
  }
};

/** What this browser keeps for the page, or null where it refuses. */
export const pageStorage = (): Storage | null => open("localStorage");
/** What this tab keeps until it closes, likewise. */
export const tabStorage = (): Storage | null => open("sessionStorage");
