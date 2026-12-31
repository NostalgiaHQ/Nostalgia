// The shell of enemy-territory.html: reads the view from the page's hash, draws the stage and the pickers. A moment is one of the fighting
// HUD's (hud.js) or a menu (MENUS, from menus.js). A menu's state is in the address too: #join-sand-1440-3&is=class
"use strict";

const VIEW = {
  moment: [["play", "Fighting"], ["walk", "Walking"], ["far", "Far goal"], ["act", "At the wall"], ["wounded", "Wounded"]],
  bg: [["sand", "Sand"], ["snow", "Snow"], ["dark", "Dark"]],
  size: [["1440", "1440 × 900"], ["1024", "1024 × 640"], ["844", "Phone"]],
  mates: [["3", "3 friends"], ["5", "5 friends"], ["5long", "Long names"]],
};
const ALL = [...VIEW.moment, ...Object.entries(MENUS).map(([k, m]) => [k, m.label])];
const SIZES = { 1440: [1440, 900], 1024: [1024, 640], 844: [844, 390] };

// Where the camera is in a moment, in the pictures' own 1440 x 900: middle, zoom, tilt. The pictures were taken alive with a gun in
// hand, so lying down, joining and the scope look at a part of them without it.
const CAMERA = {
  wounded: { sand: [352, 256, 2.3, -11], snow: [400, 262, 2.3, -11], dark: [1050, 262, 2.3, -11] },
  join: { sand: [560, 330, 1.45, 0], snow: [560, 330, 1.45, 0], dark: [560, 330, 1.45, 0] },
  sight: { sand: [985, 262, 3.6, 0], snow: [478, 178, 3.6, 0], dark: [910, 400, 3.6, 0] },
};
CAMERA["ask.lives"] = CAMERA["ask.last"] = CAMERA.wounded;
CAMERA.end = CAMERA["sight.mortar"] = CAMERA["sight.aside"] = CAMERA.join;
// The pictures have the game's own thin crosshair in the middle. Three pieces cover its lines (the mask is in shell.css): the left and
// right half with the picture from 26 px further out (on the sand the left one from the right side, clear of the cart), the dot with the
// picture from 9 px beside it. None of them reaches another line.
const cover = (bg) => [[670, 400, 50, 100, bg === "sand" ? 80 : -26, 0], [720, 400, 50, 100, 26, 0], [714, 444, 12, 12, 9, 9]]
  .map(([x, y, w, h, dx, dy]) => {
    const at = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    return `<i style="${at};background-position:${-(x + dx)}px ${-(y + dy)}px;--part:${670 - x}px ${400 - y}px"></i>`;
  })
  .join("");

const $ = (id) => document.getElementById(id);

function readHash() {
  const [view, ...flags] = decodeURIComponent(location.hash.slice(1)).split("&");
  const [moment, bg, size, mates] = view.split("-");
  const has = (list, v) => (list.some(([k]) => k === v) ? v : list[0][0]);
  const now = has(ALL, moment);
  const states = MENUS[now]?.states ?? [];
  const is = flags.find((f) => f.startsWith("is="))?.slice(3);
  return {
    is: states.length ? has(states, is) : null,
    sheet: /^(signs|plan)/.test(view) ? view : null,
    moment: now,
    bg: has(VIEW.bg, bg),
    size: has(VIEW.size, size),
    mates: has(VIEW.mates, mates),
    t: flags.some((f) => f.startsWith("t=")) ? Number(flags.find((f) => f.startsWith("t=")).slice(2)) : null, // stops the live map
    bare: flags.includes("bare"),
    plain: flags.includes("plain"),
    men: flags.includes("16") ? 16 : 8,
  };
}

const hashOf = (v) => `#${v.moment}-${v.bg}-${v.size}-${v.mates}${v.is && MENUS[v.moment] && v.is !== MENUS[v.moment].states[0][0] ? `&is=${v.is}` : ""}${v.men === 16 ? "&16" : ""}${v.plain ? "&plain" : ""}${v.bare ? "&bare" : ""}`;

function world({ moment, is, bg, plain }) {
  if (plain) return `<div class="world"></div>`;
  const [x, y, zoom, tilt] = (CAMERA[`${moment}.${is}`] ?? CAMERA[moment])?.[bg] ?? [720, 450, 1, 0];
  const at = `translate(720px,450px) rotate(${tilt}deg) scale(${zoom}) translate(${-x}px,${-y}px)`;
  return (
    `<div class="world"><div class="camera" style="transform:${at}">` +
    `<img src="enemy-territory/local/${bg}.jpg" alt="" onerror="this.parentNode.replaceChildren()">${cover(bg)}</div></div>`
  );
}

const CHIPS =
  `<div class="chips" aria-hidden="true"><span><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg><b>Menu</b><kbd>Esc</kbd></span>` +
  `<span><svg viewBox="0 0 24 24"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg><b>Full screen</b></span></div>`;

/** One look on the picture, as the game's window. */
function stageOf(v) {
  const [w, h] = SIZES[v.size];
  const size = { key: v.size, w, h, phone: v.size === "844", bg: v.bg, men: v.men, mates: parseInt(v.mates, 10), long: v.mates.endsWith("long") };
  return `${world(v)}<div class="opt m-${v.moment} s-${v.size} bg-${v.bg} quiet">${MENUS[v.moment] ? MENUS[v.moment].draw(size, v.is) : hud(v.moment, size)}</div>${CHIPS}`;
}

function draw(v) {
  const [w, h] = SIZES[v.size];
  const stage = $("stage");
  stage.className = `stage bg-${v.bg} s-${v.size}`;
  stage.style.cssText = `width:${w}px;height:${h}px`;
  stage.innerHTML = stageOf(v);
  UI.tabs();
}

function pickers(v) {
  const buttons = (id, field, list, on = v[field]) =>
    $(id).replaceChildren(
      ...list.map(([value, label]) => {
        const b = Object.assign(document.createElement("button"), { type: "button", textContent: label });
        b.setAttribute("aria-pressed", String(on === value));
        b.onclick = () => {
          location.hash = hashOf({ ...v, is: field === "moment" ? null : v.is, [field]: value }); // another screen starts at its first state
          requestAnimationFrame(() => $(id).querySelector("[aria-pressed=true]")?.focus());
        };
        return b;
      }),
    );
  const menu = MENUS[v.moment];
  const states = menu ? (menu.pickers?.(v.is) ?? [{ label: "State", list: menu.states, on: v.is }]) : [];
  for (const [i, id] of ["pick-is", "pick-step"].entries()) {
    const row = states[i];
    $(id).hidden = !row || row.list.length < 2;
    if (!row) continue;
    $(id).setAttribute("aria-label", row.label);
    buttons(id, "is", row.list, row.on);
  }
  // Lists show only how long names fit, so there the number of friends is left out.
  const names = menu?.mates === "names" ? [["3", "Short names"], ["5long", "Long names"]] : VIEW.mates;
  $("pick-mates").hidden = Boolean(menu && !menu.mates);
  $("about").textContent = menu?.note ?? "";
  buttons("pick-mates", "mates", names);
  buttons("pick-moment", "moment", VIEW.moment);
  buttons("pick-menu", "moment", ALL.slice(VIEW.moment.length));
  buttons("pick-bg", "bg", VIEW.bg);
  buttons("pick-size", "size", VIEW.size);
}

function fit() {
  const v = readHash();
  if (v.sheet) return;
  const [w, h] = SIZES[v.size];
  const scale = v.bare ? 1 : Math.min(1, $("page").clientWidth / w);
  $("stage").style.transform = v.bare ? "none" : `scale(${scale})`;
  $("frame").style.cssText = v.bare ? "" : `width:${w * scale}px;height:${h * scale}px`;
}

/** Says which drawings leave their grid, so that every sign keeps its place in a row. Follows the outlines themselves. */
function checkGrid() {
  for (const f of document.querySelectorAll(".signs figure")) {
    const root = f.querySelector("svg");
    const box = root.viewBox.baseVal;
    let over = 0;
    for (const el of root.querySelectorAll("path, circle")) {
      const m = root.getScreenCTM().inverse().multiply(el.getScreenCTM());
      const half = el.getAttribute("stroke") ? (el.getAttribute("stroke-width") * m.a) / 2 : 0;
      const length = el.getTotalLength();
      for (let i = 0; i <= 160; i++) {
        const p = el.getPointAtLength((length * i) / 160).matrixTransform(m);
        over = Math.max(over, box.x - p.x + half, box.y - p.y + half, p.x + half - box.x - box.width, p.y + half - box.y - box.height);
      }
    }
    if (over > 0.25) f.querySelector("figcaption").append(` · over by ${over.toFixed(1)}`);
  }
}

/* The sheets: every sign at three sizes on dark and on light, and the map small and large. */
function signSheet(only) {
  const names = Object.keys(ICONS);
  const sizes = only.includes("big") ? [128] : [20, 32, 64];
  const cell = (label, art) => `<figure>${art}<figcaption>${label}</figcaption></figure>`;
  const icons = names.map((n) => cell(n, sizes.map((px) => icon(n, px)).join(""))).join("");
  const ranks = MATCH.names.ranks.map((n, i) => cell(`${i} ${n}`, sizes.map((px) => rank(i, px)).join(""))).join("");
  const guns = Object.keys(WEAPONS).map((n) => cell(`${n}: ${weaponName(n)}`, sizes.map((px) => weapon(n, px)).join(""))).join("");
  // #signs-weapons and #signs-icons show one kind, -light adds only the light half, -big one large size.
  const part = (tone) =>
    `<section class="signs ${tone}">${only.includes("icons") ? "" : `<div class="weapons">${guns}</div>`}` +
    `${only.includes("weapons") ? "" : `<div class="icons">${icons}${ranks}</div>`}</section>`;
  return only.includes("light") ? part("on-light") : part("on-dark") + part("on-light");
}

function planSheet() {
  const marks = (px) => [
    ...MATCH.objectives.map((o) => ({ at: o.at, sign: o.sign, px, cls: o.owner === "allies" ? "blue" : o.owner === "axis" ? "red" : "" })),
    ...MATCH.players.filter((p) => p.team === "allies" && !p.you).map((p) => ({ at: p.at, sign: p.cls, px: px * 0.8, cls: "blue" })),
    { at: MATCH.you.at, sign: "me", px, turn: MATCH.you.heading },
  ];
  const { at, heading: turn } = MATCH.you;
  return (
    `<section class="plans"><div style="width:800px">${plan({ grid: true, names: true, marks: marks(22) })}</div>` +
    `<div><div style="width:180px">${plan({ marks: marks(12) })}</div><div class="round" style="width:180px">${plan({ at, turn, zoom: 2.4, ratio: 1, rim: "circle", marks: marks(16) })}</div>` +
    `<div class="round" style="width:180px">${plan({ at, turn, zoom: 1.2, ratio: 1, rim: "circle", breached: true, marks: marks(12) })}</div></div></section>`
  );
}

let shown; // the moment and state on the stage

function show() {
  const v = readHash();
  document.body.className = v.sheet ? "is-sheet" : v.bare ? "is-bare" : "";
  $("page").hidden = Boolean(v.sheet);
  $("sheet").hidden = !v.sheet;
  if (v.sheet) {
    $("sheet").innerHTML = v.sheet === "plan" ? planSheet() : signSheet(v.sheet);
    checkGrid();
    return;
  }
  if (v.moment !== shown?.moment || v.is !== shown.is) UI.enter(v, shown);
  shown = v;
  draw(v);
  if (!v.bare) pickers(v);
  radarView(v);
  fit();
}

addEventListener("hashchange", show);
addEventListener("resize", fit);
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches("input")) return;
  const v = readHash();
  if (v.sheet) return;
  const moments = ALL.map(([k]) => k);
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (step) location.hash = hashOf({ ...v, is: null, moment: moments[(moments.indexOf(v.moment) + step + moments.length) % moments.length] });
});
addEventListener("DOMContentLoaded", show);
