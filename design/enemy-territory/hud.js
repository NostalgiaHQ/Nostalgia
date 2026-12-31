// The fighting HUD as the owner chose it on 31 December 2026: Corners, in brass. The map alone at the top left; the match time and the next
// reinforcements of your own side at the top middle (the enemy's the game tells only to one who watches); you at the lower left with the
// fireteam above you (a face for each class in a round health bar, name, health and weapon); the weapon at the lower right. It shows all the
// original shows to a living player, all the time. No hit marks and no dynamite count: the owner wants neither.
// hud(moment, size, more) -> html. The menus that lie on the fighting HUD (menus.js) take its pieces from HUD, and put their own into it
// with `more`: ask, a prompt above the calls; down, another choice for the wounded; at, another place.
"use strict";

{
  const M = MATCH;
  const you = M.you;
  const goal = M.objectives[1];
  const STATE = {
    play: { hp: 84, stamina: 62, charge: 45, clip: 22, spare: 60, away: 18, left: 1303, wave: [12, 19], at: you.at, heading: you.heading, fight: true },
    walk: { hp: 110, stamina: 100, charge: 100, clip: 30, spare: 60, away: 63, left: 1391, wave: [21, 28], at: [63, 76], heading: 82, looks: true },
    act: { hp: 84, stamina: 100, charge: 100, clip: 30, spare: 38, away: 0, left: 1284, wave: [23, 30], at: [122, 80], heading: 90, wall: true },
    // The wall is far: the page turns you around and walks you to it (radar.js).
    far: { hp: 110, stamina: 100, charge: 100, clip: 30, spare: 60, away: 90, left: 1391, wave: [21, 28], at: [36, 89], heading: 200, far: true },
    wounded: { hp: 0, stamina: 0, charge: 45, clip: 22, spare: 60, away: 18, left: 1303, wave: [12, 19], at: you.at, heading: you.heading, down: true },
  };
  // Where the wall stands in each picture, from the middle of 1440 x 900.
  const WALL = { sand: [168, -196], snow: [-20, -190], dark: [60, -150] };
  // A fireteam holds six, you among them.
  const MATES = [
    { name: "Kowalski", cls: "medic", health: 96, gun: "thompson" },
    { name: "Reyes", cls: "covertops", health: 41, gun: "sten" },
    { name: "Dunn", cls: "soldier", health: 0, gun: "thompson", wounded: true },
    { name: "Lindqvist", cls: "fieldops", health: 78, gun: "thompson" },
    { name: "Novak", cls: "engineer", health: 110, gun: "garand" },
  ];
  // Names as players choose them. The game allows 35 letters.
  const LONG = ["Maximilian", "SergeantBaker", "Night_Witch_41", "xX_PanzerFaust_Xx", "TheVeryLongNickname2003"];
  const friends = ({ mates, long }) => MATES.slice(0, mates).map((m, n) => (long ? { ...m, name: LONG[n] } : m));

  // A friend's name has the width of its face's column. A long one gets smaller letters until it fits. Below 11.5 px it goes
  // on two lines where its words meet; a single word shrinks to 10 px first and is then broken in the middle. Only what does not fit on
  // two lines of 10 px is cut with dots.
  const NAME = { width: 67, size: 15, least: 10, two: 11.5 };
  const ruler = document.createElement("canvas").getContext("2d");
  const wide = (text) => {
    ruler.font = `600 100px "Gill Sans", "Gill Sans MT", Cabin, sans-serif`;
    return ruler.measureText(text).width / 100; // at 1 px
  };
  const fitName = (name) => {
    const down = (px) => Math.floor(px * 4) / 4;
    const one = Math.min(NAME.size, down(NAME.width / wide(name)));
    const whole = { size: one, lines: [name] };
    if (one >= NAME.two) return whole;
    const cuts = Array.from({ length: name.length - 1 }, (_, n) => n + 1).map((n) => ({
      lines: [name.slice(0, n), name.slice(n)],
      natural: /[ _.-]$/.test(name.slice(0, n)) || /[a-z]$/.test(name.slice(0, n)) && /^[A-Z0-9]/.test(name.slice(n)),
    }));
    const size = (c) => down(NAME.width / Math.max(...c.lines.map(wide)));
    const best = (list) => list.sort((a, b) => size(b) - size(a))[0];
    const natural = best(cuts.filter((c) => c.natural));
    const split = natural && size(natural) >= NAME.least;
    if (!split && one >= NAME.least) return whole;
    const cut = split ? natural : best(cuts);
    return { size: Math.max(NAME.least, Math.min(NAME.two, size(cut))), lines: cut.lines };
  };
  /** The size of a name on one line of a list: smaller letters first, dots only below `least`. */
  const fitLine = (name, width, size, least = 11.5) => Math.max(least, Math.min(size, Math.floor((width / wide(name)) * 4) / 4));
  const nameOf = (name) => {
    const { size, lines } = fitName(name);
    return `<b class="name" style="font-size:${size}px">${lines.map((l) => `<span>${l}</span>`).join("")}</b>`;
  };
  const PIN = 0.79; // how far out a far objective's sign waits, of the map's radius
  const SKILLS = [["engineering", 1], ["battlesense", 1], ["lightweapons", 2]]; // the class's own first, as in the original

  const box = (html, cls) => `<div class="p ${cls}" data-c>${html}</div>`;
  const bar = (part, cls = "") => `<i class="bar ${cls}" style="--v:${Math.round(part * 100)}%"><b></b></i>`;
  const low = (s) => (s.hp < 40 ? "is-low" : "");
  const gun = (px, name = you.weapon) => weapon(name, px);

  /* ---- The pieces every look has. A look decides where they stand ---- */
  const P = {
    // The charge fills up to what the dynamite needs: full means ready, and then the sign has its spark and the colour.
    charge(s, px, cls = "", [ready, waits] = ["dynamite", "dynamiteOff"]) {
      const part = Math.min(1, s.charge / you.chargeNeed);
      return `<span class="charge ${part === 1 ? "is-ready" : ""}">${icon(part === 1 ? ready : waits, px)}${bar(part, cls)}</span>`;
    },
    skills: (px = 16, list = SKILLS) => `<span class="skills">${list.map(([sign, level]) => `<span>${icon(sign, px)}<i>${[1, 2, 3, 4].map((n) => `<u class="${n <= level ? "on" : ""}"></u>`).join("")}</i></span>`).join("")}</span>`,
    who: (px = 20, man = you) => `<span class="who">${icon(man.cls, px)}${rank(man.rank, px - 5)}<b>${man.xp} XP</b></span>`,
    ammo: (s) => `<span class="ammo"><strong>${s.clip}</strong><em>${s.spare}</em></span>`,
    grenades: (count) => `<span class="nades">${weapon("grenade", 20)}${count}</span>`,
    times: (s, team = you.team) => `<span class="times"><span class="${team}">${side(team, 13)}${s.wave[team === "axis" ? 1 : 0]}</span><b>${clock(s.left)}</b></span>`,
    talk: (s) => (s.fight ? `<div class="talk"><p data-c>${icon("voice", 16)}<b class="allies">${M.call.by}</b> ${M.call.text}</p></div>` : ""),
    // The ring is the health, the face and the small sign tell the class. A wounded friend's ring is empty and carries the cross.
    fireteam: (size) =>
      `<div class="team">${friends(size).map((m) =>
        `<div class="mate ${m.wounded ? "is-down" : m.health < 50 ? "is-low" : ""}" data-c><span class="disc">${face(m.cls, 46)}` +
        `<svg class="ring" viewBox="0 0 60 60" width="60" height="60"><circle class="edge" cx="30" cy="30" r="26"/><circle class="track" cx="30" cy="30" r="26"/><circle class="on" cx="30" cy="30" r="26" pathLength="100" stroke-dasharray="${Math.round((m.health / 110) * 100)} 100"/></svg>` +
        `${m.wounded ? `<i class="help">${icon("medic", 26)}</i>` : ""}<i class="job">${icon(m.cls, 13)}</i></span>${nameOf(m.name)}` +
        `<span class="more"><em>${m.wounded ? "down" : m.health}</em>${gun(10, m.gun)}</span></div>`).join("")}</div>`,
    // The round map, you in the middle, your heading up. What lies beyond it is told at its edge, at any distance: an objective's sign waits
    // inside the ring and its point goes through the ring towards the place; a friend of the fireteam out there is a blue dot on the ring.
    map(s, { zoom = 2.9, px = 13, metres = false, more = [] } = {}) {
      const radius = 120 / zoom; // metres
      const look = (at) => {
        const [x, y] = [at[0] - s.at[0], at[1] - s.at[1]];
        const away = Math.hypot(x, y);
        const turn = (((Math.atan2(x, -y) * 180) / Math.PI - s.heading + 540) % 360) - 180; // from straight ahead, right is plus
        return { away, turn, out: away > radius, pinned: away > PIN * radius };
      };
      const at = (o, l) => (l.pinned ? [s.at[0] + ((o.at[0] - s.at[0]) * PIN * radius) / l.away, s.at[1] + ((o.at[1] - s.at[1]) * PIN * radius) / l.away] : o.at);

      // The job first, then the others by distance. Two signs that would lie on each other are in one direction: the first tells it for both.
      const goals = M.objectives
        .filter((o) => (o === goal ? !s.wall : ["north", "south", "post"].includes(o.id)))
        .map((o) => ({ o, l: look(o.at), main: o === goal }))
        .sort((a, b) => b.main - a.main || a.l.away - b.l.away);
      const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
      const kept = [];
      for (const g of goals) {
        g.sign = !g.l.pinned || !kept.some((k) => k.l.pinned && apart(k.l.turn, g.l.turn) < 19);
        if (g.sign) kept.push(g);
      }
      const men = M.players.filter((p) => !p.you && p.team === "allies").map((p) => ({ p, l: look(p.at) }));
      const marks = [
        ...men.filter((f) => !f.l.out).map(({ p }) => ({ at: p.at, cls: "ally", html: p.wounded ? icon("medic", 13) : "<s></s>" })),
        ...goals.filter((g) => g.sign).reverse().map((g) => ({ at: at(g.o, g.l), cls: g.main ? "aim" : "later", html: `<span>${icon(g.o.sign, g.main ? px : px - 1)}</span>` })),
        ...(s.fight ? M.players.filter((p) => p.seen && !look(p.at).out).map((p) => ({ at: p.at, cls: "foe", html: "<s></s>" })) : []),
        ...more,
        { at: s.at, turn: s.heading, sign: "me", px: px + 3, cls: "me" },
      ];

      const point = (cls, l) => `<i class="${cls}" style="rotate:${l.turn.toFixed(1)}deg;opacity:${Math.min(1, (l.away / radius - 1) / 0.06).toFixed(2)}"><svg viewBox="0 0 20 20" width="20" height="20">${cls === "friend" ? '<circle cx="10" cy="10" r="8"/>' : '<path d="M10 1 18.5 18h-17z"/>'}</svg></i>`;
      const beyond = goals.filter((g) => g.sign && g.l.out);
      const told = beyond.map((g) => g.l.turn);
      const points = [
        ...men.filter((f) => f.p.fireteam && f.l.out && !told.some((t) => apart(t, f.l.turn) < 11)).map((f) => point("friend", f.l)),
        ...beyond.reverse().map((g) => point(g.main ? "aim" : "later", g.l)),
      ];
      const letters = ["N", "E", "S", "W"].map((c, n) => {
        const turn = n * 90 - s.heading;
        const [x, y] = [Math.sin((turn * Math.PI) / 180), -Math.cos((turn * Math.PI) / 180)];
        const hidden = told.some((t) => apart(t, turn) < 15); // a point goes before a letter
        return `<u class="${c === "N" ? "north" : ""} ${hidden ? "is-off" : ""}" style="left:${(50 + 50 * x).toFixed(1)}%;top:${(50 + 50 * y).toFixed(1)}%">${c}</u>`;
      });
      const main = goals.find((g) => g.main);
      const far = metres && main?.l.out ? `<b class="metres" style="left:${(50 + 21 * Math.sin((main.l.turn * Math.PI) / 180)).toFixed(1)}%;top:${(50 - 21 * Math.cos((main.l.turn * Math.PI) / 180)).toFixed(1)}%">${Math.round(main.l.away)} m</b>` : "";
      return `<div class="map circle" data-c>${plan({ at: s.at, turn: s.heading, zoom, ratio: 1, rim: "circle", marks })}<div class="winds">${letters.join("")}</div><div class="points">${points.join("")}</div>${far}</div>`;
    },
    // The two lower corners: you, and your weapon. The menus show another man's with them.
    numbers: (s, man = you, list = SKILLS) => `${bar(s.hp / man.healthMax, `tall ${low(s)}`)}${bar(s.stamina / 100, "tall thin")}<div>${P.who(20, man)}<strong>${s.hp}</strong></div>${P.skills(16, list)}`,
    arms: (s, name = you.weapon, nades = you.grenades, signs) => `<div>${gun(25, name)}<span class="line">${P.grenades(nades)}${P.ammo(s)}</span></div>${P.charge(s, 20, "tall", signs)}`,
  };

  /* ---- What comes and goes: the same in every look ---- */
  const cross = () => `<i class="cross"><u></u><u></u><u></u><u></u></i>`;
  const inWorld = (s, size) => {
    const [x, y] = WALL[size.bg];
    const k = Math.max(size.w / 1440, size.h / 900);
    return `<div class="target" style="left:${size.w / 2 + x * k}px;top:${size.h / 2 + y * k}px"><span data-c>${icon("wall", 20)}<b>Blow up, ${s.away} m</b></span></div>`;
  };
  const feed = () =>
    `<div class="p feed">${M.feed.slice(1).map((f) => `<p data-c><b class="${f.team}">${f.by}</b>${gun(15, f.with)}${f.head ? icon("head", 15) : ""}<b class="${f.team === "allies" ? "axis" : "allies"}">${f.who}</b></p>`).join("")}</div>`;
  const gain = () => `<div class="p gain"><span data-c>+${M.gain.xp} ${M.gain.skill}</span></div>`;
  const friend = () => `<div class="p friend"><span data-c>${icon("medic", 16)}<b class="allies">Kowalski</b>${bar(96 / 110)}</span></div>`;
  const step = () =>
    `<div class="p step"><svg viewBox="0 0 64 64" width="64" height="64" data-c><circle cx="32" cy="32" r="27"/><circle class="on" cx="32" cy="32" r="27" pathLength="100" stroke-dasharray="${M.act.done * 100} 100"/></svg>` +
    `<i>${icon("pliers", 26)}</i><p data-c><b>Arming the dynamite</b><span>Keep holding ${key("F")}</span></p></div>`;
  const down = () =>
    `<div class="p down"><p class="by" data-c><b class="axis">${M.wounded.by}</b>${gun(17, "mp40")}<span>shot you</span></p>` +
    `<p class="help" data-c>${icon("medic", 23)}<span>Wait for</span><b>${M.wounded.medic}</b><span>${M.wounded.medicMetres} m</span>${key(M.wounded.help)}<span>Call</span></p>` +
    `<p class="give" data-c>${key("Space")}<span>Give up, back in</span><b>${clock(M.wounded.wave)}</b></p></div>`;

  window.HUD = { P, STATE, LONG, box, cross, feed, friends, fitLine };

  window.hud = (moment, size, more = {}) => {
    const s = { ...STATE[moment], ...(more.at && { at: more.at }) };
    const you = (body) => `<div class="you ${s.down ? "is-away" : ""}" ${s.down ? "" : "data-c"}>${body}</div>`;
    const left = `<div class="p left">${more.ask ?? ""}${P.talk(s)}${P.fireteam(size)}${you(P.numbers(s))}</div>`;
    const right = s.down ? "" : box(P.arms(s), "gun");
    const corner = `<div class="p corner">${P.map(s)}</div>${box(P.times(s), "top")}`;
    return (
      `<div class="shade"></div>${s.down ? '<div class="hurt"></div>' : s.wall ? step() : cross() + (s.far ? "" : inWorld(s, size))}` +
      `${left}${right}${corner}${s.fight ? feed() + gain() : ""}${s.looks ? friend() : ""}${s.down ? (more.down ?? down()) : ""}`
    );
  };

  /** The map alone, for the page's live view. */
  window.radarMap = (at, heading, metres) => P.map({ ...STATE.far, at, heading }, { metres });
}
