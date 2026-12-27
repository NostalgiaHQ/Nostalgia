// Nostalgia's mark (design/nostalgia-logo.html, option J): a seventies rainbow arch that is also a lowercase n, with an
// arcade joystick standing in its doorway. Everything that draws the mark takes its shapes and colours from here; the
// SVG files (the tab icons and the apps' icons) are held to it by mark.test.ts. All in the mark's 128 box.

export const MARK_COLORS = {
  red: "#ee4540",
  orange: "#ff8a34",
  yellow: "#ffd046",
  teal: "#22b8a7",
  cream: "#fff0cf",
} as const;

/** The stripes' width: a little over the 13 units from one to the next, so no seam shows between them. */
export const STRIPE_WIDTH = 13.4;

/** The arch's three stripes, as lines to stroke, from the outside in. */
export const STRIPES = [
  { d: "M13 118V60A51 51 0 0 1 115 60V118", color: MARK_COLORS.red },
  { d: "M26 118V60A38 38 0 0 1 102 60V118", color: MARK_COLORS.orange },
  { d: "M39 118V60A25 25 0 0 1 89 60V118", color: MARK_COLORS.yellow },
] as const;

/** The joystick: its shaft, a line to stroke, then its ball and the light on it. */
export const SHAFT = { d: "M64 80V118", width: 7 } as const;
export const BALL = { cx: 64, cy: 75, r: 12.5 } as const;
export const SHINE = { cx: 60, cy: 71, r: 3.4 } as const;
