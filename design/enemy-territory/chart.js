// The large map, while its key is held: the whole map, the objectives with what is done and what to do, your side, the enemies it has
// spotted, the places to start from, and who called what a moment ago. It grows out of the round map's corner; your numbers and your weapon
// stay in theirs. One plays on meanwhile and has no cursor, so all texts are open; on a smaller screen digits choose which one is.
"use strict";

{
  const M = MATCH;
  const { P, STATE, box } = HUD;
  const { cap, tile, pick, named, clock: time } = UI;
  const s = STATE.play;
  const TASKS = MENU.tasks[M.you.team];
  const main = M.objectives.filter((o) => o.state !== "side");
  const others = M.objectives.filter((o) => o.state === "side");
  const order = [...main, ...others];

  /* ---- The list at the right ---- */
  const goal = (o, size) => {
    const [state, text] = TASKS[o.id];
    const all = size.key === "1440";
    const open = all || PICK.aim === o.id;
    const does = o.id === "post" ? "blow up" : o.does.replace(" it", "").toLowerCase();
    const n = order.indexOf(o) + 1;
    const line = `${all ? "" : cap(n)}${tile(o.sign, 24)}<b>${o.name}</b>${state === "done" ? `<span class="state">${icon("tick", 15)}done</span>` : state === "now" ? '<span class="state now">now</span>' : `<small>${does}</small>`}`;
    const cls = `goal-row ${state === "now" ? "is-now" : ""}`;
    return `<li>${all ? `<div class="${cls}">${line}</div>` : pick(line, { set: `aim:${o.id}`, on: open, key: n, cls })}${open ? `<p>${text}</p>` : ""}</li>`;
  };
  const goals = (size) => {
    const list = (name, of) => `<ul${size.key === "1440" ? "" : ` data-row role="group" aria-label="${name}"`}>${of.map((o) => goal(o, size)).join("")}</ul>`;
    return `<div class="goals"><h2>${M.map}</h2>${list("Objectives", main)}<h3>Also useful</h3>${list("Also useful", others)}</div>`;
  };

  /* ---- The map ---- */
  /** A player: their sign, and a small point where they look. */
  const man = (p, sign, px) => `<span>${icon(sign, px)}</span>${MENU.looks[p.name] === undefined ? "" : `<u class="looks" style="rotate:${MENU.looks[p.name]}deg"></u>`}`;
  const marks = (size, papers) => {
    const men = M.players.filter((p) => p.team === M.you.team && !p.you);
    const carries = (p) => papers && MENU.carriers[p.name];
    return [
      ...MENU.cabinets.map(([sign, at]) => ({ at, cls: "cabinet", html: `<span>${icon(sign, 13)}</span>` })),
      ...MENU.mines.own.map((at) => ({ at, cls: "mines", html: `<span>${icon("mine", 14)}</span>` })),
      ...MENU.mines.found.map((at) => ({ at, cls: "mines is-found", html: `<span>${icon("mine", 14)}</span>` })),
      ...M.objectives.filter((o) => o.id !== "flag").map((o) => ({ at: o.at, cls: `${o.state === "now" ? "aim" : "later"} ${size.key !== "1440" && PICK.aim === o.id ? "is-open" : ""}`, html: `<span>${icon(o.sign, o.state === "now" ? 19 : 15)}</span>` })),
      ...M.spawns.filter((p) => p.team === M.you.team).map((p) => ({ at: p.at, cls: `base ${p.best ? "is-yours" : ""} ${p.at[0] < 24 ? "is-edge" : ""}`, html: `<span>${icon("spawn", 17)}</span>`, label: `${p.name}${icon("team", 14)}<i>${p.men}</i>` })),
      ...M.players.filter((p) => p.seen || (carries(p) && p.team !== M.you.team)).map((p) => ({ at: p.at, cls: `foe is-man ${carries(p) ? "is-carrier" : ""}`, html: man(p, carries(p) ? "documents" : p.cls, 13) })),
      ...men.map((p) => ({
        at: p.at,
        cls: `man ${p.fireteam ? "is-mine" : ""} ${p.wounded ? "is-down is-left" : ""} ${carries(p) ? "is-carrier" : ""}`, // Dunn's name stands at the left, clear of the wall's sign
        html: man(p, p.wounded ? "medic" : carries(p) ? "documents" : MENU.states[p.name] === "disguised" ? "disguise" : p.cls, p.wounded ? 19 : 13),
        label: p.fireteam || carries(p) ? named(p.name, size) : "",
      })),
      ...men.filter((p) => MENU.said[p.name]).map((p) => ({ at: p.at, cls: "said", html: `<span>${icon(MENU.said[p.name], 13)}</span>` })),
      { at: M.you.at, turn: M.you.heading, sign: "me", px: 24, cls: "me" },
    ];
  };
  const legend = () =>
    `<span class="foe-key"><i></i>enemy seen</span><span class="allies">${icon("mine", 15)}<em>your mines</em></span><span class="axis">${icon("mine", 15)}<em>mine found</em></span><span><i class="said-key">${icon("voice", 12)}</i>just called</span>`;

  MENUS.chart = {
    label: "Large map",
    note:
      "While G is held. The game goes on under it, so nothing here needs a click: at the large size all texts are open, at the middle one digits 1 to 7 choose the open one, on the phone a tap does. Where a real map’s texts are longer than the list, the digits do it at every size. " +
      "Blue: your side, by class, with a small point where each one looks; your fireteam has its names. A diamond is an enemy your side has spotted, with their class. The small signs above two men are calls from the last seconds. A tent is a place your side starts from, with how many others come back there; the amber edge is yours. The enemy’s are not known. " +
      "Also on it: your side’s mines, the enemy’s that a covert ops has found, and the cabinets for health and ammunition. The squares are those the game names in the side’s chat (D 3).",
    mates: "names",
    states: [["map", "Map"], ["papers", "With papers to carry"]],
    draw: (size, is) =>
      `<div class="shade"></div><div class="menu chart-menu"><div class="big">${plan({ grid: true, names: true, marks: marks(size, is === "papers") })}` +
      `<p class="keys">${legend()}<span class="zooms">${cap("<b>,</b> out")}${cap("<b>.</b> in")}Zoom</span></p></div>${goals(size)}</div>` +
      `<div class="menu bare">${time({ left: s.left, wave: s.wave })}</div>` +
      (size.phone ? "" : `<div class="p left"><div class="you">${P.numbers(s)}</div></div>${box(P.arms(s), "gun")}`), // no room beside the map there
  };
}
