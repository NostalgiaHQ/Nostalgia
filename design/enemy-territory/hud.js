// The fighting HUD as the owner chose it on 31 December 2026: Corners, in brass. The map alone at the top left, the match time and the
// reinforcements of both sides at the top middle, you at the lower left with the fireteam above you (a face for each class in a round
// health bar, name, health and weapon), the weapon at the lower right. It shows all the original shows to a living player, all the time.
// No hit marks and no dynamite count: the owner wants neither. hud(moment, size) -> html.
"use strict";

{
  const M = MATCH;
  const you = M.you;
  const goal = M.objectives[1];
  const STATE = {
    play: { hp: 84, stamina: 62, charge: 45, clip: 22, spare: 60, away: 18, left: 1303, wave: [12, 19], at: you.at, heading: you.heading, fight: true },
    walk: { hp: 110, stamina: 100, charge: 100, clip: 30, spare: 60, away: 63, left: 1391, wave: [21, 28], at: [63, 76], heading: 82, looks: true },
    act: { hp: 84, stamina: 100, charge: 100, clip: 30, spare: 38, away: 0, left: 1284, wave: [23, 30], at: [122, 80], heading: 90, wall: true },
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
  const SKILLS = [["battlesense", 1], ["engineering", 1], ["lightweapons", 2]];

  const box = (html, cls) => `<div class="p ${cls}" data-c>${html}</div>`;
  const bar = (part, cls = "") => `<i class="bar ${cls}" style="--v:${Math.round(part * 100)}%"><b></b></i>`;
  const low = (s) => (s.hp < 40 ? "is-low" : "");
  const gun = (px, name = you.weapon) => weapon(name, px);

  /* ---- The pieces every look has. A look decides where they stand ---- */
  const P = {
    // The charge fills up to what the dynamite needs: full means ready, and then the sign has its spark and the colour.
    charge(s, px, cls = "") {
      const part = Math.min(1, s.charge / you.chargeNeed);
      return `<span class="charge ${part === 1 ? "is-ready" : ""}">${icon(part === 1 ? "dynamite" : "dynamiteOff", px)}${bar(part, cls)}</span>`;
    },
    skills: (px = 16) => `<span class="skills">${SKILLS.map(([sign, level]) => `<span>${icon(sign, px)}<i>${[1, 2, 3, 4].map((n) => `<u class="${n <= level ? "on" : ""}"></u>`).join("")}</i></span>`).join("")}</span>`,
    who: (px = 20) => `<span class="who">${icon(you.cls, px)}${rank(you.rank, px - 5)}<b>${you.xp} XP</b></span>`,
    ammo: (s) => `<span class="ammo"><strong>${s.clip}</strong><em>${s.spare}</em></span>`,
    grenades: (px = 15) => `<span class="nades">${weapon("grenade", px + 5)}${you.grenades}</span>`,
    times: (s) => `<span class="times"><span class="allies">${icon("star", 13)}${s.wave[0]}</span><b>${clock(s.left)}</b><span class="axis">${icon("bar", 13)}${s.wave[1]}</span></span>`,
    talk: (s) => (s.fight ? `<div class="talk"><p data-c>${icon("voice", 16)}<b class="allies">${M.call.by}</b> ${M.call.text}</p></div>` : ""),
    // The ring is the health, the face and the small sign tell the class. A wounded friend's ring is empty and carries the cross.
    fireteam: (count) =>
      `<div class="team">${MATES.slice(0, count).map((m) =>
        `<div class="mate ${m.wounded ? "is-down" : m.health < 50 ? "is-low" : ""}" data-c><span class="disc">${face(m.cls, 46)}` +
        `<svg class="ring" viewBox="0 0 60 60" width="60" height="60"><circle class="edge" cx="30" cy="30" r="26"/><circle class="track" cx="30" cy="30" r="26"/><circle class="on" cx="30" cy="30" r="26" pathLength="100" stroke-dasharray="${Math.round((m.health / 110) * 100)} 100"/></svg>` +
        `${m.wounded ? `<i class="help">${icon("medic", 26)}</i>` : ""}<i class="job">${icon(m.cls, 13)}</i></span><b>${m.name}</b>` +
        `<span class="more"><em>${m.wounded ? "down" : m.health}</em>${gun(10, m.gun)}</span></div>`).join("")}</div>`,
    map(s, { zoom, ratio = 1, rim = "circle", px = 13 }) {
      // Objectives beyond the map wait just inside its rim, clear of the compass letters on it.
      const inside = (at) => {
        const [x, y] = [at[0] - s.at[0], at[1] - s.at[1]];
        const a = (-s.heading * Math.PI) / 180;
        const [u, v] = [(x * Math.cos(a) - y * Math.sin(a)) / (120 / zoom), (x * Math.sin(a) + y * Math.cos(a)) / (120 / zoom / ratio)];
        const k = (rim === "circle" ? Math.hypot(u, v) : Math.max(Math.abs(u), Math.abs(v))) / 0.8;
        return k > 1 ? [s.at[0] + x / k, s.at[1] + y / k] : at;
      };
      const marks = [
        ...M.objectives.filter((o) => ["north", "south", "post"].includes(o.id)).map((o) => ({ at: inside(o.at), cls: "later", html: `<span>${icon(o.sign, px - 1)}</span>` })),
        ...M.players.filter((p) => !p.you && p.team === "allies").map((p) => ({ at: p.at, cls: "ally", html: p.wounded ? icon("medic", 13) : "<s></s>" })),
        ...(s.wall ? [] : [{ at: inside(goal.at), cls: "aim", html: `<span>${icon("wall", px)}</span>` }]),
        ...(s.fight ? M.players.filter((p) => p.seen).map((p) => ({ at: p.at, cls: "foe", html: "<s></s>" })) : []),
        { at: s.at, turn: s.heading, sign: "me", px: px + 3, cls: "me" },
      ];
      const letters = ["N", "E", "S", "W"].map((c, i) => {
        const deg = ((i * 90 - s.heading + 540) % 360) - 180;
        const [x, y] = [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
        const k = rim === "circle" ? 1 : 1 / Math.max(Math.abs(x), Math.abs(y));
        return `<u class="${c === "N" ? "north" : ""}" style="left:${(50 + 50 * k * x).toFixed(1)}%;top:${(50 + 50 * k * y).toFixed(1)}%">${c}</u>`;
      });
      return `<div class="map ${rim}" data-c>${plan({ at: s.at, turn: s.heading, zoom, ratio, rim, marks })}<div class="winds">${letters.join("")}</div></div>`;
    },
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

  window.hud = (moment, size) => {
    const s = STATE[moment];
    const you = (body) => `<div class="you ${s.down ? "is-away" : ""}" ${s.down ? "" : "data-c"}>${body}</div>`;
    const left = `<div class="p left">${P.talk(s)}${P.fireteam(size.mates)}${you(`${bar(s.hp / M.you.healthMax, `tall ${low(s)}`)}${bar(s.stamina / 100, "tall thin")}<div>${P.who(20)}<strong>${s.hp}</strong></div>${P.skills(16)}`)}</div>`;
    const right = s.down ? "" : box(`<div>${gun(25)}<span class="line">${P.grenades()}${P.ammo(s)}</span></div>${P.charge(s, 20, "tall")}`, "gun");
    const corner = `<div class="p corner">${P.map(s, { zoom: 2.9 })}</div>${box(P.times(s), "top")}`;
    return (
      `<div class="shade"></div>${s.down ? '<div class="hurt"></div>' : s.wall ? step() : cross() + inWorld(s, size)}` +
      `${left}${right}${corner}${s.fight ? feed() + gain() : ""}${s.looks ? friend() : ""}${s.down ? down() : ""}`
    );
  };
}
