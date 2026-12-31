// The scores while Tab is held, and the end of the match. Of an enemy one sees no class, no rank and no state, as in the original, only that
// he carries something. At the end everything is told: a line of a table shows that man's own numbers.
"use strict";

{
  const M = MATCH;
  const { cap, sign, title, level, named, before, clock: time } = UI;
  const sideOf = (id) => M.sides.find((s) => s.id === id);
  const sum = (list, of) => list.reduce((n, p) => n + of(p), 0);
  const cell = (html, cls = "") => `<td class="${cls}">${html}</td>`;
  const head = (words) => `<thead><tr>${words.map(([w, cls = ""]) => `<th class="${cls}">${w}</th>`).join("")}</tr></thead>`;
  /** A name in the room it has: a long one gets smaller letters first. */
  const nameIn = (p, size, width, px) => {
    const name = named(p.name, size);
    return `<span style="font-size:${HUD.fitLine(name, width, px)}px">${name}</span>`;
  };
  /** The side's XP, over the column of the players'. after: how many columns stand right of it. */
  const total = (list, after) => `<strong class="sum" style="--after:${after}">${num(sum(list, (p) => p.xp))}<small>XP</small></strong>`;
  const fact = (word, value) => `<div><dt>${word}</dt><dd>${value}</dd></div>`;

  /* ---- While Tab is held ---- */
  const scores = (team, size, is) => {
    const men = is === "full" ? 16 : 8;
    const early = is === "early";
    const lives = is === "lives";
    const list = roster(team, men).map((p) => (early ? { ...p, xp: 0, rank: 0 } : p));
    const own = team === M.you.team;
    const bot = (p) => MENU.bots.includes(p.name);
    const people = list.filter((p) => !bot(p));
    const word = (p) => {
      if (early) return MENU.ready.includes(p.name) ? "ready" : "";
      if (is === "papers" && MENU.carriers[p.name]) return "carries";
      return own ? MENU.states[p.name] : "";
    };
    const row = (p) => {
      const state = word(p);
      const left = lives ? (MENU.lives[p.name] ?? 1) : null; // -2: out for good
      const medals = early ? [] : (MENU.medals[p.name] ?? []);
      const said = state ? MENU.stateWords[state] : "";
      const room = (own ? 344 : 394) - (lives ? 54 : 0) - (said ? 110 : 0) - medals.length * 17;
      return (
        `<tr class="${p.you ? "is-you" : ""} ${state === "waits" || left === -2 ? "is-away" : ""}">${own ? cell(icon(p.cls, 17), "sign") + cell(rank(p.rank, 14), "sign rank") : ""}` +
        `${cell(`<div>${nameIn(p, size, room, men === 16 ? 15 : 17)}${said ? `<small class="is-${state}">${state === "ready" ? icon("tick", 13) : ""}${said}</small>` : ""}${medals.length ? `<i class="medals">${medals.map((m) => icon(m, 14)).join("")}</i>` : ""}</div>`, "nick")}` +
        `${cell(p.xp, "n main")}${cell(bot(p) ? "bot" : p.ping, "n")}${lives ? cell(left === -2 ? "out" : left, "n") : ""}</tr>`
      );
    };
    return (
      `<section class="side-table"><h2 class="${team}">${side(team, 20)}<b>${sideOf(team).name}</b><span>${list.length} players</span><span>${Math.round(sum(people, (p) => p.ping) / people.length)} ms</span>${early ? "" : total(list, lives ? 2 : 1)}</h2>` +
      `<table>${head([...(own ? [["", "sign"], ["", "sign rank"]] : []), ["Name", "nick"], ["XP", "n"], ["Ping", "n"], ...(lives ? [["Lives", "n"]] : [])])}<tbody>${list.map(row).join("")}</tbody></table></section>`
    );
  };

  /** Your own numbers so far. */
  const soFar = () => {
    const S = MENU.mineNow;
    return (
      `<section class="so-far"><h3>${icon(M.you.cls, 17)}You</h3><dl>${fact("Kills", S.kills)}${fact("Deaths", S.deaths)}${fact("Accuracy", `${S.accuracy} %`)}${fact("Damage", S.damage)}${fact("Taken", S.taken)}</dl>` +
      `<ul>${S.weapons.map(([w, name, hits, kills]) => `<li>${weapon(w, 17)}<span>${name}<small>${hits} hits, ${kills} ${kills === 1 ? "kill" : "kills"}</small></span></li>`).join("")}</ul></section>`
    );
  };

  const tab = (size, is) => {
    const [left, right] = M.you.team === "axis" ? ["axis", "allies"] : ["allies", "axis"];
    const early = is === "early";
    return (
      `<div class="veil light"></div><div class="menu scores ${is === "full" ? "is-full" : ""}">${early ? before("Waits for 2 more players") : time({ left: M.left, wave: [M.wave.allies] }, true, "of 30:00")}` +
      `<div class="sheet">${scores(left, size, is)}${scores(right, size, is)}${early || is === "full" || size.phone ? "" : soFar()}` +
      `<footer><p>${icon("binoculars", 16)}${MENU.watching.map(([name, ping]) => `<span>${name} <i>${ping ?? "joins"}</i></span>`).join("")}</p>` +
      `${early ? `<p><span>${cap("F3")}Ready</span><span>${cap("F4")}Not ready</span></p>` : ""}</footer></div></div>`
    );
  };

  MENUS.scores = {
    label: "Scores",
    note:
      "While Tab is held. Your side is always at the left. Class, rank and what a man is doing (wounded, waits, in disguise, just started and can’t be hurt) are shown of your own side only; who has the papers is shown of both, as in the original. The small signs before the XP are medals. " +
      "The line “You” has your numbers so far, which the original shows under Alt. They come from the command sgstats; with 32 players and on the phone they wait for the end. “Lives counted” is for servers that limit them. More than 16 on a side: the list scrolls with the wheel.",
    mates: "names",
    states: [["now", "16 players"], ["full", "32 players"], ["lives", "Lives counted"], ["papers", "With papers to carry"], ["early", "Before the match"]],
    draw: tab,
  };

  /* ---- The end of the match ---- */
  const E = M.end;
  const S = MENU.mine;
  const table = (team, size, men) => {
    const list = roster(team, men, "end");
    return (
      `<section class="side-table"><h2 class="${team}">${side(team, 20)}<b>${sideOf(team).name}</b>${total(list, 3)}</h2>` +
      `<table>${head([["", "sign"], ["Name", "nick"], ["XP", "n"], ["Kills", "n"], ["Helped", "n"], ["Deaths", "n"]])}<tbody>${list
        .map((p) => `<tr class="${p.you ? "is-you" : ""}" tabindex="0">${cell(icon(p.cls, 17), "sign")}${cell(`<div>${nameIn(p, size, size.key === "1440" ? 196 : 280, men === 16 ? 15 : 17)}</div>`, "nick")}${cell(p.xp, "n main")}${cell(p.kills, "n")}${cell(MENU.assists[p.name] ?? 1, "n")}${cell(p.deaths, "n")}</tr>`)
        .join("")}</tbody></table></section>`
    );
  };

  const facts = () => `<dl>${fact("Kills", E.you.kills)}${fact("Deaths", E.you.deaths)}${fact("Helped", S.assists)}${fact("Accuracy", `${S.accuracy} %`)}${fact("Damage", num(S.damage))}${fact("Taken", num(S.taken))}</dl>`;
  const own = () => {
    const skills = S.skills.map(([s, name, was, now, xp]) => `<li class="${now > was ? "is-won" : ""} ${xp ? "" : "none"}">${sign(s, 16)}<span>${name}${now > was ? `<small>level ${now}: ${S.won}</small>` : ""}</span>${level(now, was)}<i>${xp}</i></li>`).join("");
    const arms = S.weapons.map(([w, name, shots, hits, kills]) => `<tr>${cell(sign(w, 17), "sign")}${cell(name, "nick")}${cell(shots, "n")}${cell(hits, "n")}${cell(`${Math.round((hits / shots) * 100)} %`, "n wide")}${cell(kills, "n main")}</tr>`).join("");
    const times = ["never", "once", "twice"];
    return (
      `<section class="own"><h2>${icon(M.you.cls, 20)}<b>${M.you.name}</b><span>${rank(2, 15)}${M.names.ranks[2]}</span><strong class="sum">${E.you.xp}<small>XP</small></strong></h2>${facts()}` +
      `<p class="also-you">In ${S.minutes} min: ${S.gibs} body blown up, killed yourself ${times[S.own] ?? `${S.own} times`}, ${S.teamKills || "no"} team kills</p>` +
      `<ul class="skills-list"><li class="names"><span>Skill</span><i>XP</i></li>${skills}</ul>` +
      `<table>${head([["", "sign"], ["Weapon", "nick"], ["Shots", "n"], ["Hits", "n"], ["Accuracy", "n wide"], ["Kills", "n"]])}<tbody>${arms}</tbody></table>` +
      `<p class="hits">${S.body.map(([part, share]) => `<span style="flex:${share}"><i>${share} %</i>${part}</span>`).join("")}</p></section>`
    );
  };

  const best = (size) =>
    `<section class="best">${title("The best")}<ul>${MENU.awards
      .map(([s, field, who, value, team]) => {
        const name = named(who, size);
        return `<li class="${who === "You" ? "is-you" : ""}">${sign(s, 18)}<div><small>${field}</small><p><b class="${team}" style="font-size:${HUD.fitLine(name, (size.key === "1440" ? 146 : 220) - value.length * 8, 15)}px">${name || "nobody"}</b>${value ? `<i>${value}</i>` : ""}</p></div></li>`;
      })
      .join("")}</ul></section>`;

  /** What people say now, and the keys to answer. lines: how many there is room for. */
  const chat = (size, lines) =>
    `<section class="said-now"><ul>${MENU.chat.slice(-lines).map(([who, team, text, ours]) => `<li><b class="${team}">${named(who, size)}</b>${ours ? "<small>to your side</small>" : ""}<span>${text}</span></li>`).join("")}</ul>` +
    `<p>${cap("T")}<span>To all</span>${cap("Y")}<span>Your side</span>${cap("V")}<span>Voice</span></p></section>`;

  const TABS = [["all", "Players"], ["own", "You"], ["best", "The best"]];
  const end = (size, is) => {
    const small = size.key !== "1440";
    const men = is === "full" || (small && size.men === 16) ? 16 : 8;
    const part = small && TABS.some(([k]) => k === is) ? is : "all";
    const show = (name) => !small || part === name;
    const draw = is === "draw";
    const lines = !small ? (men === 16 ? 1 : 4) : size.key === "1024" ? (part === "all" && men === 16 ? 2 : 3) : part === "own" ? 1 : part === "all" && men === 16 ? 0 : 2;
    const said = lines ? chat(size, lines) : "";
    const signs = draw ? `<span class="allies">${side("allies", 44)}</span><span class="axis">${side("axis", 44)}</span>` : `<span class="${E.winner}">${side(E.winner, 60)}</span>`;
    return (
      `<div class="veil"></div><div class="menu end ${small ? "is-small" : ""} ${men === 16 ? "is-full" : ""}"><div class="won">${signs}<div><h2>${draw ? "Nobody wins" : E.title}</h2><p>${draw ? `After ${clock(1800)}.` : E.said}</p></div></div>` +
      `<div class="after"><p><small>${E.next} in</small><b>${clock(E.nextIn)}</b></p><button type="button" class="go">Ready${cap("F3")}</button><p class="soft"><b>${E.ready[0]}</b> of ${E.ready[1]} ready</p></div>` +
      (small ? `<nav class="tabs">${TABS.map(([k, word]) => `<button type="button" class="pick" data-go="${k}" aria-pressed="${part === k}">${word}</button>`).join("")}</nav>` : "") +
      `${show("all") ? `<div class="tables">${table("allies", size, men)}${table("axis", size, men)}${size.key === "1024" && men === 8 ? `<section class="own-line"><h3>${icon(M.you.cls, 17)}You</h3>${facts()}</section>` : ""}${small ? "" : said}</div>` : ""}` +
      `${show("own") ? own() : ""}${show("best") ? best(size) : ""}${small ? said : ""}</div>`
    );
  };

  MENUS.end = {
    label: "The end",
    note:
      "Who won first, with the game’s last announcement as it came; without one it says after how long. Then the numbers of both sides, your own at the right with the skill won in this match in amber, and the best in each field below. Your own numbers come from the command sgstats, which has damage, each weapon and the XP of each skill. " +
      "A click on a line shows that player’s numbers in place of yours. The chat goes on under the tables: T to all, Y to your side, V the voice menu. The next map starts when everybody is ready, or when the time is up. On small screens three buttons change between the parts, and the chat stays below each.",
    mates: "names",
    states: [["all", "16 players"], ["full", "32 players"], ["draw", "Nobody wins"], ["own", "You"], ["best", "The best"]],
    draw: end,
  };
}
