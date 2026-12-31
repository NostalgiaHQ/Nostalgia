// Joining, and changing one's mind while waiting for the reinforcements. MENUS.join has two layouts of the same choices to pick from:
// "one", everything in view, and "by steps": side, class, weapon, start, one large choice after another. MENUS.wait is the small panel
// one sees while a friend is followed. What it sends: team <r|b|s> <class> <first> <second> and setspawnpt <n>.
//
// What the page knows of a side (its classes, start points and next start) it knows of both before you have joined, and only of your own
// after that: known().
"use strict";

{
  const M = MATCH;
  const { P, STATE, box, cross, feed, friends } = HUD;
  const { cap, tile, pick, title, level, row, sign, disc } = UI;
  const n = () => (PICK.side === "axis" ? 1 : 0); // which name of a weapon
  const sideName = (id) => M.sides.find((s) => s.id === id)?.name ?? "Watch";
  const signOf = { allies: "star", axis: "bar", watch: "binoculars" };
  const clsName = (id) => M.names.classes[id];
  const known = () => PICK.side !== "watch" && (!PICK.on || PICK.on === PICK.side);
  const levelOf = (skill) => PICK.levels[skill] ?? 0;
  const plural = (count, one) => `${count} ${one}${count === 1 ? "" : "s"}`;

  /* ---- Class: how many others of the side play it; with a limit, how many may ---- */
  const men = (id) => {
    if (!known()) return { count: null, full: false };
    const { limit } = M.classes.find((c) => c.id === id);
    const count = MENU.counts[PICK.side][id];
    return { count, limit, full: limit !== null && count >= limit };
  };

  /* ---- Weapons ---- */
  const armFull = (w) => {
    const [taken, most] = known() && w.limit ? M.weaponLimits[w.limit] : [0, 99];
    return taken >= most ? `${taken} of ${most}` : "";
  };
  const lacks = (w) => Boolean(w.need && levelOf(w.need[0]) < w.need[2]);
  const firsts = () => MENU.arms[PICK.cls];
  const seconds = () => MENU.seconds(PICK.cls).filter((w) => w.sign[0] !== first().sign[0]);
  const free = () => seconds().filter((w) => !lacks(w)); // the second weapons you may take
  const first = () => firsts().find((w) => w.id === PICK.first) ?? firsts()[0];
  const second = () => free().find((w) => w.id === PICK.second) ?? free()[0];
  /** What it starts with: a level of Light Weapons gives one more clip. */
  const comes = (w) => {
    if (w.comes) return `<i>${w.comes}</i>`;
    const spare = w.spare + (levelOf("lightweapons") ? (w.twice ? w.clip / 2 : w.clip) : 0);
    return `<i title="${w.clip} loaded, ${spare} in reserve">${w.clip} + ${spare}<span> rounds</span></i>`;
  };
  const silhouette = (w, px) => `<span class="arm">${weapon(w.sign[n()], w.twice ? px * 0.85 : px).repeat(w.twice ? 2 : 1)}</span>`;

  /* ---- Start points. The game keeps the wish for a lost one, and starts you at the next of your own until it is won back ---- */
  const ANY = { id: "any", name: "Anywhere" };
  const starts = () => [...M.spawns.filter((s) => s.team === PICK.side), ANY];
  const start = () => starts().find((s) => s.id === PICK.start) ?? starts()[0];
  const lost = (s) => PICK.lost && Boolean(s.best);
  const held = () => M.spawns.filter((s) => s.team === PICK.side && !lost(s));
  const real = () => (start() === ANY || lost(start()) ? (held().find((s) => s.best) ?? held()[0]) : start());

  /* ---- What must give way when a class or a weapon is full: the first free class, the class's own weapon. One line says so ---- */
  const moved = ({ cls, first: arm }) => {
    if (men(cls).full) {
      const next = M.classes.find((c) => !men(c.id).full).id;
      return { cls: next, first: MENU.arms[next][0].id, said: `${clsName(cls)} is full, so you play ${clsName(next)}.` };
    }
    const [own] = MENU.arms[cls];
    const taken = MENU.arms[cls].find((w) => w.id === arm) ?? own;
    if (!armFull(taken)) return { cls, first: taken.id, said: "" };
    return { cls, first: own.id, said: `The ${taken.name[n()]} is in use, so you carry the ${own.name[n()]}.` };
  };
  function changed(field) {
    if (field === "side") PICK.start = M.spawns.find((s) => s.team === PICK.side && s.best)?.id ?? starts()[0].id;
    if (field === "cls") PICK.first = MENU.arms[PICK.cls][0].id;
    if (["side", "cls", "first"].includes(field)) Object.assign(PICK, moved(PICK));
  }

  /* ---- The choices. big: by steps ---- */
  const crowd = (id) => (id === "watch" ? MENU.watching.length : M.sides.find((s) => s.id === id).men - (id === "allies" ? 1 : 0) + (PICK.on === id ? 1 : 0));
  const mix = (id) => `<ul class="mix">${Object.entries(MENU.counts[id]).map(([c, count]) => `<li class="${count ? "" : "none"}">${icon(c, 18)}${count}</li>`).join("")}</ul>`;
  const lock = (text) => `${icon("lock", 13)}${text}`;

  const C = {
    sides: (big) =>
      ["allies", "axis", "watch"].map((id, i) => {
        const why = id === PICK.shut ? "Too many" : ""; // or "Full", "Locked"
        const does = why ? lock(why) : id === PICK.on ? "Your side" : id === "watch" ? "Only look" : M.sides.find((s) => s.id === id).does;
        const card = big && id !== "watch";
        const both = !PICK.on || PICK.on === id; // its classes are known
        return pick(
          card
            ? `${cap(i + 1)}<span class="${id}">${icon(signOf[id], 64)}</span><b>${sideName(id)}</b><small>${does}</small><p>${MENU.tasks[id].task[1]}</p>${both ? mix(id) : ""}<span class="count">${crowd(id)}<small>players</small></span>`
            : `<span class="lead ${id}">${icon(signOf[id], 24)}</span><span><b>${sideName(id)}</b><small>${does}</small></span><span class="count">${crowd(id)}</span>${big ? cap(i + 1) : ""}`,
          { set: `side:${id}`, go: big && id !== "watch" ? "class" : "", on: PICK.side === id, off: why, key: big ? i + 1 : "", cls: big ? (card ? "card" : "wide") : "" },
        );
      }).join(""),

    classes: (big) =>
      M.classes.map(({ id, name }, i) => {
        const { count, limit, full } = men(id);
        const on = PICK.cls === id;
        const mates = count === null ? "" : full ? lock(`${count} of ${limit}, full`) : count ? plural(count, "mate") : "nobody";
        return pick(
          `${cap(i + 1)}${disc(id, on)}<b>${name}</b><span class="men ${count === 0 ? "now" : ""}">${mates}</span>` +
            (big ? `<p>${MENU.classes[id].does}</p>${C.carries(id)}<span class="skill">${C.skill(MENU.classes[id].skill)}</span>` : ""),
          { set: `cls:${id}`, go: big ? "weapon" : "", on, off: full ? "As many as this server allows" : "", key: i + 1, cls: big ? "card" : "man" },
        );
      }).join(""),

    /** Only faces and numbers, while waiting. */
    faces: () =>
      M.classes.map(({ id, name }, i) => {
        const { count, full } = men(id);
        return pick(`<u>${i + 1}</u>${disc(id, PICK.cls === id)}<span class="men ${count ? "" : "now"}">${full ? "full" : count}</span>`, { set: `cls:${id}`, on: PICK.cls === id, off: full ? "As many as this server allows" : "", title: name, key: i + 1, cls: "man" });
      }).join(""),

    carries: (id) =>
      `<ul class="carries">${MENU.classes[id].carries.map(([s, word]) => {
        const more = id === "engineer" && levelOf("engineering") ? 4 : id === "medic" && levelOf("firstaid") ? 1 : 0;
        return `<li>${sign(s)}${typeof word === "number" ? plural(word + more, "grenade") : word}</li>`;
      }).join("")}</ul>`,
    skill: (id) => `${icon(id, 17)}<span>${M.names.skills[id]}</span>${level(levelOf(id))}`,
    /** What a class does and carries, and how far you are: its skill, the two all classes have, your XP. */
    about: (id) => {
      const { does, skill } = MENU.classes[id];
      return `<p>${does}.</p>${C.carries(id)}<ul class="own-skills">${[skill, "battlesense", "lightweapons"].map((s) => `<li>${C.skill(s)}</li>`).join("")}<li class="xp">${M.you.xp} XP</li></ul>`;
    },

    firsts: (big, digits = big) =>
      firsts().map((w, i, all) => {
        const full = armFull(w);
        return pick(
          `${digits ? cap(i + 1) : ""}${silhouette(w, big ? 52 : digits ? 19 : 24)}<b>${w.name[n()]}</b><small>${full ? lock(`${full}<span> in use</span>`) : comes(w)}</small>${big ? `<p>${w.note}</p>` : ""}`,
          { set: `first:${w.id}`, go: big && free().length < 2 ? "start" : "", on: first() === w, off: full && `${full} in use`, key: digits ? i + 1 : "", cls: `${big ? "card" : "kind"} ${all.length < 2 ? "only" : ""}` },
        );
      }).join(""),

    seconds: (big, digits = big, list = seconds()) =>
      list.map((w, i) => {
        const [skill, name, need] = w.need ?? [];
        return pick(
          `${digits && !lacks(w) && free().length > 1 ? cap(firsts().length + i + 1) : ""}${silhouette(w, big || !digits ? 20 : 19)}<b>${w.name[n()]}</b><small>${lacks(w) ? lock(`${name} ${levelOf(skill)} of ${need}`) : comes(w)}</small>`,
          { set: `second:${w.id}`, go: big ? "start" : "", on: second().id === w.id, off: lacks(w) ? `Needs ${name}, level ${need}. You have ${levelOf(skill)}` : "", key: digits ? firsts().length + i + 1 : "", cls: `kind ${free().length < 2 && !lacks(w) ? "only" : ""}` },
        );
      }).join(""),

    starts: (digits) =>
      starts().map((s, i) => {
        const small = s === ANY ? (start() === ANY ? `now: ${real().name}` : "The game picks") : lost(s) ? `now: ${real().name}` : s.men ? `${s.men} come${s.men > 1 ? "" : "s"} back here` : "Nobody comes back here";
        return pick(`${tile(s === ANY ? "reinforcements" : "spawn", 28)}<span class="two"><b>${s.name}${lost(s) ? ", lost" : ""}</b><small>${small}</small></span>${digits ? cap(i + 1) : ""}`, {
          set: `start:${s.id}`, on: start() === s, key: digits ? i + 1 : "", cls: `row ${lost(s) ? "is-lost" : ""}`,
        });
      }).join(""),

    /** The map to start from: the start points are the only things to press on it. Your side and the enemies it sees show once you are on it. */
    map: () => {
      const spot = (s) => pick(`${tile("spawn", 26)}<span>${s.name}</span><i>${lost(s) ? "lost" : s.men}</i>`, { set: `start:${s.id}`, on: start() === s, cls: `spot ${lost(s) ? "is-lost" : ""}` });
      const men = PICK.on && known() ? M.players.filter((p) => !p.you) : [];
      return (
        `<div class="chart">` +
        plan({
          marks: [
            ...men.filter((p) => p.team === PICK.on).map((p) => ({ at: p.at, cls: "ally", html: "<s></s>" })),
            ...men.filter((p) => p.team !== PICK.on && p.seen).map((p) => ({ at: p.at, cls: "foe", html: "<s></s>" })),
            ...M.objectives.filter((o) => o.id !== "flag").map((o) => ({ at: o.at, cls: o.id === "wall" ? "aim" : "later", html: `<span title="${o.name}">${icon(o.sign, o.id === "wall" ? 17 : 14)}</span>` })),
            ...(known() ? M.spawns.filter((s) => s.team === PICK.side).map((s) => ({ at: s.at, cls: s.at[0] > 200 ? "at is-east" : "at", html: spot(s) })) : []),
          ],
        }) +
        `</div>`
      );
    },

    /** The side's objectives with what is done, as the map tells them. One is open; the first is the map's own description. */
    tasks: () => {
      const all = MENU.tasks[PICK.side];
      const open = all[PICK.task] ? PICK.task : "task";
      const words = { done: `${icon("tick", 13)}done`, failed: `${icon("lost", 13)}failed`, now: "now" };
      const chips = Object.entries(all).map(([id, [state]]) => {
        const o = M.objectives.find((x) => x.id === id);
        return pick(`${tile(o?.sign ?? signOf[PICK.side], 21)}<span>${o?.name ?? (PICK.side === "watch" ? "The match" : "Your task")}</span>${state ? `<small>${words[state]}</small>` : ""}`, { set: `task:${id}`, on: open === id, cls: `task ${state === "now" ? "is-now" : ""}` });
      });
      return `<div class="tasks">${chips.length > 1 ? row("todo", "Objectives", chips.join("")) : ""}<p>${all[open][1]}</p></div>`;
    },
  };

  /* ---- The foot of both layouts: when, what in words, what came back, the button ---- */
  const nothingNew = () => PICK.on === PICK.side && Object.entries(PICK.had).every(([field, value]) => PICK[field] === value);
  const goText = () => {
    if (PICK.side === "watch") return PICK.on ? "Leave your side and watch" : "Watch";
    if (!PICK.on) return `Join the ${sideName(PICK.side)}`;
    if (PICK.on !== PICK.side) return `Change to the ${sideName(PICK.side)}`;
    return nothingNew() ? "Back to the match" : "Take this at the next start";
  };
  const next = () => {
    if (!known()) return "";
    return PICK.early ? `<div class="next"><span>The match starts in</span><b>${M.warmup} s</b></div>` : `<div class="next"><span>Next start in</span><b>${M.wave[PICK.side]} s</b></div>`;
  };
  const cost = () => {
    if (PICK.side === "watch") return "You follow the players, or fly on your own.";
    if (!known()) return `You die and wait for the next start of the ${sideName(PICK.side)}.`;
    return start() === ANY ? `from where the game picks, now ${real().name}` : lost(start()) ? `from the ${real().name}, until ${start().name} is won back` : `from ${start().name}`;
  };
  const words = () => `<p class="in-words">${PICK.side === "watch" ? "You watch the match" : `${clsName(PICK.cls)} with ${first().name[n()]} and ${second().name[n()]}`}<span>${cost()}</span></p>`;
  const answer = () => (PICK.said ? `<p class="answer" role="status">${icon("lock", 15)}<span>${PICK.said}</span></p>` : "");
  const buttons = () =>
    `${answer()}${PICK.on && !nothingNew() ? pick(`Close${cap("L")}`, { to: "wait", does: "undo", key: "L", cls: "close" }) : ""}` +
    `<button type="button" class="go" data-enter ${PICK.side === "watch" ? "" : 'data-do="join" data-to="wait"'}>${goText()}${cap("Enter")}</button>`;
  const clockOf = () => (PICK.early ? UI.before("Warm-up") : UI.clock({ left: M.left }, false));

  /* ---- One screen: what you are at the left, where you start and what is to do at the right ---- */
  const one = () => {
    const watch = PICK.side === "watch";
    const kinds = (name, list) => row(list.length > 3 ? "fifths" : "thirds", name, (name === "Weapon" ? C.firsts : C.seconds)());
    return (
      `<div class="menu join one ${watch ? "is-watching" : ""}"><div class="veil"></div><div class="brief"><h2>${M.map}</h2></div>${clockOf()}` +
      `<div class="you-are"><section>${title("Side")}${row("thirds", "Side", C.sides())}</section>` +
      (watch
        ? `<section>${title("Who plays what")}<div class="mixes">${["allies", "axis"].map((id) => `<div><b class="${id}">${sideName(id)}</b>${mix(id)}</div>`).join("")}</div></section>`
        : `<section>${title("Class")}${row("fifths", "Class", C.classes())}<div class="about">${C.about(PICK.cls)}</div></section>` +
          `<section>${title("Weapon")}${kinds("Weapon", firsts())}</section><section>${title("Second weapon")}${kinds("Second weapon", seconds())}</section>`) +
      `</div><div class="where ${PICK.list === "list" ? "is-list" : ""}"><section>${title(watch ? "The map" : "Where you start")}` +
      `<div class="on-map">${C.map()}${pick(PICK.list === "list" ? "The map" : "What to do", { set: `list:${PICK.list === "list" ? "map" : "list"}`, cls: "turn" })}</div>` +
      (known() ? row("thirds", "Where you start", C.starts()) : watch ? "" : `<p class="no-start">${tile("reinforcements", 28)}The game picks where you start this time.</p>`) +
      `${C.tasks()}</section></div><footer>${next()}${words()}${buttons()}</footer></div>`
    );
  };

  /* ---- By steps ---- */
  const STEPS = [["side", "Side"], ["class", "Class"], ["weapon", "Weapon"], ["start", "Start"]];
  const HEADS = { side: "Which side?", class: "What will you be?", weapon: "Which weapon?", start: "Where will you start?" };
  /** What helps with this question. */
  const HELP = {
    side: () => M.map,
    class: () => {
      const none = known() ? M.classes.filter((c) => !men(c.id).count).map((c) => c.name) : [];
      return none.length ? `Nobody plays ${none.join(" or ")}.` : "You change it at any new start.";
    },
    weapon: () => "You change it at any new start.",
    start: () => {
      const wall = M.objectives.find((o) => o.id === "wall");
      const near = known() && held().sort((a, b) => metres(a.at, wall.at) - metres(b.at, wall.at))[0];
      return near ? `${near.name} is nearest to the wall.` : "";
    },
  };
  const steps = (state) => {
    const is = { change: "side", two: "weapon" }[state] ?? state;
    const at = STEPS.findIndex(([k]) => k === is);
    const watch = PICK.side === "watch";
    const done = { side: sideName(PICK.side), class: clsName(PICK.cls), weapon: `${first().name[n()]}, ${second().name[n()]}`, start: known() ? start().name : "The game picks" };
    const signs = { side: icon(signOf[PICK.side], 22), class: icon(PICK.cls, 22), weapon: weapon(first().sign[n()], 17), start: icon("spawn", 22) };
    const body = {
      side: () => row("halves", "Side", C.sides(true)),
      class: () => row("cards", "Class", C.classes(true)),
      weapon: () => `${row("cards", "Weapon", C.firsts(true))}<section class="also">${title("Second weapon")}${row("cards low", "Second weapon", C.seconds(true))}${free().length > 1 ? pick("Next", { go: "start", cls: "on" }) : ""}</section>`,
      start: () => `<div class="place"><div class="where ${PICK.list === "list" ? "is-list" : ""}"><div class="on-map">${C.map()}${pick(PICK.list === "list" ? "The map" : "What to do", { set: `list:${PICK.list === "list" ? "map" : "list"}`, cls: "turn" })}</div></div><div class="rows">${known() ? row("rows", "Where you start", C.starts(true)) : `<p class="no-start">${tile("reinforcements", 28)}The game picks where you start this time.</p>`}${C.tasks()}</div></div>`,
    }[is]();
    return (
      `<div class="menu join steps is-${is}"><div class="veil"></div>${clockOf()}` +
      `<div class="ask-for"><h2>${HEADS[is]}</h2><p>${HELP[is]()}</p></div><div class="body">${body}</div>` +
      `<footer><div class="trail">${STEPS.slice(0, watch ? 1 : 4).map(([k, label], i) => `<button type="button" class="pick ${k === is ? "is-here" : ""} ${i > at ? "is-ahead" : ""}" data-go="${k}" ${i === at - 1 ? "data-back" : ""} aria-current="${k === is ? "step" : "false"}"><small>${label}</small><b>${signs[k]}<span>${done[k]}</span></b></button>`).join("")}</div>${next()}${buttons()}</footer></div>`
    );
  };

  /** What you play now, while you are on a side. */
  const had = () => ({ cls: PICK.cls, first: PICK.first, second: PICK.second, start: PICK.start });
  const onSide = () => {
    const on = PICK.on ?? (PICK.side === "watch" ? "allies" : PICK.side);
    return { on, side: on, had: had() };
  };
  const newcomer = () => ({ on: null, side: PICK.side === "watch" ? "allies" : PICK.side });
  const VETERAN = { cls: "soldier", first: "mg", second: "two", levels: { heavyweapons: 1, battlesense: 2, lightweapons: 4 } };
  const inSteps = (is) => is === "change" || is === "two" || STEPS.some(([k]) => k === is);

  MENUS.join = {
    label: "Join",
    note:
      "Two layouts of the same choices. One screen: everything in view, two clicks for one who knows the game; the text under the classes follows the mouse. By steps: one large choice at a time, what is chosen stays at the bottom, and each part of it takes you back. " +
      "L opens the same screen during the match: then a choice counts from the next start, and of the other side only the number of players is known. What is full, closed or needs a skill says so and can’t be picked. If a class fills up while it is chosen, you get the first free one and one line says so. " +
      "The objectives’ texts are the map’s own. What the server says when it refuses stands beside the button.",
    states: [
      ["one", "First join"], ["again", "On your side"], ["other", "The other side"], ["watching", "Watch"], ["shut", "Side closed, class full"], ["refused", "Refused"], ["lost", "Start lost"], ["early", "Before the match"], ["veteran", "With level 4"],
      ["side", "Side"], ["class", "Class"], ["weapon", "Weapon"], ["start", "Start"], ["change", "Side, during the match"], ["two", "Weapon, with level 4"],
    ],
    pickers: (is) => [
      { label: "Layout", list: [["one", "One screen"], ["side", "By steps"]], on: inSteps(is) ? "side" : "one" },
      { label: inSteps(is) ? "Step" : "State", list: MENUS.join.states.filter(([k]) => inSteps(k) === inSteps(is)), on: is },
    ],
    lent: {
      one: newcomer,
      again: onSide,
      other: () => ({ ...onSide(), side: "axis", on: "allies", start: "garrison", list: "map" }),
      watching: () => ({ on: null, side: "watch" }),
      shut: () => ({ on: null, side: "allies", shut: "axis", ...moved({ cls: "covertops" }) }),
      refused: () => ({ ...onSide(), side: "axis", on: "allies", cls: "covertops", first: "sten", said: "The server says: Covert Ops is not available. Choose another class." }),
      lost: () => ({ ...onSide(), side: "allies", on: "allies", start: "city", lost: true }),
      early: () => ({ ...newcomer(), early: true }),
      veteran: () => ({ ...newcomer(), ...VETERAN }),
      side: newcomer,
      class: newcomer,
      weapon: newcomer,
      start: newcomer,
      change: () => ({ ...onSide(), side: "axis", on: "allies" }),
      two: () => ({ ...newcomer(), ...VETERAN }),
    },
    stays: (from, is) => inSteps(from) && STEPS.some(([k]) => k === is),
    does: {
      join() {
        PICK.on = PICK.side;
        UI.keep("on", "side", "cls", "first", "second", "start");
      },
      undo: () => Object.assign(PICK, PICK.had, { side: PICK.on }),
    },
    changed,
    draw: (size, is) => (inSteps(is) ? steps(is) : one()),
  };

  // On one screen the text under the classes follows the mouse and the focus, and falls back to the class that is chosen.
  const stage = document.getElementById("stage");
  const tell = (e) => {
    const text = stage.querySelector(".you-are .about");
    if (!text) return;
    const id = e.target.closest?.(".you-are [data-set^='cls:']")?.dataset.set.slice(4) ?? PICK.cls;
    if (text.dataset.of !== id) text.innerHTML = C.about(id);
    text.dataset.of = id;
  };
  stage.addEventListener("pointerover", tell);
  stage.addEventListener("focusin", tell);

  /* ---- Waiting for the reinforcements: a friend's eyes, their numbers in the corners, your next start at the right ---- */
  const mate = M.players.find((p) => p.name === "Kowalski");
  const EYES = { ...STATE.play, hp: 96, stamina: 80, charge: 40, clip: 18, spare: 30, at: mate.at, heading: 66 };
  const OPEN = { class: "class", weapon: "weapon", two: "weapon", start: "start", lost: "start" };

  /** What the list says first: when you are back, or why not. */
  const when = (is) => {
    if (is === "none") return `<p class="back"><b>No lives left</b></p><p>You watch until the match ends.</p>`;
    if (is === "early") return `<p class="back"><span>The match starts in</span><b>${M.warmup} s</b></p>`;
    return `<p class="back"><span>Back in${is === "lives" ? `<small>${MENU.lives.You} ${MENU.lives.You === 1 ? "life" : "lives"} left</small>` : ""}</span><b>${M.wave[PICK.side]} s</b></p>`;
  };

  const wait = (size, is) => {
    const open = OPEN[is];
    const keyP = open === "class" || open === "weapon" ? "weapon" : "class"; // P opens the class, then the weapon, then shuts it
    const line = (name, lead, text, k) =>
      `<button type="button" class="pick ${open === name ? "is-open" : ""}" data-go="${open === name ? "small" : name}" ${k === "I" || keyP === name ? `data-key="${k}"` : ""} aria-expanded="${open === name}"><span class="lead">${lead}</span><b>${text}</b>${cap(k)}</button>${open === name ? inside[name]() : ""}`;
    const inside = {
      class: () => row("fifths", "Class", C.faces()),
      weapon: () => row("rows arms", "Weapon", C.firsts(false, true)) + (free().length > 1 ? row("rows arms", "Second weapon", C.seconds(false, true, free())) : ""),
      start: () => row("rows", "Where you start", C.starts(true)),
    };
    const [{ name }] = friends(size);
    return (
      `<div class="shade"></div>${cross()}<div class="p corner">${P.map(EYES)}</div>${box(P.times(EYES), "top")}` +
      `<div class="p left">${P.talk(EYES)}${P.fireteam(size)}<div class="you" data-c>${P.numbers(EYES, { ...mate, xp: mate.now.xp, healthMax: 125 }, [["firstaid", 2], ["battlesense", 1], ["lightweapons", 1]])}</div></div>` +
      `${box(P.arms(EYES, "thompson", 2, ["medkit", "medkit"]), "gun")}${feed()}` +
      `<div class="p watched"><p data-c>${icon("medic", 17)}<b class="allies">${name}</b><span>${icon("mouse", 16)}Next friend</span></p></div>` +
      `<div class="aside wait" data-c>${when(is)}` +
      (is === "none"
        ? ""
        : line("class", icon(PICK.cls, 22), clsName(PICK.cls), "P") +
          line("weapon", weapon(first().sign[n()], 15), `${first().name[n()]}, ${second().name[n()]}`, "P") +
          line("start", icon("spawn", 22), start() === ANY || !lost(start()) ? start().name : real().name, "I") +
          `<button type="button" class="pick all" data-to="join.again" data-key="L"><span class="lead">${icon(signOf[PICK.side], 20)}</span><b>Side and all choices</b>${cap("L")}</button>`) +
      `</div>`
    );
  };

  const waiting = (more) => () => ({ ...onSide(), ...more });
  MENUS.wait = {
    label: "Waiting",
    note:
      "You wait for the reinforcements and see a friend’s game: their numbers stay in the corners. Your next start is the small list at the right: how long, as what, with what, from where. P opens the class and then the weapon, I the start, digits pick, and what you pick counts at once. L opens the whole screen. " +
      "A click on the list picks; a click anywhere else goes to the next friend. A second weapon shows only where there is a choice. Where the server counts lives, yours stand beside the seconds; with none left you only watch.",
    mates: true,
    states: [["small", "All chosen"], ["class", "Class open"], ["weapon", "Weapon open"], ["two", "Two weapons to pick"], ["start", "Start open"], ["lost", "Start lost"], ["lives", "Lives counted"], ["none", "No lives left"], ["early", "Before the match"]],
    lent: {
      small: waiting(), class: waiting(), weapon: waiting(), start: waiting(), lives: waiting(), none: waiting(),
      two: waiting(VETERAN),
      lost: waiting({ side: "allies", on: "allies", start: "city", lost: true }),
      early: waiting({ early: true }),
    },
    changed,
    draw: wait,
  };
}
