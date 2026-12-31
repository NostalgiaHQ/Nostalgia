// Through a scope, through the binoculars, and with the mortar set up. The corners stay the HUD's. What is steady in the hand and what the
// mortar needs is drawn at the place one looks at. No distances and no zoom number: the original has neither.
"use strict";

{
  const { P, STATE, box, cross } = HUD;
  const man = { soldier: { cls: "soldier", rank: 1, xp: 38, healthMax: 110 }, covertops: { cls: "covertops", rank: 2, xp: 51, healthMax: 110 }, fieldops: { cls: "fieldops", rank: 1, xp: 30, healthMax: 110 } };
  const SKILLS = { soldier: ["heavyweapons", 2], covertops: ["disguise", 2], fieldops: ["signals", 1] };
  const zoomOf = (size) => ({ 1440: 1, 1024: 0.92, 844: 0.74 })[size.key]; // the HUD's --k
  const base = { ...STATE.walk, fight: false, hp: 90, stamina: 88 };

  /** The HUD's corners around a sight. */
  const corners = (size, cls, s, arms, more = {}) =>
    `<div class="p left">${P.fireteam(size)}<div class="you" data-c>${P.numbers(s, man[cls], [SKILLS[cls], ["battlesense", 1], ["lightweapons", 1]])}</div></div>` +
    `<div class="p corner">${P.map(s, more)}</div>${box(P.times(s), "top")}${box(arms, "gun")}`;
  const svg = ({ w, h }, inner) => `<svg class="sight" viewBox="${-w / 2} ${-h / 2} ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${inner}</svg>`;
  const around = ({ w, h }, holes) => `<path class="dark" fill-rule="evenodd" d="M${-w} ${-h}H${w}V${h}H${-w}z${holes}"/>`;
  const ring = (x, r) => `M${x - r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  const hair = (d) => `<path class="edge" d="${d}"/><path class="hair" d="${d}"/>`;

  /** steady: 0 to 1, how still the aim is. The arc at the foot of the circle fills from its middle and is full when the shot goes where one looks. */
  const scope = (size, steady = 0.7) => {
    const r = Math.round(size.h / 2 - 50 * (size.h / 900) ** 0.45); // clear of the time above it
    const at = (deg, k) => `${(k * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(k * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;
    const arc = (part) => `M${at(-16 * part, r - 20)}A${r - 20} ${r - 20} 0 0 0 ${at(16 * part, r - 20)}`;
    return svg(
      size,
      `<radialGradient id="glass"><stop offset="0.86" stop-color="#0d0a05" stop-opacity="0"/><stop offset="1" stop-color="#0d0a05" stop-opacity="0.75"/></radialGradient><circle r="${r}" fill="url(#glass)"/>` +
        around(size, ring(0, r)) + `<circle class="rim" r="${r}"/>` +
        `<path class="post" d="M${-r} 0H${-r * 0.42}M${r * 0.42} 0H${r}M0 ${r * 0.42}V${r - 34}"/>` + hair(`M${-r * 0.42} 0H${r * 0.42}M0 ${-r}V${r * 0.42}`) +
        `<path class="track-edge" d="${arc(1)}"/><path class="track" d="${arc(1)}"/><path class="steady" d="${arc(steady)}"/>`,
    );
  };

  /** Two circles, narrow enough that three friends stand on the dark at the large size. Where they reach into the left one, it darkens softly under them. */
  const glasses = (size) => {
    const r = Math.round(size.h * 0.4);
    const x = Math.round(r * 0.56);
    const k = size.h / 900;
    // The two circles as one outline: each from one crossing to the other.
    const y = Math.sqrt(r * r - x * x).toFixed(1);
    const both = `M0 ${-y}A${r} ${r} 0 1 0 0 ${y}A${r} ${r} 0 1 0 0 ${-y}z`;
    const ticks = [[-300, 15], [-200, 32], [-100, 15], [0, 64], [100, 15], [200, 32], [300, 15]].map(([dx, high]) => `M${dx * k} ${(-high / 2) * k}v${high * k}`).join("");
    const hud = zoomOf(size);
    const reach = 12 + size.mates * 74; // how far the friends go, in the HUD's px
    const under = reach * hud > size.w / 2 - x - r * 0.72 ? `<radialGradient id="under"><stop offset="0.72" stop-color="#0d0a05" stop-opacity="0.94"/><stop offset="1" stop-color="#0d0a05" stop-opacity="0"/></radialGradient><ellipse class="under" cx="${-size.w / 2 + (reach - 142) * hud}" cy="${size.h / 2 - 175 * hud}" rx="${225 * hud}" ry="${125 * hud}"/>` : "";
    return svg(size, around(size, both) + `<path class="rim" d="${both}"/>${under}` + hair(`M${-360 * k} 0H${360 * k}${ticks}`));
  };

  /* ---- The mortar: two scales, 6 px a degree. The mark in the middle is where it points now ---- */
  const MORTAR = { turn: 58, up: 63, turns: [28, 88], ups: [43, 93], last: { turn: 52, up: 67 }, asks: [{ who: "Boyd", turn: 47 }, { who: "Doyle", turn: 131 }] };
  const HALF = { turn: 250, up: 132 }; // how much of each scale one sees, in px from its middle
  const scale = (now, [from, to], half, upright) => {
    const px = 6;
    const marks = [];
    for (let deg = Math.ceil(now - half / px); deg <= now + half / px; deg++) {
      const p = (deg - now) * px * (upright ? -1 : 1);
      const long = deg % 10 === 0 ? 18 : deg % 5 === 0 ? 12 : 7;
      const dim = deg < from || deg > to ? "is-out" : "";
      marks.push(`<path class="tick ${dim}" d="${upright ? `M0 ${p}h${long}` : `M${p} 0v${long}`}"/>`);
      if (deg % 10 === 0 && Math.abs(p) > 24) marks.push(upright ? `<text class="${dim}" x="26" y="${p + 5}">${deg}</text>` : `<text class="${dim}" x="${p}" y="36" text-anchor="middle">${(deg + 360) % 360}</text>`);
    }
    return marks.join("");
  };
  const mortar = (size, asks) => {
    const x = (deg) => (deg - MORTAR.turn) * 6;
    const y = (deg) => (MORTAR.up - deg) * 6;
    // Who asks for fire: a point over their direction, or at the end of the scale when they are further round.
    const ask = ({ who, turn }) => {
      const at = x(turn);
      if (Math.abs(at) < HALF.turn) return `<g transform="translate(${at} -7)"><path class="asks" d="M0 0l-7-10h14z"/><text class="asks-by" y="-15" text-anchor="middle">${who}</text></g>`;
      const way = Math.sign(at);
      return `<g transform="translate(${way * (HALF.turn - 4)} -16)"><path class="asks" d="M${way * 8} 0l${-way * 11}-7v14z"/><text class="asks-by" x="${-way * 9}" y="5" text-anchor="${way > 0 ? "end" : "start"}">${who}</text></g>`;
    };
    const flat =
      `<g transform="translate(0 162)"><path class="back" d="M-240-24H240V38H-240z"/><g class="scale"><path class="line" d="M${-HALF.turn} 0H${HALF.turn}"/>${scale(MORTAR.turn, MORTAR.turns, HALF.turn, false)}` +
      MORTAR.turns.map((deg) => (Math.abs(x(deg)) < HALF.turn ? `<path class="end" d="M${x(deg)}-9V20"/>` : "")).join("") +
      `<path class="last" d="M${x(MORTAR.last.turn)}-9v18"/>${asks.map(ask).join("")}` +
      `<path class="points" d="M0-3l-8-12h16z"/><text class="value" y="40" text-anchor="middle">${MORTAR.turn}°</text></g></g>`;
    const high =
      `<g transform="translate(190 -10)"><path class="back" d="M-14-124H60V124H-14z"/><g class="scale"><path class="line" d="M0 ${-HALF.up}V${HALF.up}"/>${scale(MORTAR.up, MORTAR.ups, HALF.up, true)}` +
      MORTAR.ups.map((deg) => (Math.abs(y(deg)) < HALF.up ? `<path class="end" d="M-9 ${y(deg)}H20"/>` : "")).join("") +
      `<path class="last" d="M-9 ${y(MORTAR.last.up)}h18"/><path class="points" d="M-3 0l-12-8v16z"/><text class="value" x="24" y="8">${MORTAR.up}°</text></g></g>`;
    return svg(size, `<g transform="scale(${zoomOf(size)})">${flat}${high}</g>`);
  };

  /** Through a scope: the gun, its bullets and two hand grenades. */
  const aiming = (size, steady, more) => {
    const s = { ...base, spare: 20, ...more };
    return scope(size, steady) + corners(size, "covertops", s, P.arms(s, "scoped", 2, ["satchel", "satchel"]));
  };
  const setUp = (size, asks) => {
    const s = { ...base, clip: 11, spare: "", charge: 45, at: [84, 100], heading: MORTAR.turn };
    const more = [...asks.map((a) => ({ at: a.turn === 47 ? [142, 45] : [131, 141], cls: "ask-here", html: `<span>${icon("artillery", 13)}</span>` })), { at: [133, 62], cls: "fell", html: `<span>${icon("lost", 13)}</span>` }];
    return `<div class="shade"></div>${cross()}${mortar(size, asks)}` + corners(size, "soldier", s, P.arms(s, "mortar", 4, ["heavyweapons", "heavyweapons"]), { zoom: 1.4, more });
  };
  const VIEW_OF = {
    scope: (size) => aiming(size, 0.7, { clip: 8 }),
    unsteady: (size) => aiming(size, 0.18, { clip: 7, stamina: 20 }),
    glasses: (size) => glasses(size) + corners(size, "fieldops", base, `<div>${icon("binoculars", 30)}</div>${P.charge(base, 20, "tall", ["artillery", "artillery"])}`),
    mortar: (size) => setUp(size, MORTAR.asks.slice(0, 1)),
    aside: (size) => setUp(size, MORTAR.asks),
  };

  MENUS.sight = {
    label: "Sights",
    note:
      "The scope’s arc at the foot of the circle fills from its middle as the aim gets steady: full, the shot goes where one looks. Binoculars: the charge in the corner says when a field ops can call artillery. " +
      "Mortar: direction below, height at the right, each with its number. Red: the last shell, also as a cross on the round map. Amber: where a field ops asks for fire; an arrow at the end of the scale means further round than one sees. The brackets are how far the mortar turns.",
    mates: true,
    states: [["scope", "Scope"], ["unsteady", "Unsteady"], ["glasses", "Binoculars"], ["mortar", "Mortar"], ["aside", "Mortar, a call aside"]],
    draw: (size, is) => VIEW_OF[is](size),
  };
}
