// The letters of Enemy Territory's HUD and menus: the page's own where the computer lacks the first choice (letters.scss),
// and what a canvas measures names with (hud/measure.ts).
import "./letters.scss";

/** Words and figures, as _brass.scss has them. */
const TYPE = '"Gill Sans", "Gill Sans MT", cabin, sans-serif';
const FIGURES = "optima, cabin, sans-serif";
/** A canvas's font for a name in letters of 100 pixels. */
export const NAMES = `600 100px ${TYPE}`;
/** The weights the HUD and the menus write in. */
const WEIGHTS = [500, 600, 700];

type Fonts = Pick<FontFaceSet, "addEventListener">;
type Pen = Pick<CanvasRenderingContext2D, "font" | "measureText">;

/**
 * Has the browser fetch the letters it lacks now: the first name would otherwise be measured, and shown for a moment, in
 * letters it isn't written in. `came` hears of all that have arrived.
 */
export function fetchLetters(fonts: Fonts, pen: Pen, came: () => void): void {
  fonts.addEventListener("loadingdone", came);
  for (const family of [TYPE, FIGURES])
    for (const weight of WEIGHTS) {
      pen.font = `${weight} 10px ${family}`;
      pen.measureText("A1");
    }
}
