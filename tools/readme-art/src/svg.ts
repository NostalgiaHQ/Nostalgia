// The README art's drawn parts as SVG, in the glass look's dark colours (packages/theme/scss/glass/_palette.scss): the
// rounded card, the caption with its progress pips, the browser's and the apps' title bars, the cards' captions and the
// download buttons. Every size is in the image's own pixels: README pixels times `scale`.
import { ICONS, type IconName } from "../../../apps/site/src/lib/icons";
import type { Box } from "./layout";
import type { Frame, Icon, System } from "./sections";

export const COLORS = {
  bg: "#09090b",
  solid: "#1c1c20",
  text: "#fafafa",
  text2: "#e4e4e7",
  muted: "#bcbcc4",
  dim: "#8f8f99",
  accent: "#f0b35a",
  line: "#3a3a40",
} as const;

const UI = "Helvetica Neue, Segoe UI, Inter, DejaVu Sans, sans-serif";

/** Text made safe for SVG. */
export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const svg = (width: number, height: number, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;

/** The card everything stands on, `width` by `height`: a hairline of light round dark glass. */
export function cardSvg(width: number, height: number, edge: number): string {
  return svg(
    width,
    height,
    `<rect width="${width}" height="${height}" fill="${COLORS.line}"/>` +
      `<rect x="${edge}" y="${edge}" width="${width - 2 * edge}" height="${height - 2 * edge}" fill="${COLORS.solid}"/>`,
  );
}

/** What of an image `width` by `height` shows: `box`, or all of it, with its corners rounded. For a `dest-in` layer. */
export function maskSvg(width: number, height: number, radius: number, box?: Box): string {
  const at = box ?? { x: 0, y: 0, width, height };
  return svg(
    width,
    height,
    `<rect x="${at.x}" y="${at.y}" width="${at.width}" height="${at.height}" rx="${radius}" fill="#fff"/>`,
  );
}

/** The hairline of light round a rounded box, over what fills it. */
export function outlineSvg(width: number, height: number, radius: number, line: number, box?: Box): string {
  const at = box ?? { x: 0, y: 0, width, height };
  const half = line / 2;
  return svg(
    width,
    height,
    `<rect x="${at.x + half}" y="${at.y + half}" width="${at.width - line}" height="${at.height - line}" rx="${radius - half}" fill="none" stroke="#fff" stroke-opacity="0.16" stroke-width="${line}"/>`,
  );
}

export type Caption = {
  width: number;
  height: number;
  scale: number;
  label: string;
  tag?: string | undefined;
  text: string;
  color?: string | undefined;
  /** The pips: one a slide, the current one long and filling. */
  count: number;
  current: number;
  /** How far the current pip has filled, 0 to 1. */
  progress: number;
};

/** The slideshow's caption: the slide's label, tag and sentence, and a pip for every slide. */
export function captionSvg(c: Caption): string {
  const s = c.scale;
  const pip = { size: 5 * s, long: 22 * s, gap: 4 * s };
  const right = 14 * s;
  const y = 17 * s - pip.size / 2;
  let x = c.width - right - (c.count - 1) * (pip.size + pip.gap) - pip.long;
  const pips = Array.from({ length: c.count }, (_, i) => {
    const width = i === c.current ? pip.long : pip.size;
    const rect = (w: number, opacity: number) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${pip.size}" rx="${pip.size / 2}" fill="#fff" fill-opacity="${opacity}"/>`;
    const filled = pip.size + (pip.long - pip.size) * Math.min(1, Math.max(0, c.progress));
    const drawn = rect(width, 0.24) + (i === c.current && c.progress > 0 ? rect(filled, 0.95) : "");
    x += width + pip.gap;
    return drawn;
  }).join("");
  const tag = c.tag
    ? `<tspan dx="${7 * s}" font-weight="400" font-size="${11 * s}" fill="${COLORS.dim}">${escapeXml(c.tag)}</tspan>`
    : "";
  return svg(
    c.width,
    c.height,
    `<rect width="${c.width}" height="${c.height}" fill="${COLORS.solid}"/>` +
      `<text x="${14 * s}" y="${21 * s}" font-family="${UI}" font-size="${13 * s}" font-weight="600" fill="${c.color ?? COLORS.text}">${escapeXml(c.label)}${tag}</text>` +
      `<text x="${14 * s}" y="${39 * s}" font-family="${UI}" font-size="${11.5 * s}" fill="${COLORS.muted}">${escapeXml(c.text)}</text>` +
      pips,
  );
}

/** A card's caption: a small line over its title, and a round button with an arrow to follow it. */
export function cardCaptionSvg(width: number, height: number, scale: number, kicker: string, title: string): string {
  const s = scale;
  const r = 13 * s;
  const cx = width - 14 * s - r;
  const cy = height / 2;
  return svg(
    width,
    height,
    `<rect width="${width}" height="${height}" fill="${COLORS.solid}"/>` +
      `<text x="${14 * s}" y="${22 * s}" font-family="${UI}" font-size="${10.5 * s}" fill="${COLORS.dim}">${escapeXml(kicker)}</text>` +
      `<text x="${14 * s}" y="${41 * s}" font-family="${UI}" font-size="${15 * s}" font-weight="600" fill="${COLORS.text}">${escapeXml(title)}</text>` +
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${COLORS.text}"/>` +
      `<path d="M${cx - 2.5 * s} ${cy - 4.5 * s}L${cx + 2.5 * s} ${cy}L${cx - 2.5 * s} ${cy + 4.5 * s}" fill="none" stroke="#141416" stroke-width="${2 * s}" stroke-linecap="round" stroke-linejoin="round"/>`,
  );
}

const lights = (x: number, cy: number, r: number, gap: number): string =>
  ["#ff5f57", "#febc2e", "#28c840"]
    .map((fill, i) => `<circle cx="${x + r + i * (2 * r + gap)}" cy="${cy}" r="${r}" fill="${fill}"/>`)
    .join("");

const TITLE_BARS: Record<System, { fill: string; font: string; weight: string }> = {
  Windows: { fill: "#202024", font: `Segoe UI, ${UI}`, weight: "normal" },
  macOS: { fill: "url(#mac)", font: `Helvetica Neue, ${UI}`, weight: "bold" },
  Linux: { fill: "#2a2a2d", font: `Ubuntu, Cantarell, ${UI}`, weight: "bold" },
};

function barBody(frame: Frame, x: number, y: number, width: number, bar: number): string {
  if (frame.kind === "screen" || bar === 0) return "";
  const mid = y + bar / 2;
  if (frame.kind === "browser") {
    const pill = { x: x + bar * 2.6, height: bar * 0.62 };
    return (
      `<rect x="${x}" y="${y}" width="${width}" height="${bar}" fill="#1f1f23"/>` +
      [0, 1, 2]
        .map((i) => `<circle cx="${x + bar * (0.55 + i * 0.55)}" cy="${mid}" r="${bar * 0.15}" fill="#5a5a63"/>`)
        .join("") +
      `<rect x="${pill.x}" y="${mid - pill.height / 2}" width="${width * 0.5}" height="${pill.height}" rx="${pill.height / 2}" fill="#ffffff" fill-opacity="0.08"/>` +
      `<text x="${pill.x + bar * 0.45}" y="${mid + bar * 0.13}" font-family="${UI}" font-size="${bar * 0.36}" fill="${COLORS.muted}">${escapeXml(frame.address)}</text>`
    );
  }
  const look = TITLE_BARS[frame.os];
  const size = bar * 0.4;
  const title = escapeXml(frame.title);
  const head =
    `<rect x="${x}" y="${y}" width="${width}" height="${bar}" fill="${look.fill}"/>` +
    `<g font-family="${look.font}" font-size="${size}" font-weight="${look.weight}" fill="#e4e4e7">`;
  if (frame.os === "Windows") {
    return (
      head +
      `<text x="${x + bar * 0.45}" y="${mid + size * 0.35}">${title}</text>` +
      `<text x="${x + width - bar * 0.5}" y="${mid + size * 0.35}" text-anchor="end" font-size="${bar * 0.34}" letter-spacing="${bar * 0.5}" fill="#bcbcc4">─ ☐ ✕</text></g>`
    );
  }
  const centred = `<text x="${x + width / 2}" y="${mid + size * 0.35}" text-anchor="middle">${title}</text></g>`;
  if (frame.os === "macOS") return head + centred + lights(x + bar * 0.4, mid, bar * 0.19, bar * 0.24);
  const r = bar * 0.3;
  return (
    head +
    centred +
    `<circle cx="${x + width - bar * 0.55}" cy="${mid}" r="${r}" fill="#4a4a4a"/>` +
    `<text x="${x + width - bar * 0.55}" y="${mid + r * 0.36}" text-anchor="middle" font-family="${UI}" font-size="${r}" fill="#e4e4e7">✕</text>`
  );
}

/**
 * Under a framed picture on its stage, `width` by `height`: its soft shadow and its bar. `box` is the frame, bar and
 * picture together; `radius` rounds it.
 */
export function chromeSvg(
  width: number,
  height: number,
  scale: number,
  frame: Frame,
  box: Box,
  bar: number,
  radius: number,
): string {
  const s = scale;
  const defs =
    `<defs><filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${7 * s}"/></filter>` +
    `<clipPath id="frame"><rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="${radius}"/></clipPath>` +
    `<linearGradient id="mac" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3a3a3e"/><stop offset="1" stop-color="#2e2e32"/></linearGradient></defs>`;
  const shadow = `<rect x="${box.x}" y="${box.y + 5 * s}" width="${box.width}" height="${box.height}" rx="${radius}" fill="#000" fill-opacity="0.55" filter="url(#soft)"/>`;
  const body = `<g clip-path="url(#frame)">${barBody(frame, box.x, box.y, box.width, bar)}</g>`;
  return svg(width, height, defs + shadow + body);
}

/** Over Nostalgia Server's own top bar on macOS, which leaves room for them: the window's lights, scaled with it. */
export function insetLightsSvg(width: number, height: number, picture: Box): string {
  const unit = picture.width / 1060;
  return svg(width, height, lights(picture.x + 14 * unit, picture.y + 19 * unit, 6 * unit, 8 * unit));
}

/** The signs on the guide cards, drawn on a 24-unit grid with round 2-unit strokes. */
const SIGNS: Record<Icon, string> = {
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/><path d="M12 15v2.5"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/><path d="M12 3v2"/>',
};

/** A card's sign in the middle of its picture: white on a round pane of glass, `width` by `height` pixels in all. */
export function iconSvg(width: number, height: number, scale: number, icon: Icon): string {
  const r = 29 * scale;
  const cx = width / 2;
  const cy = height / 2;
  const unit = (28 * scale) / 24;
  return svg(
    width,
    height,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" fill-opacity="0.14" stroke="#fff" stroke-opacity="0.28" stroke-width="${scale}"/>` +
      `<g transform="translate(${cx - 14 * scale} ${cy - 14 * scale}) scale(${unit})" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${SIGNS[icon]}</g>`,
  );
}

/** A download button: its system's mark, the system and what the file is, on dark glass. */
export function buttonSvg(width: number, height: number, scale: number, icon: IconName, title: string, text: string) {
  const s = scale;
  const mark = 24 * s;
  return svg(
    width,
    height,
    `<rect x="${s / 2}" y="${s / 2}" width="${width - s}" height="${height - s}" rx="${12 * s}" fill="${COLORS.solid}" stroke="${COLORS.line}" stroke-width="${s}"/>` +
      `<svg x="${15 * s}" y="${(height - mark) / 2}" width="${mark}" height="${mark}" viewBox="0 0 24 24" fill="${COLORS.text}" color="${COLORS.text}">${ICONS[icon]}</svg>` +
      `<text x="${51 * s}" y="${height / 2 - 3 * s}" font-family="${UI}" font-size="${14.5 * s}" font-weight="600" fill="${COLORS.text}">${escapeXml(title)}</text>` +
      `<text x="${51 * s}" y="${height / 2 + 14 * s}" font-family="${UI}" font-size="${11 * s}" fill="${COLORS.muted}">${escapeXml(text)}</text>`,
  );
}
