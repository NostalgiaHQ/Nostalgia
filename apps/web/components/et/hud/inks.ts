// The HUD's colours for what is drawn on a canvas: read from the styles (_brass.scss), so that they are told only once.

export interface Inks {
  ink: string;
  soft: string;
  accent: string;
  ally: string;
  axis: string;
  low: string;
  /** The dark under everything; how much of it, from 0 to 1. */
  deep: (share?: number) => string;
  figures: string;
  type: string;
}

export function inksOf(el: Element): Inks {
  const style = getComputedStyle(el);
  const read = (name: string, other: string) => style.getPropertyValue(`--${name}`).trim() || other;
  const deep = read("deep", "34 26 14");
  return {
    ink: read("ink", "#f5ead0"),
    soft: read("soft", "#d8c79d"),
    accent: read("accent", "#f0b441"),
    ally: read("ally", "#a9cbe6"),
    axis: read("axis", "#f09a7e"),
    low: read("low", "#ff7a55"),
    deep: (share = 1) => `rgb(${deep} / ${Math.round(share * 100)}%)`,
    figures: read("figures", "sans-serif"),
    type: read("type", "sans-serif"),
  };
}
