// The kit the page draws with. Everything returns an HTML string; signs take the text's colour (currentColor).
//
// MATCH          the made-up match, as data: you, objectives, places, players, team, feed, voice, join, end ... Read it below.
// icon(name, px = 24, cls)     a sign from ICONS. rank(0..10, px) our rank signs. side("allies" | "axis", px) star or bar cross.
//   A bare cross is the Axis; medicine always has its cross inside a disc or a case. Don't draw a loose one.
// weapon(name, px = 20, cls)   a silhouette from WEAPONS, muzzle to the right, px high and cropped to its own length.
//   Takes any ICONS name too (dynamite, mine, satchel), so a feed can call it for everything. weaponName(name) says it.
// key("V")       a key cap. num(1234), clock(1303) -> "21:43".
// roster("allies", men, "now" | "end")    players of a side, best first, each with xp, kills, deaths.
//
// The map is 240 x 150 metres, north up, x to the right, y down. Places are [x, y] in metres.
// plan({ at, zoom, turn, ratio, grid, names, breached, marks, rim, cls })
//   at [x, y] the middle (default: the map's), zoom 1 = the whole width, turn = your heading in degrees to have it up,
//   ratio = width / height (1.6 whole map, 1 for a round one), grid = lines and letters, names = the districts' names,
//   breached = the wall has its hole. It fills its parent's width; give .kit-plan a border-radius to make it round.
//   marks: [{ at, sign, px = 20, cls, turn, label, html }]: pixel sizes stay the same at any zoom. A mark's turn is a heading.
//   rim "circle" or "box" pins marks that are outside to the edge (class is-rim); without it they are left out.
// Colours are CSS variables on .kit-plan: --rock --ground --bed --road --house --yard --wall --shade --water --green --grid.
// planAt([x, y], sameOptions) -> { left, top (percent), out, angle }  to place your own things over a plan.
// bearing(to, from = you, heading = yours) -> -180..180 degrees from where you look. metres(to, from = you) -> whole metres.
//
// #signs shows every sign, #plan the map. &bare shows the stage alone, &plain without the picture, &16 16 a side.
"use strict";

/* ---------- Signs: 24 x 24, solid shapes, gaps of about 1.2, lines of 2 ---------- */

const round2 = (n) => Math.round(n * 100) / 100;
const solid = (d) => `<path fill-rule="evenodd" d="${d}"/>`;
const line = (d, w = 2, cap = "round") =>
  `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round" d="${d}"/>`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
/** A circle as part of a path, so that it cuts a hole. */
const hole = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0 ${r} ${r} 0 1 0 ${-2 * r} 0z`;
const turned = (deg, html, k = 1) => `<g transform="rotate(${deg} 12 12) translate(${round2(12 - 12 * k)} ${round2(12 - 12 * k)}) scale(${k})">${html}</g>`;

function starPath(x, y, outer, inner = outer * 0.42, points = 5) {
  const at = Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / points - Math.PI / 2;
    return `${round2(x + r * Math.cos(a))} ${round2(y + r * Math.sin(a))}`;
  });
  return `M${at.join("L")}z`;
}

function gearPath(teeth, outer, root) {
  const step = (Math.PI * 2) / teeth;
  const p = (r, a) => `${round2(12 + r * Math.sin(a))} ${round2(12 - r * Math.cos(a))}`;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    d += `${i ? "L" : "M"}${p(root, a - step * 0.3)}L${p(outer, a - step * 0.2)}L${p(outer, a + step * 0.2)}L${p(root, a + step * 0.3)}`;
  }
  return `${d}z`;
}

const guard = (d, w = 1.5) => line(d, w);
const COLT =
  solid("M27.3 3.4h1.4V2.1h2.8v1.3h32.8V2h2.1v1.4h1.3c1.2 0 1.9.7 1.9 1.9v5.3c0 1.2-.7 1.9-1.9 1.9h-5.2V9.7H27.3zM45.5 4.9v2h7.5v-2zM30 4.9v3.3h1V4.9zM32.2 4.9v3.3h1V4.9zM34.4 4.9v3.3h1V4.9zM70.5 4.5h1v4.3h-1z") +
  solid("M26.2 3.7v4.9l-1.5.1-2.5-2.8c-.7-.8-.3-1.8.8-1.9zM21.6 10.3l1-.6c1.3.7 2.5.9 4.2.9h34.7v2.6H44.8c-1.9 0-2.8.8-3.2 2.5l-3 12.9c-.3 1.2-1 1.8-2.2 1.8h-9.9c-1.4 0-2.1-1-1.8-2.4l3.2-12.7c-2.6-.7-4.8-2.4-6.3-5z") +
  guard("M43.3 14.2c-.9 4.9.3 7.4 3.7 7.4h3.5c3.1 0 4.6-2.4 4.6-7.4M48.8 14c.2 1.7-.1 2.9-.9 4", 1.9);

const HEART = "M12 21.5C6.5 17.3 1.5 13.3 1.5 8.3c0-3.3 2.5-5.8 5.6-5.8 2 0 3.8 1 4.9 2.7 1.1-1.7 2.9-2.7 4.9-2.7 3.1 0 5.6 2.5 5.6 5.8 0 5-5 9-10.5 13.2z";
const BRICKS = "M1.5 4.5h10v4.2h-10zM12.7 4.5h9.8v4.2h-9.8z";
const cartridge = (x, w) =>
  `M${x} 12.5V8.2h${w}v4.3zM${x} 7.1c0-2.3.7-3.9 ${w / 2}-5.6 ${round2(w / 2 - 0.7)} 1.7 ${w / 2} 3.3 ${w / 2} 5.6z`;

const STICK =
  `<g transform="rotate(38 9.5 15)">${solid("M5.7 9.2h7.6v1.9H5.7zM5.7 12.3h7.6v7H5.7zM5.7 20.5h7.6v.6a1.6 1.6 0 0 1-1.6 1.6H7.3a1.6 1.6 0 0 1-1.6-1.6zM7.3 6.4h4.4A1.6 1.6 0 0 1 13.3 8H5.7a1.6 1.6 0 0 1 1.6-1.6z")}</g>` + line("M14.9 8.2c1.300-2 2.600-3 4.300-3.300", 1.7);

window.ICONS = {
  // Classes
  soldier: 
    solid("M12 2.6c-5.6 0-9.4 3.8-9.6 9.2h19.2C21.4 6.4 17.6 2.6 12 2.6zM2.3 13l-.9 2.1c-.4.9.2 1.8 1.1 1.8h19c.9 0 1.5-.9 1.1-1.8L21.7 13z") +
    line("M6 18.4c.8 2.3 2.8 3.5 6 3.5s5.2-1.2 6-3.5", 1.8),
  medic: solid("M12 1.3a10.7 10.7 0 1 0 0 21.4 10.7 10.7 0 0 0 0-21.4zM9.1 5.5h5.8v3.6h3.6v5.8h-3.6v3.6H9.1v-3.6H5.5V9.1h3.6z"),
  engineer: turned(
    45,
    solid(`M9.6-1.4v5.2L12 5.3l2.4-1.5v-5.2a6 6 0 0 1 .4 11.2v12a2.8 2.8 0 0 1-5.6 0v-12a6 6 0 0 1 .4-11.2z${hole(12, 21.7, 1.2)}`),
  ),
  fieldops:
    solid("M5 1.2h2.4v6.3H5zM5 8.7h9.5a1.5 1.5 0 0 1 1.5 1.5v11.1a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5V10.2A1.5 1.5 0 0 1 5 8.7zM6 11.2v1.5h7.5v-1.5zM6 14v1.5h7.5V14zM8 18v2.5h3.5V18z") +
    line("M11.2 1.8c1.3.8 2.1 2 2.3 3.6M14.8.9c2.2 1.5 3.5 3.7 3.7 6.3", 1.8),
  covertops: turned(
    45,
    solid("M12-3.8a2.3 2.3 0 0 1 1.7 3.8c.9 2 1.1 4.2.5 6.5H9.8C9.2 4.2 9.4 2 10.3 0A2.3 2.3 0 0 1 12-3.8zM5.3 7.7h13.4v2.9H5.3zM8.8 11.8h2.6v15C9.3 23 8.6 18.3 8.8 11.8zM12.6 11.8h2.6c.2 6.5-.5 11.2-2.6 15z"),
    0.95,
  ),
  // Skills
  battlesense:
    solid(`M12 7.5c-4.6 0-8.5 2.5-11 6.7 2.5 4.3 6.4 6.7 11 6.7s8.5-2.4 11-6.7c-2.5-4.2-6.4-6.7-11-6.7z${hole(12, 14.2, 4.6)}${hole(12, 14.2, 2.5)}`) +
    line("M12 4.8V2M5.8 6.3 4.4 3.8M18.2 6.3l1.4-2.5", 1.8),
  engineering: solid(`${gearPath(8, 11, 8.2)}${hole(12, 12, 3.6)}`),
  firstaid: turned(
    -45,
    solid(`M3.3 7.2h3.5v9.6H3.3a4.8 4.8 0 0 1 0-9.6zM17.2 7.2h3.5a4.8 4.8 0 0 1 0 9.6h-3.5zM8 7.2h8v9.6H8z${hole(10.5, 10.2, 1)}${hole(13.5, 10.2, 1)}${hole(10.5, 13.8, 1)}${hole(13.5, 13.8, 1)}`),
  ),
  signals:
    dot(12, 7.5, 2.2) +
    line("M11.3 11 7.5 22M12.7 11l3.8 11M9.3 17.5h5.4", 1.9) +
    line("M7.7 11a5.5 5.5 0 0 1 0-7M4.6 13.8a10 10 0 0 1 0-12.6M16.3 11a5.5 5.5 0 0 0 0-7M19.4 13.8a10 10 0 0 0 0-12.6", 1.9),
  lightweapons: `<g transform="translate(-10.2 4.5) scale(.47)">${COLT}</g>`,
  heavyweapons: turned(
    45,
    solid("M12-2.2c2.9 2.4 4.6 5 4.9 7.7H7.1c.3-2.7 2-5.3 4.9-7.7zM7.1 6.7h9.8c.1 3.3-1.3 6-3.2 8.6h-3.4c-1.9-2.6-3.3-5.3-3.2-8.6zM10.5 16.5h3v1.9l4.2 2.5v5.2h-3.7v-3.2h-4v3.2H6.3v-5.2l4.2-2.5z"),
    0.86,
  ),
  disguise: solid(
    "M8.2 2 12 6.5 15.8 2l4.4 1.7c1 .4 1.7 1.2 1.9 2.3l1.3 8.5-4 .8-.9-4.5V22h-5.9V8.5L12 9l-.6-.5V22H5.5V10.8l-.9 4.5-4-.8L1.9 6c.2-1.1.9-1.9 1.9-2.3zM14.2 11.5v3.8h3v-3.8zM6.8 11.5v3.8h3v-3.8z",
  ),
  // Sides
  star: solid(starPath(12, 13, 12, 5)),
  bar: solid("M9.2 1.2h5.6v8h8v5.6h-8v8H9.2v-8h-8V9.2h8z"),
  barEdged: solid(
    "M9.9 1h4.2v8.9H23v4.2h-8.9V23H9.9v-8.9H1V9.9h8.9zM7 1h1.7v7.7H1V7h6zM17 1v6h6v1.7h-7.7V1zM7 23v-6H1v-1.7h7.7V23zM17 23h-1.7v-7.7H23V17h-6z",
  ),
  // Objectives
  flag: solid(
    "M3.5 1.2h2.4v21.6H3.5zM7.1 2.9c4-1.9 6.9 1.7 10.9.7 1.3-.3 2.6-.8 3.8-1.4v11.3c-1.2.6-2.5 1.1-3.8 1.4-4 1-6.9-2.6-10.9-.7z",
  ),
  wall: solid(`${BRICKS}M1.5 9.9h4.2v4.2H1.5zM6.9 9.9h10.2v4.2H6.9zM18.3 9.9h4.2v4.2h-4.2zM1.5 15.3h10v4.2h-10zM12.7 15.3h9.8v4.2h-9.8z`),
  breach: solid(
    "M1.5 4.5h6l-1.7 4.2H1.5zM22.5 4.5h-7l2.2 2.2-.8 2h5.6zM1.5 9.9h5.3l1.6 1.7-2.2 2.5H1.5zM22.5 9.9h-4.2l-2 1.6 1.5 2.6h4.7zM1.5 15.3h5.7l-1 1.8 2.2 2.4H1.5zM22.5 15.3h-6l-2.2 1.9.5 2.3h7.7zM10.3 17.3l2 .7-.7 1.5H9.7zM11.3 12.5l1.9-.8.5 1.8-1.7.6z",
  ),
  gun: 
    solid("M3 6.1h15.8V4.8H23v5.8h-4.2V9.3H3zM8.7.8h3.1l.3 4.1H8.9zM5 10.5h3.7c-1.3 1.9-1.9 4-1.7 6.5l-3.7 5.7H.7v-3.3zM9.9 10.5h2.7v.5l-2.7.9z") +
    solid(`${hole(14.3, 17.3, 5.6)}${hole(14.3, 17.3, 3.5)}${hole(14.3, 17.3, 1.5)}`),
  pump:
    solid("M8.3 8.9h5.4v1.3h3.8a3 3 0 0 1 3 3v1.9h-3v-1.9h-3.8v6.6h1.9v2.7H6.4v-2.7h1.9zM8.3 5.2h5.4v2.5H8.3z") +
    line("M11 5V3.2L5.2 2.2C3.2 2 2.2 3 2.2 5v7", 2.1) +
    solid("M19 16.7c1.2 1.6 1.9 2.7 1.9 3.7a1.9 1.9 0 0 1-3.8 0c0-1 .7-2.1 1.9-3.7z"),
  post:
    solid("M12 9.6 22.5 15v7.5H15v-4.7H9v4.7H1.5V15zM10.9 5.8h2.2v3h-2.2z") +
    dot(12, 4.3, 1.9) +
    line("M8.5 7.3a4.5 4.5 0 0 1 0-6M15.5 7.3a4.5 4.5 0 0 0 0-6M5.4 9.3a8.5 8.5 0 0 1 0-8M18.6 9.3a8.5 8.5 0 0 0 0-8", 1.8),
  door: solid(`M3.5 1.2h17v21.6h-2.6V3.8H6.1v19H3.5zM7.5 5.2h9v17.6h-9z${hole(14, 14, 1.2)}M9.3 7.2v4h5.4v-4z`),
  tank: solid(
    `M4.3 14.3h14.9a3.7 3.7 0 0 1 0 7.4H4.3a3.7 3.7 0 0 1 0-7.4z${[4.8, 9.5, 14.2, 18.8].map((x) => hole(x, 18, 1.45)).join("")}M2 13.1l1.7-3.3h14.6l3.2 3.3zM5.6 8.7l1.1-4.2h1.5V3.2h3.4v1.3h1.7l1.5 4.2zM14.6 5.3h5.7v-.7H23v3.2h-2.7v-.6h-5.2z`,
  ),
  truck:
    solid("M2.2 3.8h9.9c.7 0 1.2.5 1.2 1.2v9.7H1V5c0-.7.5-1.2 1.2-1.2zM14.5 7.3h3.7c.7 0 1.3.3 1.7.8l2.6 3.5c.3.4.5.9.5 1.4v4.9h-1.3a3.5 3.5 0 0 0-7 0h-.2zM16.2 9v3.2h4.3l-2-2.8a1 1 0 0 0-.8-.4zM1 15.9h12.3v2h-3.9a3.5 3.5 0 0 0-7 0H1z") +
    dot(5.9, 18.6, 2.4) +
    dot(18.2, 18.6, 2.4),
  documents: solid("M3 5.2v17.6h12.5v-2.1H5.1V5.2zM6.3 1.2h8.9v5.5h5.5v12.8H6.3zM16.4 1.5l4 4h-4zM8.7 9.5v1.6h9.6V9.5zM8.7 12.7v1.6h9.6v-1.6zM8.7 15.9v1.5h6v-1.5z"),
  // Tools and what they do
  // One stick at a slant with its fuse. The spark is there only when the charge is full, so "ready" shows by shape too.
  dynamite: STICK + solid("M20.6.9l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"),
  dynamiteOff: STICK,
  satchel: 
    solid("M3.5 8.3h17a2.2 2.2 0 0 1 2.2 2.2v3.4h-4v-1.7H15v1.7H9v-1.7H5.3v1.7h-4v-3.4a2.2 2.2 0 0 1 2.2-2.2zM1.3 15.1h4v2.4H9v-2.4h6v2.4h3.7v-2.4h4v5.5a2.2 2.2 0 0 1-2.2 2.2h-17a2.2 2.2 0 0 1-2.2-2.2zM6.4 13.3h1.5v3.1H6.4zM16.1 13.3h1.5v3.1h-1.5z") +
    line("M8.5 7c0-2.7 1.8-4 5.3-4", 1.8) + solid(starPath(17.3, 3.3, 3.3, 1.3, 6)),
  mine:
    solid("M8 10.8h8l.9 2.2H7.1zM4.7 14.2h14.6c2 0 3.7 1.5 3.7 3.5s-1.7 3.6-3.7 3.6H4.7c-2 0-3.7-1.6-3.7-3.6s1.7-3.5 3.7-3.5zM5 17v1.5h14V17z") +
    line("M12 7.8V2.5M6.4 8.3 3.5 4.5M17.6 8.3l2.9-3.8", 2),
  build: turned(
    -45,
    solid("M3.5-1h11.2c3.7 0 6.3 1.7 8 5-2.6-1.3-5-1.2-7.2.8V6h-12zM9.9 7.2h4.4l.5 16a2.7 2.7 0 0 1-5.4 0z"),
    0.79,
  ),
  pliers:
    solid(`M11.3 1.2v7.3H8.2C7.3 6 8 3 11.3 1.2zM12.7 1.2v7.3h3.1C16.7 6 16 3 12.7 1.2z${hole(12, 11.6, 2.6)}${hole(12, 11.6, 1)}`) +
    line("M9.3 13.2C6 15.5 5.8 18.5 7 21.7M14.7 13.2c3.3 2.3 3.5 5.3 2.3 8.5", 3),
  syringe: turned(
    45,
    solid("M8-3h8v2.2h-2.9v3.3h3.9v2.3h-1.3v12.7c0 .7-.6 1.3-1.3 1.3h-1.5v2.2h-.2V27h-1.4v-6h-.2v-2.2H9.6c-.7 0-1.3-.6-1.3-1.3V4.8H7V2.5h3.9V-.800H8zM10.3 6v4.2h3.4V6z"),
    0.9,
  ),
  medkit: solid("M8.5 2.5h7a2 2 0 0 1 2 2v2h-2.4V4.9H8.9v1.6H6.5v-2a2 2 0 0 1 2-2zM3.5 7.7h17a2.3 2.3 0 0 1 2.3 2.3v9.5a2.3 2.3 0 0 1-2.3 2.3h-17a2.3 2.3 0 0 1-2.3-2.3V10a2.3 2.3 0 0 1 2.3-2.3zM10.1 9.7v3.1H7v3.9h3.1v3.1h3.9v-3.1h3.1v-3.9H14V9.7z"),
  ammo: solid(`${cartridge(3.5, 4.6)}${cartridge(9.7, 4.6)}${cartridge(15.9, 4.6)}M1.5 13.7h21v7.3a1.7 1.7 0 0 1-1.7 1.7H3.2A1.7 1.7 0 0 1 1.5 21zM8 16.7v2.2h8v-2.2z`),
  adrenaline: solid(`${HEART}M13.6 5.8 7.9 12.7h3.5l-1.3 5.3 6-7.2h-3.6z`),
  smoke: 
    solid("M2 15.9h7v5.4a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 2 21.3zM3.5 13.1h4v1.7h-4z") +
    dot(6.3, 9.4, 1.9) + dot(11.1, 6.6, 2.9) + dot(17.4, 6.4, 5.4) + dot(14.2, 11.6, 3.6) + dot(19.3, 13.3, 3.7),
  airstrike: solid(
    "M8.5.8h7v1.5h-2.3c.7 1.5 1 3.4 1 5.1l7.3 1.3c1.2.2 1.9.9 1.9 1.9s-.8 1.7-2 1.8l-7.4.7-.8 5.1 3.9 1.6v2.1L12.7 21.3 12 23l-.7-1.7-4.4.6v-2.1l3.9-1.6-.8-5.1-7.4-.7c-1.2-.1-2-.8-2-1.8s.7-1.7 1.9-1.9L9.8 7.4c0-1.7.3-3.6 1-5.1H8.5z",
  ) + line("M4.5 16v2.6M19.5 16v2.6", 2.2),
  artillery: 
    turned(180, solid("M12 3.5c2.8 2.3 4.2 4.9 4.2 7.5H7.8c0-2.6 1.4-5.2 4.2-7.5zM7.8 12.2h8.4v5.3H7.8z")) +
    line("M9 4.2V1.8M15 4.2V1.8M5.8 17.8 2.5 15M18.2 17.8l3.3-2.8M6.3 21.8H2M17.7 21.8H22", 2),
  binoculars: solid(
    `M4.5 2.5h4.7v3.3H4.5zM14.8 2.5h4.7v3.3h-4.7zM4 7h6v13a1.7 1.7 0 0 1-1.7 1.7H2.7A1.7 1.7 0 0 1 1 20v-4.5zM20 7h-6v13a1.7 1.7 0 0 0 1.7 1.7h5.6A1.7 1.7 0 0 0 23 20v-4.5zM11.1 9h1.8v5.5h-1.8zM3 16.7v2.8h5v-2.8zM16 16.7v2.8h5v-2.8z`,
  ),
  // People and places
  wounded: 
    dot(4, 15.9, 3) +
    solid(`M8.2 14.8c0-1.1.8-1.9 1.9-1.9h4.2c2.7 0 5.5 1.2 7.9 2.9 1.2.9.8 3.1-.8 3.1H9.7c-.9 0-1.5-.6-1.5-1.5zM1 20.4h22v2H1zM16.5.8a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM15.3 3h2.4v2.1h2.1v2.4h-2.1v2.1h-2.4V7.5h-2.1V5.1h2.1z`),
  spawn: solid("M9.3 1.3 12 5.4l2.7-4.1 1.7 1.1-3 4.7 9.8 15.4h-7L12 13.3 7.8 22.5h-7l9.8-15.4-3-4.7z"),
  me: solid("M12 1.5 20.5 22 12 17.3 3.5 22z"),
  team:
    dot(12, 6.2, 3.7) + dot(4.4, 9, 2.6) + dot(19.6, 9, 2.6) +
    solid("M5.7 21.5c0-6.3 2.2-10.2 6.3-10.2s6.3 3.9 6.3 10.2zM4.3 12.8c.9 0 1.7.2 2.3.6-1.4 2.1-2.1 4.8-2.2 8.1H.8c0-5.6 1-8.7 3.5-8.7zM19.7 12.8c-.9 0-1.7.2-2.3.6 1.4 2.1 2.1 4.8 2.2 8.1h3.6c0-5.6-1-8.7-3.5-8.7z"),
  reinforcements:
    line("M3.4 15.2A9.2 9.2 0 0 1 18 5M20.6 8.8A9.2 9.2 0 0 1 6 19", 2.2, "butt") +
    solid("M20.8 1.5v6.7h-6.7zM3.2 22.5v-6.7h6.7z") +
    dot(12, 9.3, 2.5) + solid("M7.7 17.3c0-3.2 1.6-4.9 4.3-4.9s4.3 1.7 4.3 4.9z"),
  chat: solid("M4 2.5h16a2.5 2.5 0 0 1 2.5 2.5v10a2.5 2.5 0 0 1-2.5 2.5h-7.8L6 22.5v-5H4A2.5 2.5 0 0 1 1.5 15V5A2.5 2.5 0 0 1 4 2.5zM6 6.7v1.8h12V6.7zM6 11.2V13h8v-1.8z"),
  voice:
    solid("M15.5 3v15.5L8.7 15.3V6.2zM7.5 6.5v8.6H4a2.5 2.5 0 0 1-2.5-2.5V9A2.5 2.5 0 0 1 4 6.5zM5 16.3h3.3l1.8 5.2H6.7z") +
    line("M18.3 7.5c1.3 1.9 1.3 4.7 0 6.6M20.6 4.5c2.5 3.6 2.5 9 0 12.6", 1.9),
  clock: line("M12 2.2a9.8 9.8 0 1 0 0 19.6 9.8 9.8 0 0 0 0-19.6zM12 6.5V12l3.8 2.6", 2.2),
  head: solid(
    `M14.2 1.5c-4.2 0-7.2 2.7-7.3 6.6l.1 1.7-2 3c-.4.6-.1 1.2.6 1.3l1.2.2v2.8c0 1.5.9 2.3 2.4 2.3h2.2v3.2h9.2v-4.2c1.5-1.6 2.4-4.3 2.4-7.6 0-5.6-3.3-9.3-8.8-9.3z${hole(14.2, 8.4, 2)}M0 6.9h2.1c1.5 0 2.7.6 3.5 1.5-.8.9-2 1.5-3.5 1.5H0z`,
  ),
  // Small helpers
  heart: solid(HEART),
  run:
    dot(15.3, 3.7, 2.5) + line("M13.3 8.6 10.5 14l4 2.7-1.3 5.2", 2.9) + line("M12.8 8.8 8.2 9 5.7 12.3M14 9l2.5 3.7h3.7", 2.2) + line("M9.9 15.2 7.7 18.5H3.5", 2.7),
  charge: solid("M14.5.8 3.8 13.8h6.7L8.8 23.2 20.2 9.5h-7.1z"),
  tick: line("M3.5 12.5 9.5 18.5 20.5 5.5", 3.2),
  lost: line("M5 5l14 14M19 5 5 19", 3.2),
  lock: line("M7.5 10V7a4.5 4.5 0 0 1 9 0v3", 2.3) + solid(`M5.5 10.5h13a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 21v-9a1.5 1.5 0 0 1 1.5-1.5z${hole(12, 16.3, 1.7)}`),
  medal: solid(`M5 1h5l2 4.5L14 1h5l-4.3 8.3a7 7 0 1 1-5.4 0z${starPath(12, 15.9, 4.2, 1.8)}`),
  mouse: solid("M11.2 1.5v8.2H5V8.5a7 7 0 0 1 6.2-7zM12.8 1.5a7 7 0 0 1 6.2 7v1.2h-6.2zM5 11.2h14v4.3a7 7 0 0 1-14 0z"),
};

const svg = (box, w, h, inner, cls = "") =>
  `<svg class="kit-icon ${cls}" viewBox="${box}" width="${round2(w)}" height="${round2(h)}" fill="currentColor" aria-hidden="true">${inner}</svg>`;

window.icon = (name, px = 24, cls = "") => {
  if (!ICONS[name]) throw new Error(`kit: no sign called "${name}"`);
  return svg("0 0 24 24", px, px, ICONS[name], cls);
};
window.side = (team, px = 24, cls = "") => icon(team === "axis" ? "bar" : "star", px, cls);

/** Ranks: nothing but a dash, then one to three chevrons, one and two bars, one and two diamonds, one to three stars. */
window.rank = (n, px = 24, cls = "") => {
  const chevron = (y) => `M12 ${y}l9 5.5v3.4l-9-5.5-9 5.5v-3.4z`;
  const bar = (x) => `M${x} 4h4v16h-4z`;
  const diamond = (x, r) => `M${x} ${12 - r * 1.3}l${r} ${r * 1.3}-${r} ${r * 1.3}-${r}-${r * 1.3}z`;
  const signs = [
    "M6 10.5h12v3H6z",
    chevron(7.5),
    chevron(4.5) + chevron(10),
    chevron(1.7) + chevron(7.2) + chevron(12.7),
    bar(10),
    bar(5.5) + bar(14.5),
    diamond(12, 7),
    diamond(6, 5) + diamond(18, 5),
    starPath(12, 12.8, 9.5, 4),
    starPath(6.2, 12.5, 6, 2.5) + starPath(17.8, 12.5, 6, 2.5),
    starPath(12, 6.7, 5.9, 2.45) + starPath(6, 17.5, 5.9, 2.45) + starPath(18, 17.5, 5.9, 2.45),
  ];
  return svg("0 0 24 24", px, px, solid(signs[n]), cls);
};

/* ---------- Weapons: 96 x 32, side view, muzzle to the right. [name, left edge, width, drawing] ---------- */


window.WEAPONS = {
  thompson: ["Thompson", 2.5, 88.5,
    solid("M33.3 8.3v7L22 18.7c-6 2-10.7 5.2-15 8.6-1 .8-2.5.3-2.7-1L3.2 17.6c-.2-1.5.6-2.7 2-3.1L22 10.2c4-1.1 7-1.9 11.3-1.9z") +
    solid("M35.5 5.3h2.7l.9 2.2h26v6H61.5v2H37.5l-3.2-2V7.5h1.2zM44 9.4v1.3h12.5V9.4z") +
    solid("M66 9.2h19.2l.4-3.5h1.8l.4 3.5h2.7v2.7H66zM66 12.8h15.2c.8 0 1.3.7 1 1.5l-.6 1.8c-.2.7-.8 1-1.5 1H66z") +
    solid("M56 16.4h5.6v13H56zM39.5 16.4h6.3l-1 4.3-.9 6.4c-.1 1-.9 1.6-1.9 1.6h-3.1c-1.1 0-1.8-1-1.5-2.1z") +
    guard("M47 16.5c0 3.3 1 4.6 3.5 4.6H55M50.5 16v2.6")],
  mp40: ["MP 40", 3, 89,
    solid("M3.8 10.6c1.8-.6 3.8 0 4.2 1.8l1.7 8.3c.3 1.5-.6 2.7-2.1 2.7-1.2 0-2-.6-2.2-1.8z") +
    solid("M9.2 15.7 36.4 13v2.5L9.7 18.2zM34 7h2.3v5.2H34zM37.2 7.4H50l.9-2h3.3l.8 2h9v4.5H37.2zM47 8.9v1.1h9.5V8.9z") +
    solid("M65 8.3h17.7l.3-3.2h2.4l.3 3.2h1v2.6H65zM87.6 7.5h3.8v4.2h-3.8zM65 11.7h15v1.6c-1.1.2-1.7.9-1.8 2h-2.5c0-1.2-.7-1.9-1.7-2h-9z") +
    solid("M57.6 12.8h6.6v5h-6.6zM58.4 18.7h5v12h-5zM37.2 12.8h19.5v2.5H37.2z") +
    solid("M39.9 16.2h6.4l-2.7 10.1c-.3 1.1-1 1.7-2.1 1.7h-3.2c-1.3 0-2-1-1.6-2.2z") +
    guard("M47.2 16.1v1.7c0 1.7.8 2.5 2.5 2.5h3.1c1.9 0 3-1.1 3-3v-1.2M51 15.6v2.3")],
  sten: ["Sten", 3.5, 87.5,
    line("M33 10.3H6v13.9L24 17.5c3-1.1 5-1.5 9-1.5", 2.3, "butt") +
    solid("M33.5 7.5h1.2V5.2h2.5v2.3h10.6v6H33.5zM36.5 14.3h11.3v3.3H36.5z") +
    solid("M48.8 5h8.4v11.5h-8.4zM50.4 6.6v1.3h5.2V6.6z") +
    solid("M58.2 6.3h5.2v8.4h-5.2zM64.3 6.3h10.9v8.4H64.3zM76.1 6.3h10.8v8.4H76.1zM87.8 8.3h3v4.4h-3z") +
    guard("M39 17.6c0 3.3.9 4.4 3.3 4.4s3.3-1.1 3.3-4.4M42.3 17v2.6")],
  mp34: ["MP 34", 3, 89.5,
    solid("M3.2 15.2c-.1-1.6.8-2.7 2.4-2.8l18.9-1.1c3-.2 4.6 1.7 7.5 1.7h22.2v3.6H41.5L39 17c-2.5.3-4 1.6-5 3.2-1.1 1.8-3.4 2-4.6.4-1-1.3-2.3-1.7-4.3-1L7 25.7c-1.5.5-2.7-.2-2.8-1.8z") +
    solid("M30 7.5h17.5l1-2h4l.4 2h1.3v4.6H31.9c-1.1 0-1.9-.7-1.9-1.8z") +
    solid("M55.1 5h7.6v11.5h-7.6zM56.6 6.6v1.3h4.6V6.6z") +
    solid(`M63.6 7.2h20.7V4.7h2.3v2.5h1v6.2h-24z${[67.2, 71.5, 75.8, 80.1, 84.4].map((x) => hole(x, 10.3, 1.35)).join("")}M88.5 8.6h3.8v3.4h-3.8z`) +
    guard("M42.5 16.8c0 3.3.9 4.5 3.5 4.5s3.7-1.3 3.7-4.5M46 16.5v2.5")],
  garand: ["Garand with rifle grenade", 1.5, 94,
    solid("M2.2 15c-.1-1.6.8-2.7 2.4-2.8l18.6-.9c2.8-.1 4.3 1.5 6.8 1.5h27.2v3.6l-15 1.3h-4.5c-2.2 0-3.5.9-4.4 2.3-1 1.5-2.7 1.7-4 .7-1.4-1-2.9-1.2-5-.5L6 26.3c-1.5.5-2.6-.3-2.7-1.8z") +
    solid("M29.3 8h3l.9-1.5h3l.9 1.5h10.2v3.9H31c-1 0-1.7-.7-1.7-1.7zM48.2 8h9v3.9h-9zM58.1 8h6.6v7.7l-6.6.6z") +
    solid("M65.6 8.6h5.6l.7-3.1h1.5l.7 3.1h2.5v2.5h-11zM65.6 12h7.6v2.1h-7.6z") +
    solid("M77.6 4h4.6l-1.4 4.3h3.2v3.2h-3.2l1.4 4.3h-4.6zM85.2 8.2c1.7-2.7 3.9-4.2 5.8-4.2 2.5 0 4.2 2.6 4.2 5.9s-1.7 5.9-4.2 5.9c-1.9 0-4.1-1.5-5.8-4.2z") +
    guard("M34.3 19.3c.2 2.2 1.3 3.2 3.3 3.2 2.3 0 3.5-1.3 3.5-4.1")],
  k43: ["K43", 2, 91.5,
    solid("M2.7 15c-.1-1.6.8-2.7 2.4-2.8L25 11.5c2.6-.1 4 1.5 6.5 1.5h34.6v3.4l-13 .8H36.9c-2.1 0-3.3.9-4.2 2.3-1 1.5-2.7 1.7-4 .7-1.4-1-2.9-1.2-5-.5L6.5 26.1c-1.5.5-2.6-.3-2.7-1.8z") +
    solid("M31.5 8.3h3.7l1.2-1.9h12.2l1.3 1.9h4v3.8H33.2c-1 0-1.7-.7-1.7-1.7zM54.8 8.3h11.3v3.8H54.8zM67 8.3h4.7v7.4l-4.7.6z") +
    solid("M72.6 9h13.2V5.5h3.7V9h4v2.6H72.6zM72.6 12.5H79v1.7h-6.4z") +
    solid("M45.5 18.1h8.4l-.9 6.9c-.1.8-.7 1.3-1.5 1.3h-4.6c-.8 0-1.4-.6-1.4-1.4z") +
    guard("M36.9 18.3c.1 2.7 1.1 3.8 3.3 3.8 2.4 0 3.5-1.2 3.5-4.3")],
  fg42: ["FG 42", 2.5, 90,
    solid("M3 10.2C3 8.7 4 7.7 5.5 7.8c5.5.2 9.5 1.3 14.5 1.3h7.3v5.4H20c-5 0-8.6 1.7-13.9 3-1.5.4-2.7-.5-2.8-2z") +
    solid("M28.2 8.5h20.6v6H28.2zM37 5.9h2v1.8h-2zM44 5.9h2v1.8h-2z") +
    solid("M31.5 1.5h4.8l1.2.8h8.7l1.5-1.2h5.8v5h-5.8l-1.5-1.2h-8.7l-1.2.8h-4.8z") +
    solid("M35.5 15.4h7l-7.7 12.7c-.6.9-1.3 1.3-2.3 1.3h-3.1c-1.5 0-2.2-1.4-1.5-2.6z") +
    solid("M49.7 6.8h7.5v10.5h-7.5zM51.2 8.4v1.3h4.5V8.4z") +
    solid("M58.1 8.7h3.1v6.9h-3.1zM62.1 8.7h3.1v6.9h-3.1zM66.1 8.7h4.1v6.6l-4.1.3zM71.1 9.3h11V5.8h2.2v3.5h1.3v2.6H71.1zM71.1 12.8h11.5v1.7H71.1z") +
    solid("M86.5 8.3h1.5v4.6h-1.5zM88.9 8.3h1.5v4.6h-1.5zM91.2 8.3h1.2v4.6h-1.2z") +
    line("M82.5 15.5 60.5 19.2", 1.7) + guard("M43.3 17c.6 2.3 1.7 3.2 3.5 3.2 1.5 0 2.5-.8 2.9-2.5")],
  scoped: ["Scoped rifle", 1.5, 93.5,
    solid("M2.2 16.5c-.1-1.6.8-2.7 2.4-2.8l19.9-.9c2.8-.1 4.3 1.5 6.8 1.5h31.2v3.6L45 19.2h-4.5c-2.2 0-3.5.9-4.4 2.3-1 1.5-2.7 1.7-4 .7-1.4-1-2.9-1.2-5-.5L6 27.8c-1.5.5-2.6-.3-2.7-1.8z") +
    solid("M30.5 9.6h20v3.8H32.2c-1 0-1.7-.7-1.7-1.7zM51.4 9.6h11.1v3.8H51.4zM63.4 9.6h6.1v7.7l-6.1.6z") +
    solid("M27.5 2.6h6.7l1.3 1h5v-1.9h3.5v1.9h3.5L51.5 1.8h8v6.8h-8l-4-1.8h-12l-1.3 1h-6.7zM37 7.5h2.2v1.3H37zM45 7.5h2.2v1.3H45z") +
    solid("M70.4 10.3h3.2v2.6h-3.2zM74.5 8.7h12.1v5.8H74.5zM87.5 8.7h7v5.8h-7zM70.4 13.8h3.2v1.9h-3.2z") +
    guard("M36.8 20.8c.2 2.2 1.3 3.2 3.3 3.2 2.3 0 3.5-1.3 3.5-4.1")],
  colt: ["Colt", 21, 50.5, COLT],
  luger: ["Luger", 18.5, 55,
    solid("M53.7 5.2h14.1l.8-2.4h2.2l.4 2.4h1.3v3.9H53.7z") +
    solid(`M27.3 9.4c-.5-2.4.3-4.2 2.3-5.2l2.2-.9a4.2 4.2 0 0 1 7.5.4L52.8 4v7.3H31.5c-2.2 0-3.7-.4-4.2-1.9z${hole(35.6, 5.8, 1.7)}`) +
    solid("M29.3 12.2h26.9c1 0 1.5.5 1.5 1.4v1.3H43.3c-1.9 0-2.9.9-3.7 2.6L33.7 29.2c-.5 1-1.3 1.6-2.4 1.6h-9.5c-1.6 0-2.4-1.3-1.7-2.8l6.7-13.2c.6-1.2 1.2-2 2.5-2.6z") +
    guard("M43.7 16c-1.3 4.4.2 7 4 7s6.3-2.4 6.3-7.3M48.7 15.5c.5 1.7.3 3-.5 4.2", 1.9)],
  mg: ["Machine gun", 1.5, 93.5,
    solid("M2 10.2C1.8 8.3 3.2 7 5.1 7.4c4.7 1 8.9 2.4 13.9 2.4h2v4.7h-2c-5 0-9 2.8-13.2 5.6-1.5 1-3.2.2-3.3-1.6z") +
    solid("M22 7.6h5l1.3-1.6H40l2 1.6h3l.8-2h3.5l.5 2H52v7.3H22z") +
    solid("M28.3 15.8h6.2l-2.2 8.3c-.3 1-1 1.5-2 1.5h-3c-1.3 0-2-1-1.7-2.2z") +
    solid(`${hole(46.5, 20.7, 5)}M43.6 18.7h5.8v1.2h-5.8z`) +
    solid(`M52.9 7.6h27.6V4.7h2.3v2.9h3.3v7.3H52.9z${[55.7, 61.7, 67.7, 73.7, 79.7].map((x) => `M${x} 9.7h4v3.1h-4z`).join("")}M87 8.7l7.5-1v7.1l-7.5-1z`) +
    guard("M35.5 15.9c0 2.9.8 4 2.7 4 1.7 0 2.6-1.1 2.6-4") +
    line("M80.5 15.5 74 29.3M80.5 15.5l8.3 13.8M71.5 29.9h4.2M86.7 29.9H91", 1.9)],
  panzerfaust: ["Panzerfaust", 2.5, 91.5,
    solid("M3 13.5h1.6v7.5H3zM5.5 14.5H36v-10h2.4l1.2 10h3l1-2.7h10l.7 2.7h9.5v5.5H5.5zM37 6.5v1.3h.7V6.5zM37 9.2v1.3h1V9.2z") +
    solid("M64.7 13.8l9.3-6.3v19.5l-9.3-6.3zM74.9 7.1c2.2-.6 4.5-.7 7-.2 6.3 1.2 11.4 5.3 11.6 10.35-.2 5-5.3 9.15-11.6 10.35-2.5.5-4.8.4-7-.2z")],
  bazooka: ["Bazooka", 2, 92,
    solid("M2.5 7h2v12.5h-2zM5.4 9.5 9 10.3v5.9l-3.6.8zM10 10.2h32.5v6H10zM43.4 9.5h2v7.4h-2zM46.3 10.2H69V4.8h5.2v5.4H82v6H46.3z") +
    solid("M83 9l2.5-.9v10.2L83 17.4zM86.4 7.7l2.7-1v13l-2.7-1zM90 6.3 93.3 5v16.4L90 20.1zM12.5 6.2h10.8v3.1H12.5z") +
    solid("M25.5 17.1h13.7v3.3c0 1.2-.7 1.9-1.9 1.9h-3.6v5.3c0 1.2-.7 1.9-1.9 1.9h-4.4c-1.2 0-1.9-.7-1.9-1.9z") +
    solid("M46.5 17.1h5v8.7c0 1.1-.7 1.8-1.8 1.8h-1.4c-1.1 0-1.8-.7-1.8-1.8zM59.5 17.1h5v7.2c0 1.1-.7 1.8-1.8 1.8h-1.4c-1.1 0-1.8-.7-1.8-1.8z") +
    guard("M52.5 17.3c.2 2.7 1 3.7 2.9 3.7h3.5")],
  mortar: ["Mortar", 25, 49,
    line("M36.8 25.3 55 7.2", 5.6, "butt") + line("M55.9 6.3 60.2 2", 5.6, "butt") + dot(35.5, 26.5, 3.1) +
    solid("M26 28.3h22v2.6H26zM29 25.7h2.7v2H29zM40.5 25.7h2.7v2h-2.7z") +
    line("M52 13.5 62.5 30M52 13.5 70.5 30M58 22.7h4.7M60.5 30.6h3.4M68.8 30.6h3.4", 2) + solid("M42.9 7.3l3-3 3.8 3.8-3 3z")],
  flamethrower: ["Flamethrower", 3, 91,
    solid("M8 3.7h5.2a3.2 3.2 0 0 1 3.2 3.2v18.5a3.2 3.2 0 0 1-3.2 3.2H8a3.2 3.2 0 0 1-3.2-3.2V6.9A3.2 3.2 0 0 1 8 3.7zM21 3.7h4.5a3.2 3.2 0 0 1 3.2 3.2v18.5a3.2 3.2 0 0 1-3.2 3.2H21a3.2 3.2 0 0 1-3.2-3.2V6.9A3.2 3.2 0 0 1 21 3.7zM9 1h3.2v1.8H9zM21.7 1h3.2v1.8h-3.2zM4 11h.1z") +
    line("M29 24.5c6.5 2.3 9.5 0 10.5-4.5s2-6 5.5-6", 2) +
    solid("M45.5 11.9h29.8v3.9H45.5zM76.2 10.3h5.3v7.1h-5.3zM48.5 16.7h5.2l-1.7 8.7c-.2.9-.8 1.4-1.7 1.4h-1.6c-1.1 0-1.8-.9-1.6-1.9zM64 16.7h4.5v6.5c0 1-.6 1.6-1.6 1.6h-1.3c-1 0-1.6-.6-1.6-1.6z") +
    solid("M82.5 13.8c1.2-3.9 4.7-4.6 6-9.3 1.3 1.7 1.7 3.1 1.5 4.7 1.2-.6 1.9-1.6 2.2-2.9 1.5 3.2 1.8 6.6.6 9.3-1.6 3.6-8.5 3.7-10.3-1.8z")],
  grenade: ["Hand grenade", 35, 26,
    solid("M44.7 9.3h5.8v5h-6.8c-1.7 0-2.5-.8-2-2 .7-1.7 1.7-2.7 3-3zM51.4 9.3c1.3.3 2.3 1.3 3 3 .5 1.2-.3 2-2 2h-1zM41 15.2h2.7v4.9h-4.3c0-1.8.5-3.5 1.6-4.9zM44.6 15.2h5.9v4.9h-5.9zM51.4 15.2H55c1.1 1.4 1.6 3.1 1.6 4.9h-5.2zM39.4 21h4.3v4.9H41c-1.1-1.4-1.6-3.1-1.6-4.9zM44.6 21h5.9v4.9h-5.9zM51.4 21h5.2c0 1.8-.5 3.5-1.6 4.9h-3.6zM41.9 26.8h1.8v2.7c-.8-.6-1.4-1.5-1.8-2.7zM44.6 26.8h5.9v3.9h-5.9zM51.4 26.8h2.7c-.6 1.6-1.5 2.8-2.7 3.4z") +
    solid("M44.3 4h7.2v4.4h-7.2z") + line("M50.5 2.3h3.3c3.5 2.7 5.7 7 5.7 12.7", 2) + line("M42.7 6a2.9 2.9 0 1 1-1-2.2", 1.5)],
  stick: ["Stick grenade", 19, 58,
    solid("M19.5 13h3.8v6h-3.8zM24.2 13.6l31.5-.3v5.4l-31.5-.3zM56.6 11.5h2.2v9h-2.2zM59.7 9.5l1.5-.8h8.3v14.6h-8.3l-1.5-.8zM70.4 8.7h3.3c1.6 0 2.6 1 2.6 2.6v9.4c0 1.6-1 2.6-2.6 2.6h-3.3z")],
  knife: ["Knife", 18, 61,
    solid("M44.3 11.5h20.5c5.7 0 10 1.7 13.7 5-3.2 2.3-7 3.3-12 3.3H44.3zM47 14.7v1.3h17v-1.3zM40.8 7.5h2.6v16h-2.6zM35.6 11.8h4.3v7.5h-4.3zM30.7 11.8h4v7.5h-4zM25.8 11.8h4v7.5h-4zM22.6 11.5h2.3v8.1h-2.3c-2.2 0-3.8-1.7-3.8-4s1.6-4.1 3.8-4.1z")],
};

window.weapon = (name, px = 20, cls = "") => {
  if (!WEAPONS[name]) return icon(name, px, cls);
  const [, x, w, inner] = WEAPONS[name];
  return svg(`${x} 0 ${w} 32`, (w * px) / 32, px, inner, `kit-weapon ${cls}`);
};
window.weaponName = (name) =>
  WEAPONS[name]?.[0] ?? { dynamite: "Dynamite", satchel: "Satchel", mine: "Land mine", airstrike: "Airstrike", artillery: "Artillery", smoke: "Smoke" }[name] ?? name;

window.key = (label, cls = "") => `<kbd class="kit-key ${cls}">${label}</kbd>`;
window.num = (n) => n.toLocaleString("en-GB");
window.clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/* ---------- The match ---------- */

const man = (name, team, cls, rank, at, now, end, more = {}) => ({ name, team, cls, rank, at, now, end, ...more });
const nums = (xp, kills, deaths, ping) => ({ xp, kills, deaths, ping });

window.MATCH = {
  map: "Oasis",
  you: {
    name: "You", team: "allies", cls: "engineer", rank: 1, rankName: "Private 1st Class", at: [109, 86], heading: 58,
    health: 84, healthMax: 110, stamina: 62, charge: 70, chargeNeed: 66,
    weapon: "thompson", clip: 22, spare: 60, grenades: 4, pistol: "colt", pistolClip: 8, pistolSpare: 24,
    tools: [
      { sign: "pliers", name: "Pliers", key: "5" },
      { sign: "dynamite", name: "Dynamite", key: "6", note: "ready", ready: true },
      { sign: "mine", name: "Land mines", key: "7", note: "6 of 10 laid" },
    ],
    mines: [6, 10], xp: 47, skill: { sign: "engineering", name: "Engineering", level: 1, xp: 47, from: 20, next: 50 },
  },
  left: 1303, // seconds: 21:43
  wave: { allies: 12, axis: 19 }, // seconds to the next reinforcements
  warmup: 25, // seconds until the match starts, before it
  job: "Blow up the Old City wall: put dynamite at it, then arm it with the pliers.",
  jobShort: "Blow up the Old City wall",
  needs: [
    { sign: "charge", text: "Charge", have: "70 %", need: "66 %", ok: true },
    { sign: "dynamite", text: "Dynamite", have: "in your pack", key: "6", ok: true },
    { sign: "pliers", text: "Pliers", have: "in your pack", key: "5", ok: true },
  ],
  // The main line first, in order. state: done, now, later, side. owner: whose it is today.
  objectives: [
    { id: "flag", sign: "flag", name: "Old City flag", does: "Take the flag", state: "done", status: "Held by the Allies", owner: "allies", at: [64, 72] },
    { id: "wall", sign: "wall", name: "Old City wall", does: "Blow it up", state: "now", status: "Standing", owner: "axis", at: [126, 80], who: "engineer", with: ["dynamite"] },
    { id: "north", sign: "gun", name: "North gun", does: "Blow it up", state: "later", status: "Firing", owner: "axis", at: [188, 36], who: "engineer", with: ["dynamite"] },
    { id: "south", sign: "gun", name: "South gun", does: "Blow it up", state: "later", status: "Firing", owner: "axis", at: [190, 110], who: "engineer", with: ["dynamite"] },
    { id: "pump1", sign: "pump", name: "Old City water pump", does: "Build it", state: "side", status: "Not built", owner: null, at: [81, 83], who: "engineer", with: ["pliers"] },
    { id: "pump2", sign: "pump", name: "Oasis water pump", does: "Build it", state: "side", status: "Not built", owner: null, at: [46, 42], who: "engineer", with: ["pliers"] },
    { id: "post", sign: "post", name: "Command post", does: "Blow it up, then build ours", state: "side", status: "Held by the Axis", owner: "axis", at: [115, 35], who: "engineer", with: ["satchel", "dynamite"] },
  ],
  // Where you can come back. men: how many others of the side would come back there. The Axis' own are for the map only.
  spawns: [
    { id: "camp", name: "Allied camp", team: "allies", at: [17, 91], men: 2, metres: 92 },
    { id: "city", name: "Old City", team: "allies", at: [66, 66], men: 5, metres: 47, best: true },
    { id: "garrison", name: "Garrison", team: "axis", at: [222, 74], men: 8 },
  ],
  fireteam: {
    name: "Able",
    men: [
      { name: "You", cls: "engineer", health: 84 },
      { name: "Kowalski", cls: "medic", health: 96 },
      { name: "Reyes", cls: "covertops", health: 41 },
      { name: "Dunn", cls: "soldier", health: 0, wounded: true },
    ],
  },
  players: [
    man("You", "allies", "engineer", 1, [109, 86], nums(47, 6, 5, 24), nums(74, 11, 9, 24), { you: true, fireteam: true }),
    man("Kowalski", "allies", "medic", 2, [98.6, 91.4], nums(63, 4, 6, 31), nums(112, 9, 11, 31), { fireteam: true }),
    man("Reyes", "allies", "covertops", 2, [156, 70], nums(51, 9, 4, 48), nums(96, 19, 8, 48), { fireteam: true }),
    man("Dunn", "allies", "soldier", 1, [117, 71], nums(38, 7, 9, 35), nums(70, 14, 17, 35), { fireteam: true, wounded: true }),
    man("Miller", "allies", "soldier", 1, [97, 77], nums(33, 6, 5, 52), nums(61, 12, 12, 52)),
    man("Hale", "allies", "soldier", 1, [115, 95], nums(29, 5, 2, 29), nums(58, 10, 4, 29)),
    man("Novak", "allies", "engineer", 0, [84, 87], nums(17, 2, 6, 66), nums(41, 5, 12, 66)),
    man("Ortiz", "allies", "covertops", 0, [73, 74], nums(12, 3, 7, 88), nums(35, 8, 13, 88)),
    man("Brandt", "axis", "soldier", 2, [137, 71], nums(66, 12, 5, 27), nums(108, 23, 11, 27), { seen: true }),
    man("Weber", "axis", "fieldops", 2, [139, 86], nums(55, 9, 6, 33), nums(89, 17, 12, 33), { seen: true }),
    man("Vogel", "axis", "engineer", 1, [150, 60], nums(41, 5, 7, 41), nums(72, 9, 14, 41)),
    man("Kruse", "axis", "covertops", 1, [173, 82], nums(36, 4, 5, 38), nums(66, 8, 10, 38)),
    man("Lang", "axis", "soldier", 1, [184, 46], nums(28, 6, 6, 57), nums(52, 11, 13, 57)),
    man("Huber", "axis", "engineer", 1, [186, 100], nums(24, 3, 4, 44), nums(49, 6, 9, 44)),
    man("Seidel", "axis", "covertops", 0, [142, 104], nums(15, 3, 5, 71), nums(33, 7, 11, 71)),
    man("Roth", "axis", "soldier", 0, [214, 78], nums(9, 2, 5, 93), nums(21, 4, 13, 93)),
  ],
  // Fills a side to 16 for the scoreboard: name, class, rank.
  reserves: {
    allies: [["Carter", "medic", 1], ["Boyd", "fieldops", 1], ["Sikora", "soldier", 1], ["Lindgren", "engineer", 1], ["Marsh", "medic", 0], ["Doyle", "fieldops", 0], ["Whitlock", "soldier", 0], ["Pace", "engineer", 0]],
    axis: [["Albrecht", "medic", 1], ["Keller", "fieldops", 1], ["Fuchs", "soldier", 1], ["Dietrich", "engineer", 1], ["Hahn", "medic", 0], ["Pohl", "fieldops", 0], ["Schuster", "soldier", 0], ["Ziegler", "covertops", 0]],
  },
  feed: [
    { by: "Reyes", team: "allies", with: "sten", who: "Brandt" },
    { by: "Weber", team: "axis", with: "mp40", who: "Dunn" },
    { by: "You", team: "allies", with: "thompson", who: "Vogel", head: true },
  ],
  messages: ["The Allies hold the Old City"],
  chat: { by: "Kowalski", cls: "medic", team: "allies", text: "medic here, go for the wall" },
  call: { by: "Hale", cls: "soldier", team: "allies", text: "Cover me!" },
  near: { sign: "wall", name: "Old City wall", metres: 18 },
  gain: { xp: 3, skill: "Light Weapons", sign: "lightweapons" },
  act: { text: "Arming the dynamite", done: 0.62, key: "F", tool: "pliers", after: "It blows 30 s after it is armed. Get 10 m away.", left: 24, armed: "The dynamite is armed", guard: "Keep the Axis engineers from defusing it" },
  wounded: { by: "Weber", cls: "fieldops", team: "axis", with: "mp40", metres: 22, medic: "Kowalski", medicMetres: 12, key: "Space", wave: 12, lives: "Lives are not limited", help: "V" },
  sight: { cls: "covertops", weapon: "scoped", name: "Scoped Garand", clip: 8, spare: 20, metres: 64, zoom: 4, health: 90, healthMax: 110, stamina: 88, charge: 100 },
  classes: [
    { id: "soldier", name: "Soldier", does: "Carries the heavy weapons", men: 3, limit: null, weapons: ["thompson", "mg", "flamethrower", "bazooka", "mortar"] },
    { id: "medic", name: "Medic", does: "Heals, and gets the wounded back up", men: 1, limit: null, weapons: ["thompson"], need: "One medic for eight men" },
    { id: "engineer", name: "Engineer", does: "Builds, blows up, defuses, lays mines", men: 2, limit: null, weapons: ["thompson", "garand"], need: "The wall needs an engineer" },
    { id: "fieldops", name: "Field Ops", does: "Gives ammunition, calls airstrikes", men: 0, limit: null, weapons: ["thompson"], need: "No Field Ops" },
    { id: "covertops", name: "Covert Ops", does: "Scouts, snipes, takes uniforms", men: 2, limit: 2, weapons: ["sten", "fg42", "scoped"] },
  ],
  sides: [
    { id: "allies", name: "Allies", does: "Attack", men: 8, need: "No Field Ops" },
    { id: "axis", name: "Axis", does: "Defend", men: 8, need: "No medic" },
  ],
  weaponLimits: { mortar: [1, 1], mg: [0, 2] }, // taken, allowed. Classes have theirs in men and limit
  weaponNotes: { thompson: "30 rounds, close and middle range", garand: "8 rounds, and grenades from the muzzle" },
  // Voice menu: V, then the group's key, then the call's. The groups have all of the game's calls; more: those behind a second G.
  voice: [
    { key: "S", name: "Statements", to: "Your side", calls: [["P", "Path cleared"], ["W", "The enemy is weak"], ["C", "All clear"], ["I", "Incoming"], ["F", "Fire in the hole"], ["D", "I am defending"], ["A", "I am attacking"], ["T", "Taking fire"], ["M", "Mines cleared"], ["E", "Enemy in disguise"]] },
    { key: "R", name: "Requests", to: "Your side", open: true, calls: [["M", "Medic", "medic"], ["A", "Ammo", "ammo"], ["B", "Backup", "team"], ["E", "Engineer", "engineer"], ["C", "Cover me", "soldier"], ["H", "Hold fire", "lost"], ["W", "Where to", "flag"], ["O", "Covert Ops", "covertops"]] },
    { key: "C", name: "Commands", to: "Your side", calls: [["F", "Follow me"], ["G", "Let's go"], ["M", "Move"], ["C", "Clear the path"], ["O", "Defend our objective"], ["D", "Defuse the dynamite"], ["N", "Clear the mines"], ["R", "Reinforce the attack"], ["E", "Reinforce the defence"]] },
    { key: "T", name: "Talk", to: "Your side", calls: [["Y", "Yes"], ["N", "No"], ["T", "Thanks"], ["W", "You are welcome"], ["S", "Sorry"], ["O", "Oops"]] },
    { key: "G", name: "To all", to: "Both sides", calls: [["Y", "Yes"], ["N", "No"], ["W", "The enemy is weak"], ["H", "Hi"], ["B", "Bye"], ["S", "Great shot"], ["C", "Cheer"]], more: [["T", "Thanks"], ["W", "You are welcome"], ["O", "Oops"], ["S", "Sorry"], ["H", "Hold your fire"], ["G", "Good game"]] },
    { key: "F", name: "My class", to: "Your side", calls: [["F", "I am an engineer"]] },
    { key: "O", name: "Objectives", to: "Your side", calls: [["A", "On it"], ["D", "Can't do it"], ["C", "Done"], ["P", "Destroy the main objective"], ["S", "Destroy the second objective"], ["X", "Destroy what they built"], ["M", "I am building"], ["R", "Repair the vehicle"], ["V", "Stop the vehicle"], ["E", "Escort the vehicle"]] },
  ],
  end: {
    winner: "allies", title: "The Allies win", said: "The Allies blew up the South gun.", played: 1040, next: "Gold Rush", nextIn: 38, ready: [5, 8],
    you: { kills: 11, deaths: 9, xp: 74, skill: "Engineering", from: 1, to: 3, did: ["Old City wall blown up", "1 gun blown up"] },
    awards: [
      { sign: "medal", name: "Most experience", who: "Kowalski", value: "112", team: "allies" },
      { sign: "engineer", name: "Best engineer", who: "You", value: "", team: "allies", you: true },
      { sign: "lightweapons", name: "Most kills", who: "Brandt", value: "23", team: "axis" },
      { sign: "medic", name: "Best medic", who: "Kowalski", value: "", team: "allies" },
      { sign: "head", name: "Best accuracy", who: "Reyes", value: "38 %", team: "allies" },
      { sign: "heart", name: "Longest life", who: "Hale", value: "", team: "allies" },
    ],
  },
  keys: { use: "F", map: "G", scores: "Tab", voice: "V", giveUp: "Space", chat: "T", sideChat: "Y", reload: "R", ready: "F3", menu: "Esc", zoomIn: "=", zoomOut: "-" },
  names: {
    ranks: ["Private", "Private 1st Class", "Corporal", "Sergeant", "Lieutenant", "Captain", "Major", "Colonel", "Brigadier General", "Lieutenant General", "General"],
    classes: { soldier: "Soldier", medic: "Medic", engineer: "Engineer", fieldops: "Field Ops", covertops: "Covert Ops" },
    skills: { battlesense: "Battle Sense", engineering: "Engineering", firstaid: "First Aid", signals: "Signals", lightweapons: "Light Weapons", heavyweapons: "Heavy Weapons", disguise: "Covert Ops" },
  },
};

window.roster = (team, men = 8, when = "now") => {
  const real = MATCH.players.filter((p) => p.team === team).map((p) => ({ ...p, ...p[when] }));
  const more = MATCH.reserves[team].map(([name, cls, rank], i) => ({ name, team, cls, rank, ...nums(34 - i * 4, 6 - Math.floor(i / 2), 4 + (i % 4), 30 + i * 9) }));
  return [...real, ...more.slice(0, Math.max(0, men - real.length))].sort((a, b) => b.xp - a.xp);
};

window.metres = (to, from = MATCH.you.at) => Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]));
window.bearing = (to, from = MATCH.you.at, heading = MATCH.you.heading) => {
  const north = (Math.atan2(to[0] - from[0], from[1] - to[1]) * 180) / Math.PI;
  return ((((north - heading + 180) % 360) + 360) % 360) - 180;
};

/* ---------- The map: a desert town, drawn by us. 240 x 150 metres ---------- */

const TOWN = {
  ground: "M7 84C5 69 13 61 21 53c5-10 3-24 15-33C50 9 72 11 91 14c14 2 25-3 39-4 21-2 47 4 70 2 18 0 32 9 34 28 3 22 2 56-2 76-4 18-20 24-42 22-22-1-40 4-60 2-18-1-34 2-52-2-18-3-33-6-45-16C19 112 9 104 7 84z",
  bed: "M-12 124c22 6 38-1 58 3 26 5 44 3 80 0 22-2 36 8 62 4 26-4 40-2 66-10",
  roads: [
    "M17 93C26 90 30 84 40 79s16-3 24-4 20 5 32 7 24 0 30-2l24 0c14 0 22-3 34-3h38",
    "M66 70c2-10 6-17 10-24s14-9 26-9 18-3 26-3 14 2 24 2 22-2 34 1",
    "M150 80c2 12 4 20 12 26s20 4 28 3 12-8 14-14 6-12 8-18",
    "M186 77c0-14 1-26 2-38",
    "M64 78c-2 12 0 20 2 28s6 10 12 11",
    "M46 44c6 4 12 6 18 6",
  ],
  // [x, y, width, height, turn, yard]
  houses: [
    [53, 22, 13, 10, -7], [69, 17, 15, 11, -3, 1], [87, 20, 11, 11, 4], [101, 19, 14, 10, 1, 1],
    [50, 34, 11, 10, -8], [80, 33, 12, 8, 6], [94, 42, 12, 10, 3], [109, 43, 13, 13, 0, 1],
    [30, 62, 12, 10, -14], [44, 56, 11, 12, -10, 1], [57, 55, 9, 8, -5], [76, 53, 13, 15, 6, 1], [92, 56, 13, 14, 2, 1],
    [30, 88, 13, 11, 12], [46, 84, 13, 14, 8, 1], [69, 84, 9, 10, 4], [71, 98, 14, 13, 2, 1], [87, 91, 8, 9, -3], [89, 104, 15, 9, -2],
    [108, 101, 12, 12, 0, 1], [46, 103, 14, 10, 8], [108, 61, 12, 6, 0],
    [137, 20, 22, 9, 0], [139, 43, 9, 17, 0], [153, 46, 22, 12, 0, 1], [166, 20, 10, 10, 0], [139, 92, 11, 21, 0, 1], [157, 86, 20, 10, 0],
    [193, 52, 11, 16, 0], [194, 84, 9, 10, 0], [208, 26, 14, 20, 0, 1], [210, 92, 14, 22, 0, 1], [212, 54, 14, 12, 0], [168, 112, 12, 8, 0], [200, 116, 12, 8, 0],
  ],
  tents: [[12, 82], [21, 99], [11, 97], [24, 84]],
  wall: ["M134-6 131 20 128 44 126.5 66V75.5", "M126.5 84.5V100L128 122 131 156"],
  weak: "M126.5 75.5v9",
  towers: [[131, 20], [127.6, 48], [127, 104], [129, 128]],
  pits: [[188, 36], [190, 110]],
  palms: [[30, 34], [36, 29], [45, 34], [28, 41], [41, 47], [34, 48], [58, 114], [98, 118], [16, 75], [70, 47], [104, 80], [160, 68], [180, 64], [206, 72], [160, 124], [222, 118], [44, 74], [206, 18]],
  names: [["Oasis", [36, 25]], ["Old City", [84, 12.5]], ["Garrison", [178, 15]], ["Wadi", [60, 127]]],
};

const block = ([x, y, w, h, turn, yard], shade) => {
  const inner = yard && !shade ? `M${x + w * 0.3} ${y + h * 0.32}h${w * 0.4}v${h * 0.36}h${-w * 0.4}z` : "";
  return `<path fill-rule="evenodd" transform="rotate(${turn} ${x + w / 2} ${y + h / 2})" d="M${x} ${y}h${w}v${h}h${-w}z${inner}"/>`;
};
const palm = ([x, y]) => `<path d="${starPath(x, y, 2.8, 1.1, 6)}"/>`;

function townSvg({ breached, grid }) {
  const lines = [];
  if (grid) {
    for (let x = 30; x < 240; x += 30) lines.push(`M${x} 0V150`);
    for (let y = 30; y < 150; y += 30) lines.push(`M0 ${y}H240`);
  }
  const stroke = (d, w, colour, more = "") => `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="${w}" ${more}/>`;
  return (
    `<path fill="var(--rock)" d="M-240-240h720v630h-720z"/>` +
    `<path fill="var(--ground)" d="${TOWN.ground}"/>` +
    stroke(TOWN.bed, 13, "--bed") +
    stroke(TOWN.bed, 1, "--road", 'stroke-dasharray="7 5"') +
    TOWN.roads.map((d) => stroke(d, 5, "--road", 'stroke-linecap="round"')).join("") +
    `<path fill="var(--road)" d="M55 66l19-3 3 15-19 4zM146 72h20v14h-20zM180 70h16v13h-16z"/>` +
    `<ellipse cx="36" cy="38" rx="8.5" ry="5.5" transform="rotate(-18 36 38)" fill="var(--water)"/>` +
    `<g fill="var(--shade)" transform="translate(1.2 1.4)">${TOWN.houses.map((h) => block(h, true)).join("")}${TOWN.wall.map((d) => stroke(d, 5, "--shade")).join("")}</g>` +
    `<g fill="var(--house)">${TOWN.houses.map((h) => block(h)).join("")}</g>` +
    `<g fill="var(--yard)">${TOWN.tents.map(([x, y]) => `<path d="M${x} ${y - 3}l4 6h-8z"/>`).join("")}</g>` +
    `<g fill="var(--green)">${TOWN.palms.map(palm).join("")}</g>` +
    TOWN.pits.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="var(--ground)" stroke="var(--wall)" stroke-width="2.2" stroke-dasharray="19 6"/>`).join("") +
    TOWN.wall.map((d) => stroke(d, 5, "--wall")).join("") +
    (breached ? "" : stroke(TOWN.weak, 3.4, "--wall", 'stroke-dasharray="1.8 1.2"')) +
    `<g fill="var(--wall)">${TOWN.towers.map(([x, y]) => `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" rx="1.5"/>`).join("")}</g>` +
    (grid ? stroke(lines.join(""), 0.4, "--grid") : "")
  );
}

function planView({ at, zoom = 1, turn = 0, ratio = 1.6 } = {}) {
  const w = 240 / zoom;
  return { at: at ?? [120, 75], turn, w, h: w / ratio };
}

window.planAt = (to, opts = {}) => {
  const v = planView(opts);
  const a = (-v.turn * Math.PI) / 180;
  const [x, y] = [to[0] - v.at[0], to[1] - v.at[1]];
  let left = ((x * Math.cos(a) - y * Math.sin(a)) / v.w) * 2; // -1..1 from the middle
  let top = ((x * Math.sin(a) + y * Math.cos(a)) / v.h) * 2;
  const far = opts.rim === "circle" ? Math.hypot(left, top) : Math.max(Math.abs(left), Math.abs(top));
  const out = far > 1;
  if (out && opts.rim) [left, top] = [left / far, top / far];
  return { left: round2(50 + left * 50), top: round2(50 + top * 50), out, angle: round2((Math.atan2(left * v.w, -top * v.h) * 180) / Math.PI) };
};

window.plan = (opts = {}) => {
  const { ratio = 1.6, grid = false, names = false, breached = false, marks = [], rim, cls = "" } = opts;
  const v = planView(opts);
  const mark = (m) => {
    const p = planAt(m.at, opts);
    if (p.out && !rim) return "";
    const spin = m.turn === undefined ? "" : ` style="rotate:${round2(m.turn - v.turn)}deg"`;
    const art = m.html ?? `<span${spin}>${icon(m.sign, m.px ?? 20)}</span>`;
    return `<i class="kit-mark ${m.cls ?? ""} ${p.out ? "is-rim" : ""}" style="left:${p.left}%;top:${p.top}%">${art}${m.label ? `<b>${m.label}</b>` : ""}</i>`;
  };
  const words = names ? TOWN.names.map(([text, at]) => ({ at, html: `<em>${text}</em>`, cls: "kit-name" })) : [];
  const edge = grid ? [..."ABCDEFGH"].map((c, i) => `<u style="left:${i * 12.5 + 6.25}%;top:0">${c}</u>`).join("") + [1, 2, 3, 4, 5].map((n, i) => `<u class="row" style="top:${i * 20 + 10}%;left:0">${n}</u>`).join("") : "";
  return (
    `<div class="kit-plan ${cls}" style="aspect-ratio:${ratio}"><svg viewBox="${round2(v.at[0] - v.w / 2)} ${round2(v.at[1] - v.h / 2)} ${round2(v.w)} ${round2(v.h)}" aria-hidden="true">` +
    `<g transform="rotate(${-v.turn} ${v.at[0]} ${v.at[1]})">${townSvg({ breached, grid })}</g></svg>${edge}${[...words, ...marks].map(mark).join("")}</div>`
  );
};
