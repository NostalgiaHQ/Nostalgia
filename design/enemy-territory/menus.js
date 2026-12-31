// The menus of Enemy Territory, out of the same hand as the fighting HUD (hud.js). This file has what all of them share: the pieces, the
// list of screens, and the clicks and keys that make the mock-up answer. The screens: join.js, chart.js (the large map), scores.js (scores
// and the end), calls.js (voice, fireteam, questions), sights.js. Their data: menus-data.js.
//
// MENUS[moment] = { label, note, states, draw(size, is) }. states is a list of [key, label]; the page's address has the key: &is=key.
//   pickers(is) may group the states into more than one row of buttons (join.js).
//   lent[is]: what a state changes in PICK, or a function that says it. The next state gives it back. stays(from, is): not between these.
//   does: what its buttons with data-do can do. changed(field): what else a choice changes.
// Clicks: data-set="field:value" changes PICK, the choices made in the menus; data-go="key" goes to another state of the screen,
// data-to="moment" or "moment.state" to another screen; data-do="name" calls one of `does` first.
// Keys: a digit or letter presses what has data-key, Enter what has data-enter, Backspace what has data-back. In a row of choices
// (UI.row) the arrows move and Tab goes on to the next row.
"use strict";

window.MENUS = {};

/** What has been chosen, over all screens. on: the side you play on, null before you have joined. had: what you play now. */
window.PICK = {
  side: "allies", cls: "engineer", first: "thompson", second: "pistol", start: "city", on: null, had: {}, levels: MENU.levels,
  shut: "", said: "", lost: false, early: false, task: "task", list: "map", aim: "wall", group: "R",
};

window.UI = {
  /** The name a man has on this page: the last picker makes them long. */
  named: (name, { long }) => (long && MENU.long[name]) || name,
  cap: (label) => key(label),
  /** A small square with a sign in it, as on the round map: amber for what is chosen. */
  tile: (sign, px = 28) => `<i class="tile" style="--tile:${px}px">${icon(sign, Math.round(px * 0.68))}</i>`,
  /** A choice. o: set, go or to; on, off (why not), key, cls, title. */
  pick: (html, { set, go, to, does, on = false, off = "", key: k = "", cls = "", title = "" }) =>
    `<button type="button" class="pick ${cls}" ${set ? `data-set="${set}"` : ""} ${go ? `data-go="${go}"` : ""} ${to ? `data-to="${to}"` : ""} ${does ? `data-do="${does}"` : ""} ${k ? `data-key="${k}"` : ""} aria-pressed="${on}" ${off ? `aria-disabled="true"` : ""} ${off || title ? `title="${off || title}"` : ""}>${html}</button>`,
  /** Choices beside or under each other, of which one is taken. */
  row: (cls, name, html) => `<div class="${cls}" data-row role="group" aria-label="${name}">${html}</div>`,
  /** Any sign or weapon in a square cell, so that the words after it stand under each other. */
  sign: (name, px = 18) => `<i class="cell" style="--cell:${px}px">${weapon(name, WEAPONS[name] ? Math.min(px, ((px + 8) * 32) / WEAPONS[name][2]) : px)}</i>`,
  title: (text) => `<h3>${text}</h3>`,
  /** Four small squares: how far a skill is. A level won in this match is amber, the ones before are light. */
  level: (now, before = now) => `<i class="level">${[1, 2, 3, 4].map((n) => `<u class="${n <= before ? "on" : n <= now ? "new" : ""}"></u>`).join("")}</i>`,
  /** The match time, and the next start of your own side: the page is not told the enemy's. of: the whole time. */
  clock: (s, wave = true, of = "") => `<div class="clock"><span class="${PICK.on ?? "allies"}">${wave ? `${side(PICK.on ?? "allies", 13)}${s.wave[0]}` : ""}</span><b>${clock(s.left)}</b><small>${of}</small></div>`,
  /** In the clock's place before the match. */
  before: (text) => `<div class="clock is-text"><b>${text}</b></div>`,
  /** The face of a class in its ring, as in the fireteam. */
  disc: (cls, on = false) =>
    `<span class="disc ${on ? "is-on" : ""}">${face(cls, 46)}<svg class="ring" viewBox="0 0 60 60" width="60" height="60"><circle class="edge" cx="30" cy="30" r="26"/><circle class="${on ? "on" : "track"}" cx="30" cy="30" r="26"/></svg><i class="job">${icon(cls, 13)}</i></span>`,
};

{
  const stage = document.getElementById("stage");
  const states = (moment) => MENUS[moment]?.states.map(([k]) => k) ?? [];
  const go = (is, moment = readHash().moment) => {
    if (states(moment).includes(is)) location.hash = hashOf({ ...readHash(), moment, is });
  };

  /* ---- What a state changes for itself, and gives back ---- */
  let lent = {};
  UI.enter = ({ moment, is }, from) => {
    const menu = MENUS[moment];
    if (from?.moment === moment && menu?.stays?.(from.is, is)) return;
    Object.assign(PICK, lent);
    const own = menu?.lent?.[is] ?? {};
    const change = typeof own === "function" ? own() : own;
    lent = Object.fromEntries(Object.keys(change).map((field) => [field, PICK[field]]));
    Object.assign(PICK, change);
  };
  /** These choices were made for good: no state takes them back. */
  UI.keep = (...fields) => fields.forEach((field) => delete lent[field]);

  /** Tab stops once at each row, at what is chosen in it. */
  UI.tabs = () => {
    for (const row of stage.querySelectorAll("[data-row]")) {
      const all = [...row.querySelectorAll("button")];
      const here = all.find((b) => b.getAttribute("aria-pressed") === "true") ?? all[0];
      for (const b of all) b.tabIndex = b === here ? 0 : -1;
    }
  };

  /** Draws the stage again and gives the focus back to the same button. */
  function again(like) {
    draw(readHash());
    stage.querySelector(like)?.focus();
  }

  /** After a change to another state the focus goes back to the button it was on, or to what is chosen in the first row. */
  function keepFocus(el) {
    if (document.activeElement !== el) return;
    const text = el.textContent;
    const find = () => ([...stage.querySelectorAll("button")].find((b) => b.textContent === text) ?? stage.querySelector("[data-row] [tabindex='0'], button"))?.focus();
    addEventListener("hashchange", find, { once: true });
  }

  function press(el) {
    if (!el || el.getAttribute("aria-disabled") === "true") return;
    const { set, go: to, to: screen, do: does } = el.dataset;
    const menu = MENUS[readHash().moment];
    if (does) menu.does[does]();
    if (set) {
      const [field, value] = set.split(":");
      PICK[field] = value;
      menu.changed?.(field);
    }
    if (screen) go(screen.split(".")[1] ?? states(screen)[0], screen.split(".")[0]);
    else if (to) {
      keepFocus(el);
      go(to);
    } else if (set) again(`[data-set="${set}"]`);
  }

  stage.addEventListener("click", (e) => press(e.target.closest("[data-set], [data-go], [data-to]")));
  stage.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const row = step && e.target.closest("[data-row]");
    if (!row) return;
    const all = [...row.querySelectorAll("button")];
    all[(all.indexOf(e.target) + step + all.length) % all.length].focus();
    e.preventDefault();
    e.stopPropagation(); // the page's own arrows go to the next moment
  });
  addEventListener("keydown", (e) => {
    const v = readHash();
    if (!MENUS[v.moment] || e.ctrlKey || e.metaKey || e.altKey || e.target.matches("input")) return;
    if (/^[\da-z]$/i.test(e.key)) press(stage.querySelector(`[data-key="${e.key.toUpperCase()}"]`));
    else if (e.key === "Backspace") press(stage.querySelector("[data-back]"));
    else if (e.key === "Enter") {
      // Enter on a choice takes it. On the one that is taken already it goes on, as it does anywhere else.
      const b = e.target.closest("button");
      if (b && b.getAttribute("aria-pressed") !== "true") return;
      e.preventDefault();
      press(stage.querySelector("[data-enter]"));
    }
  });
}
