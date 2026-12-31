// How wide a text is, for names that must fit (lib/et/hud/fit.ts): a canvas measures it, without any layout.
import { fitName, type FittedName, type Measure } from "@/lib/et/hud/fit";
import { fetchLetters, NAMES } from "../letters";

const known = new Map<string, number>();
/** Players come and go: the measured names of a long evening need not all stay. */
const KEPT = 500;

const pen = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
// As the page opens, long before a match. What was measured before they came is measured again.
if (pen) fetchLetters(document.fonts, pen, () => known.clear());

/** For letters of one pixel. */
export const measure: Measure = (text) => {
  const before = known.get(text);
  if (before !== undefined) return before;
  if (!pen) return text.length * 0.5;
  pen.font = NAMES;
  const width = pen.measureText(text).width / 100;
  if (known.size >= KEPT) known.clear();
  known.set(text, width);
  return width;
};

export const mateName = (name: string): FittedName => fitName(name, measure);
