// What one says and answers without leaving the fight: the voice menu, the fireteam's calls and its own menu, all one small list beside the
// crosshair; and the questions of others (a vote, an invitation) in the lines that run in from the left edge, above the calls.
"use strict";

{
  const M = MATCH;
  const { friends } = HUD;
  const { cap, named } = UI;
  const digit = (i) => (i === 9 ? 0 : i + 1);

  /** The list. rows: { text, letter, sign, more, go, to, set, key }. A digit presses a row; the letter is the original's key for it. */
  const list = (top, from, rows, back = "") =>
    `<div class="aside calls" data-c><h3>${cap(top)}<b>${from[0]}</b><span>${from[1] ?? ""}</span></h3><ol>${rows
      .map((r, i) => {
        const n = r.key ?? digit(i);
        return `<li><button type="button" class="pick" data-key="${n}" ${r.set ? `data-set="${r.set}"` : ""} ${r.go ? `data-go="${r.go}"` : ""} ${r.to ? `data-to="${r.to}"` : ""}>${cap(n)}${r.sign ? icon(r.sign, 17) : ""}<span ${r.px ? `style="font-size:${r.px}px"` : ""}>${r.text}</span>${r.more ? `<small>${r.more}</small>` : ""}<u>${r.letter ?? ""}</u></button></li>`;
      })
      .join("")}</ol>${back ? `<p><button type="button" class="pick" data-go="${back}" data-back>${cap("⌫")}<span>Back</span></button></p>` : ""}</div>`;

  /* ---- Voice: V, a group, a call ---- */
  const groupOf = (k) => M.voice.find((g) => g.key === k);
  const say = ([letter, text]) => ({ text, letter });
  const VOICE = {
    groups: () => list("V", ["Say"], M.voice.map((g) => ({ text: g.name, letter: g.key, more: g.key === "G" ? "both sides" : "", set: `group:${g.key}`, go: g.key === "G" ? "all" : "calls" }))),
    calls: () => list("V", [groupOf(PICK.group).name, "your side"], groupOf(PICK.group).calls.map(say), "groups"),
    all: () => list("V", ["To all", "both sides"], [...groupOf("G").calls.map(say), { text: "More", letter: "G", go: "more" }], "groups"),
    more: () => list("V", ["To all, more", "both sides"], groupOf("G").more.map(say), "all"),
  };

  MENUS.voice = {
    label: "Voice",
    note:
      "V, then a digit for the group, then a digit for the call: two presses after V. The original’s letters stand at the right and work too. All of its calls are here; “To all” has 13, so the last six are behind More, as there. " +
      "The list is beside the crosshair, one plays on while it is open. While it is open the digits don’t change the weapon.",
    mates: true,
    states: [["groups", "Groups"], ["calls", "A group open"], ["all", "To all"], ["more", "To all, more"]],
    draw: (size, is) => hud("play", size) + VOICE[is](),
  };

  /* ---- The fireteam: Z. It is asked for in the page's words, the letters are the original's ---- */
  const inTeam = (p) => MENU.fireteams.some((f) => f.men.includes(p.name));
  /** Who can be taken: of your side and in no fireteam, eight on a page. */
  const free = (men) => roster(M.you.team, men).filter((p) => !p.you && !inTeam(p));
  const nameIn = (text, width) => ({ text, px: HUD.fitLine(text, width, 17) });
  const small = (name) => `<i style="font-size:${HUD.fitLine(name, 76, 15)}px">${name}</i>`;
  const names = (head, size, back) => {
    const all = free(size.many ? 16 : 8);
    const rows = all.slice(0, 8).map((p) => ({ ...nameIn(named(p.name, size), 150), sign: p.cls, more: MENU.bots.includes(p.name) ? "bot" : "", to: back === "leader" ? "ask.asked" : "" }));
    const more = all.length > 8 ? [{ text: "More", key: 9 }] : [];
    return list("Z", [head, `${all.length} without a team`], [...rows, ...more, { text: "Back", key: 0, go: back }]);
  };
  const TEAM = {
    calls: (size) => {
      const mates = friends(size);
      const rows = MENU.teamCalls.map((c) => ({ text: c.name, sign: c.sign, letter: c.key, more: mates[c.who] ? small(mates[c.who].name) : "", go: c.calls ? "medic" : "" }));
      return list("Z", ["Able", "your fireteam"], [...rows, { text: "The fireteam", sign: "team", more: "propose, leave", go: "member" }]);
    },
    medic: (size) => list("Z", ["Medic", friends(size)[0].name], MENU.teamCalls.find((c) => c.calls).calls.map(say), "calls"),
    member: (size) => list("Z", ["Able", `${friends(size)[0].name} leads`], [{ text: "Propose a player", letter: "P", go: "propose" }, { text: "Leave", letter: "L" }], "calls"),
    leader: () =>
      list("Z", ["Able", "you lead"], [
        { text: "Invite a player", letter: "I", go: "invite" }, { text: "Remove a player", letter: "K" }, { text: "Warn a player", letter: "W" }, { text: "Make leader", letter: "A" },
        { text: "Make private", letter: "P", more: "now open" }, { text: "Disband", letter: "D" }, { text: "Leave", letter: "L" },
      ], "calls"),
    propose: (size) => names("Propose", size, "member"),
    invite: (size) => names("Invite", size, "leader"),
    many: (size) => names("Invite", { ...size, many: true }, "leader"),
    none: (size) =>
      list("Z", ["Fireteam"], [
        { text: "Make one", letter: "C" },
        ...MENU.fireteams.map((f) => ({ text: `Ask to join ${f.name}`, letter: f.name === "Able" ? "A" : "&nbsp;", more: `${f.open ? "" : icon("lock", 13)}${f.men.length} of 6`, to: "ask.asked" })),
      ]),
  };

  MENUS.team = {
    label: "Fireteam",
    note:
      "Z for all that belongs to the fireteam: the calls first, to everyone or to one class of it, and in the last row the fireteam itself. The original has that menu on the number pad’s Enter, which many keyboards lack. " +
      "Without a fireteam Z offers to make one or to ask to join one. A lock marks a private one: one may ask there too, its leader answers. A fireteam holds six. Lists of players leave out everybody who is in one, and show eight at a time.",
    mates: true,
    states: [["calls", "Calls"], ["medic", "To the medic"], ["member", "As a member"], ["propose", "Propose"], ["leader", "As the leader"], ["invite", "Invite"], ["many", "Invite, 32 players"], ["none", "Without one"]],
    draw: (size, is) => hud("play", is === "none" ? { ...size, mates: 0 } : size) + TEAM[is](size),
  };

  /* ---- Questions: F1 and F2, for a moment. News has no keys and goes by itself ---- */
  const question = (text, left, yes = "Yes", no = "No") =>
    `<div class="ask" data-c><p>${text}</p><p>${cap("F1")}<span>${yes}</span>${cap("F2")}<span>${no}</span><i>${left} s</i></p></div>`;
  const news = (text, sign) => `<div class="ask is-news" data-c><p>${icon(sign, 17)}<span>${text}</span></p></div>`;
  const votes = (yes, no) => `Yes <b>${yes}</b>|No <b>${no}</b>`.split("|");
  const ASK = {
    vote: (who) => question(`${who("Hale")} calls a vote: <b>next map</b>`, 21, ...votes(3, 1)),
    voted: (who) => `<div class="ask" data-c><p>${who("Hale")} calls a vote: <b>next map</b></p><p><span class="now">${votes(4, 1)[0]}</span><span>${votes(4, 1)[1]}</span><i>18 s</i></p></div>`,
    free: () => question("Join a free fireteam?", 19),
    make: () => question("No fireteam is free. Make one?", 19),
    invite: (who) => question(`${who("Kowalski")} invites you to <b>Able</b>`, 14, "Join"),
    apply: (who) => question(`${who("Miller")} wants to join your fireteam`, 17, "Take him"),
    propose: (who) => question(`${who("Reyes")} proposes ${who("Miller")}`, 17, "Take him"),
    close: () => question("Make your fireteam private?", 19),
    asked: (who) => news(`${who("Kowalski")} was asked`, "clock"),
    took: (who) => news(`${who("Kowalski")} took you into <b>Able</b>`, "tick"),
    refused: (who) => news(`${who("Kowalski")} said no`, "lost"),
  };
  const ALONE = ["free", "make", "invite", "asked", "refused"]; // without a fireteam

  /** Wounded where lives are counted, with no medic near. left: how many. */
  const gaveUp = (left) =>
    `<div class="p down"><p class="by" data-c><b class="axis">${M.wounded.by}</b>${weapon(M.wounded.with, 17)}<span>shot you</span></p>` +
    `<p class="help none" data-c>${icon("medic", 23)}<span>No medic is near</span>${key("V")}<span>Call</span></p>` +
    `<p class="give" data-c>${left ? `<span>Hold</span>${key("Space")}<span>Give up, back in</span><b>${clock(M.wounded.wave)}</b><span class="lives">${left} lives left</span>` : "<span>Your last life. Only a medic brings you back.</span>"}</p></div>`;
  const FAR = [172, 96]; // behind the wall, away from every medic

  MENUS.ask = {
    label: "Questions",
    note:
      "A question comes as a line from the left edge, above what the friends say, and goes when its time is up. F1 and F2 answer. What came of it stands in the same place for 10 seconds, without keys. After joining, the server asks first whether to join a free fireteam, and only without one whether to make one. " +
      "The wounded view is the HUD’s own (Playing, Wounded). The two here are for servers that count lives: there giving up takes a held key, so that nobody loses a life by a jump.",
    mates: true,
    states: [
      ["vote", "Vote"], ["voted", "Voted"], ["free", "A free fireteam"], ["make", "Make one"], ["invite", "Invited"], ["apply", "Asks to join"], ["propose", "Proposed"], ["close", "Make private"], ["asked", "Asked"], ["took", "Taken"], ["refused", "Refused"],
      ["lives", "Wounded, lives counted"], ["last", "Wounded, last life"],
    ],
    draw: (size, is) => {
      if (!ASK[is]) return hud("wounded", size, { down: gaveUp(is === "lives" ? MENU.lives.You : 0), at: FAR });
      const who = (name) => `<b class="allies">${named(name, size)}</b>`;
      return hud("play", ALONE.includes(is) ? { ...size, mates: 0 } : size, { ask: ASK[is](who) });
    },
  };
}
