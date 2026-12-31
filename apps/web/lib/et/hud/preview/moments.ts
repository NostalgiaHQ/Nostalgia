// The moments of the preview: for each view of the page /dev/et the match as it is then, and what the menu over it has
// open. The same moments and states as in the design (design/enemy-territory.html), and two more: "news", with all that
// comes and goes at once, and "watch".
import { CS } from "../config";
import type { Statistics } from "../lines";
import { type Match, withEvent, withLine } from "../match";
import { BODY, type HudName, METRES } from "../numbers";
import type { JoinStep, Picks } from "../view";
import { COUNTED } from "../weapons";
import type { MenuMoment, Moment, PreviewAddress } from "./address";
import { GUNS, people, YOU } from "./people";
import { bitsOf, LEVELS, LONG_S, matchOf, type Scene, unitsAt, VETERAN, yawOf } from "./scene";

/** What a menu shows beside the match. */
export type MenuOpen =
  /** joinView(match, step, picks, said) */
  | { menu: "join"; step: JoinStep; picks: Picks; said: string }
  /** parts.wait, and which of its three rows is open; the choices in it are joinView's. */
  | { menu: "wait"; open: Exclude<JoinStep, "side"> | null; picks: Picks }
  | { menu: "chart" }
  | { menu: "scores" }
  /** part: which of the three shows where there is no room for all. */
  | { menu: "end"; part: "all" | "own" | "best" }
  /** voiceView(match, list) and teamView(match, list) */
  | { menu: "voice"; list: "groups" | "requests" | "all" | "more" }
  | { menu: "team"; list: string }
  /** votesView(match, list) */
  | { menu: "vote"; list: "calls" | "map" }
  /** parts.ask over the HUD, or the wounded with their lives counted (parts.down). */
  | { menu: "ask" }
  /** parts.sight with the HUD around it. */
  | { menu: "sight" };

export interface PreviewScene {
  match: Match;
  /** Null: the HUD alone. */
  open: MenuOpen | null;
}

type Numbers = Partial<Record<HudName, number>>;
type Make = (wish: Partial<Scene>) => Match;

/* ---- What happened a moment ago ---- */

/** MOD_*. */
const BY = { mp40: 8, thompson: 9, sten: 10 } as const;
/** Ms since: the last ones first go. */
const ago = (state: Match, ms: number, change: (state: Match) => Match): Match => {
  const { time } = state;
  return { ...change({ ...state, time: time - ms }), time };
};
const died =
  (means: number, who: number, by: number, head = 0) =>
  (state: Match) =>
    withEvent(state, "death", means, who, by, head, "");
const called = (id: string, from: number, at: readonly [number, number]) => (state: Match) => {
  const { x, y, z } = unitsAt(at);
  return withLine(state, {
    is: "call",
    from,
    to: "side",
    id,
    random: 0,
    recording: -1,
    own: "",
    at: [x, y, z],
    silent: false,
  });
};
const said =
  (from: number, to: "all" | "side" | "fireteam", text: string, name = "") =>
  (state: Match) =>
    withLine(state, { is: "chat", from, to, name, text, at: null });

/** The middle of a fight: who shot whom, a call for cover, XP for it. */
function fight(state: Match): Match {
  let next = ago(state, 5000, died(BY.mp40, 3, 9));
  next = ago(next, 3000, called("CoverMe", 5, [115, 95]));
  next = ago(next, 1500, died(BY.thompson, 10, YOU, 1));
  return ago(next, 1200, (now) => withLine(now, { is: "gain", skill: "lightweapons", points: 3, reason: "" }));
}

/** All that comes and goes, at once. */
function busy(state: Match): Match {
  let next = fight(ago(state, 6000, died(BY.sten, 8, 2)));
  next = ago(next, 5500, (now) => withEvent(now, "popup", 13, 0, 0, 0, "The Allies hold the Old City"));
  next = ago(next, 4000, (now) => withEvent(now, "popup", 0, 0, 0, 0, "Dynamite planted near the Old City wall"));
  next = ago(next, 3500, said(1, "side", "medic here, go for the wall"));
  next = ago(next, 2500, said(9, "all", "nice shot", "Weber"));
  next = ago(next, 2000, said(2, "fireteam", "two of them behind the gate"));
  next = ago(next, 1500, (now) => withEvent(now, "pickup", 0, 4, 0, 0, ""));
  next = ago(next, 1000, (now) => withLine(now, { is: "gain", skill: "engineering", points: 6, reason: "Dynamite" }));
  next = ago(next, 900, (now) => withLine(now, { is: "centre", text: "You are now on the Allies' side" }));
  next = ago(next, 800, (now) => withLine(now, { is: "banner", text: "This server restarts at midnight" }));
  next = { ...next, near: "You are near the Old City wall" };
  const { time } = next;
  return {
    ...next,
    count: next.count + 1,
    promotions: [{ key: next.count + 1, at: time - 700, skill: "engineering", level: 2 }],
  };
}

/* ---- The HUD in a moment ---- */

const FULL: Numbers = { health: 110, stamina: 1000, charge: 1000, clip: 30 };
const left = (seconds: number, wave: number): Numbers => ({
  roundLeft: seconds,
  time: (LONG_S - seconds) * 1000,
  reinfAllies: wave,
});
/** PMF_LIMBO and PMF_FOLLOW. */
const WAITS = 16384;
const FOLLOWS = 4096;
/** What one sees of Kowalski, whose game one follows. */
const KOWALSKI: Numbers = {
  client: 1,
  health: 96,
  maxHealth: 123,
  xp: 63,
  stamina: 800,
  charge: 400,
  chargeCost: 250,
  clip: 18,
  reserve: 30,
  yaw: yawOf(66),
};

const AT_WALL: Partial<Scene> = { at: [122, 80] };
const LOOKS: Numbers = { ...left(1284, 23), stamina: 1000, charge: 1000, yaw: yawOf(90), hint: 39 };
const PLIERS: Numbers = { weapon: GUNS.pliers, picked: GUNS.pliers, clip: -1, clipMax: -1, reserve: -1 };

const HUD: Readonly<Record<Moment, (make: Make) => Match>> = {
  play: (make) => fight(make({})),
  walk: (make) =>
    make({
      at: [63, 76],
      numbers: {
        ...FULL,
        ...left(1391, 21),
        yaw: yawOf(82),
        targetKind: 1,
        targetClient: 1,
        targetClass: 1,
        targetHealth: 96,
        targetMax: 123,
      },
    }),
  far: (make) => make({ at: [36, 89], numbers: { ...FULL, ...left(1391, 21), yaw: yawOf(200) } }),
  // Armed dynamite under the crosshair, with the gun in the hand and with the pliers at work.
  look: (make) => make({ ...AT_WALL, numbers: { ...LOOKS, hintValue: 20 } }),
  act: (make) => {
    const match = make({ ...AT_WALL, numbers: { ...LOOKS, ...PLIERS, hintValue: 620 } });
    return { ...match, worked: match.time };
  },
  wounded: (make) =>
    make({
      numbers: { health: 0, stamina: 0, moveType: 3, tapOut: 1, killer: 9, killedBy: BY.mp40, crosshairShown: 0 },
    }),
  news: (make) => busy(make({ papers: true })),
  watch: (make) => make({ on: null, numbers: { ...KOWALSKI, moveFlags: FOLLOWS, reinfAxis: 19 } }),
};

/* ---- The menus ---- */

const PICKS: Picks = { side: "allies", cls: "engineer", first: 0, second: 0, start: 2 };
const SOLDIER: Picks = { ...PICKS, cls: "soldier", first: 49, second: 35 };
/** The server's word that no more may join a side that has more. */
const EVEN_SIDES = { [CS.toggles]: "256" };

type Menus = { [M in MenuMoment["view"]]: (is: Extract<MenuMoment, { view: M }>["is"], make: Make) => PreviewScene };

const newcomer = (make: Make, more: Partial<Scene> = {}): Match =>
  make({ on: null, ...more, numbers: { ...more.numbers, moveFlags: 0 } });

const join: Menus["join"] = (is, make) => {
  const open = (match: Match, step: JoinStep, picks: Picks = PICKS, refused = ""): PreviewScene => ({
    match,
    open: { menu: "join", step, picks, said: refused },
  });
  switch (is) {
    case "side":
    case "class":
    case "weapon":
    case "start":
      return open(newcomer(make), is);
    case "two":
      return open(newcomer(make, { cls: "soldier", levels: VETERAN }), "weapon", SOLDIER);
    case "change":
      return open(make({}), "side", { ...PICKS, side: "axis" });
    case "again":
      return open(make({}), "class");
    case "other":
      return open(make({}), "class", { ...PICKS, side: "axis", start: 0 });
    case "watching":
      return open(newcomer(make), "side", { ...PICKS, side: "watch" });
    case "shut":
      return open(newcomer(make, { strings: EVEN_SIDES }), "side", { ...PICKS, cls: "covertops" });
    case "refused":
      return open(
        make({}),
        "class",
        { ...PICKS, side: "axis", cls: "covertops", start: 0 },
        "The server says: Covert Ops is not available! Choose another class!",
      );
    case "lost":
      return open(make({ lost: true }), "start");
    case "early":
      return open(newcomer(make, { early: true }), "start");
  }
};

const wait: Menus["wait"] = (is, make) => {
  const waits: Numbers = { ...KOWALSKI, moveFlags: WAITS | FOLLOWS, crosshairShown: 0 };
  const at = [98.6, 91.4] as const;
  const veteran = is === "two";
  const match = make({
    at,
    numbers: {
      ...waits,
      ...(is === "none" ? { livesLeft: 0 } : {}),
      ...(veteran ? { nextWeapon: SOLDIER.first, nextSecondWeapon: SOLDIER.second } : {}),
    },
    lives: is === "lives" || is === "none",
    early: is === "early",
    lost: is === "lost",
    ...(veteran ? { cls: "soldier", levels: VETERAN } : {}),
  });
  const open = ({ class: "class", weapon: "weapon", two: "weapon", start: "start", lost: "start" } as const)[
    is as "class"
  ] as "class" | "weapon" | "start" | undefined;
  return { match, open: { menu: "wait", open: open ?? null, picks: veteran ? SOLDIER : PICKS } };
};

const chart: Menus["chart"] = (is, make) => {
  let match = make({ papers: is === "papers" });
  match = ago(match, 2000, called("CoverMe", 5, [115, 95]));
  return { match: ago(match, 1500, called("Medic", 3, [117, 71])), open: { menu: "chart" } };
};

/* ---- Numbers of the player's own ---- */

const counted = (name: string): number => COUNTED.findIndex((weapon) => weapon.name === name);
type Row = readonly [weapon: string, shots: number, hits: number, kills: number];
const statistics = (rows: readonly Row[], deaths: number, more: Partial<Statistics>): Statistics => ({
  client: YOU,
  weapons: [
    ...rows.map(([name, shots, hits, kills]) => ({ counted: counted(name), shots, hits, kills, deaths: 0, heads: 0 })),
    { counted: counted("MP 40"), shots: 0, hits: 0, kills: 0, deaths, heads: 0 },
  ],
  damage: 0,
  taken: 0,
  gibs: 0,
  assists: 0,
  ownKills: 0,
  teamKills: 0,
  skills: {},
  ...more,
});
const SO_FAR = statistics(
  [
    ["Thompson", 128, 33, 4],
    ["Grenade", 4, 2, 1],
    ["Colt", 14, 4, 1],
  ],
  5,
  { damage: 820, taken: 610 },
);
const AT_THE_END = statistics(
  [
    ["Thompson", 214, 58, 7],
    ["Grenade", 6, 3, 2],
    ["Colt", 31, 8, 1],
    ["Dynamite", 2, 1, 1],
    ["Land mine", 5, 1, 0],
  ],
  9,
  {
    damage: 1480,
    taken: 1120,
    gibs: 1,
    assists: 4,
    ownKills: 1,
    skills: { battlesense: 12, engineering: 41, lightweapons: 21 },
  },
);

const scores: Menus["scores"] = (is, make) => {
  const match = make({
    ...(is === "full" ? { men: 16 } : {}),
    lives: is === "lives",
    papers: is === "papers",
    early: is === "early",
    // Nobody counts down: it waits until the others are ready as well.
    ...(is === "early" ? { numbers: { warmupAt: 0, entityFlags: BODY.ready } } : {}),
  });
  return { match: withLine(match, { is: "statistics", statistics: SO_FAR }), open: { menu: "scores" } };
};

/** The best in each field, in the server's order: whose, and how much. */
const BEST: readonly (readonly [client: number, value: string | number])[] = [
  // The highest rank: the server never says which, and sends a 0.
  [1, 0],
  [1, 112],
  [1, 2],
  [8, 23],
  [1, 9],
  [1, 24],
  [YOU, 41],
  [1, 67],
  [9, 38],
  [8, 61],
  [4, 29],
  [2, 35],
  [2, "38.00"],
  [2, "31.00"],
  [5, "71.00"],
  [8, 3140],
  [9, 5],
  [7, 3],
  [3, 17],
  [-1, 0],
  [5, 58],
];
const end: Menus["end"] = (is, make) => {
  const men = is === "full" ? 16 : undefined;
  const draw = is === "draw";
  const team = (client: number) => (client < 0 ? 0 : client < 8 ? 2 : 1);
  let match = make({
    ...(men ? { men } : {}),
    over: true,
    levels: { ...LEVELS, engineering: 2 },
    strings: {
      [CS.began]: "1",
      [CS.ended]: "1040000",
      [CS.winner]: `\\w\\${draw ? -1 : 1}`,
      [CS.awards]: BEST.map(([client, value]) => `${client} ${value} ${team(client)}`).join(" "),
    },
  });
  const last = ago(match, 24_000, (now) => withEvent(now, "popup", 13, 0, 0, 0, "The Allies blew up the South gun."));
  match = draw ? match : last;
  match = ago(match, 9000, said(9, "all", "good game all", "Weber"));
  match = ago(match, 7000, said(2, "side", "that last mine was yours?"));
  match = ago(match, 5000, said(1, "all", "gg, nice work at the wall", "Kowalski"));
  match = ago(match, 3000, said(8, "all", "gg, see you on the next one", "Brandt"));
  match = withLine(match, { is: "statistics", statistics: AT_THE_END });
  const { all } = people({ men: men ?? (match.players.size > 20 ? 16 : 8), friends: 3, long: false });
  match = {
    ...match,
    end: {
      ...match.end,
      deeds: new Map(
        all.map(({ client, end: { kills, deaths, assists } }) => [
          client,
          {
            kills,
            deaths,
            assists,
            gibs: client === YOU ? 1 : client % 3,
            ownKills: client === YOU ? 1 : 0,
            teamKills: 0,
          },
        ]),
      ),
      minutes: new Map(
        all.map(({ client }) => [client, { axis: client < 8 ? 0 : 17, allies: client < 8 ? 17 : 0, played: 14 }]),
      ),
      hits: new Map([[YOU, { head: 8, arms: 14, body: 32, legs: 12, weapons: [] }]]),
    },
  };
  return { match, open: { menu: "end", part: is === "own" || is === "best" ? is : "all" } };
};

const voice: Menus["voice"] = (is, make) => ({
  match: fight(make({})),
  open: { menu: "voice", list: is === "calls" ? "requests" : is },
});

/** The first fireteam with You at its head. */
const youLead = (state: Match): Match => ({
  ...state,
  fireteams: state.fireteams.map((team) => (team.clients.includes(YOU) ? { ...team, leader: YOU } : team)),
});
const TEAM_LISTS: Readonly<Record<Extract<MenuMoment, { view: "team" }>["is"], string>> = {
  calls: "calls",
  medic: "medic",
  member: "fireteam",
  propose: "propose",
  leader: "fireteam",
  invite: "invite",
  many: "invite",
  none: "calls",
};
const team: Menus["team"] = (is, make) => {
  const match = fight(make({ ...(is === "many" ? { men: 16 } : {}), ...(is === "none" ? { friends: 0 } : {}) }));
  const leads = is === "leader" || is === "invite" || is === "many";
  return { match: leads ? youLead(match) : match, open: { menu: "team", list: TEAM_LISTS[is] } };
};

/** Of our own making, as the preview's town is. */
const OTHER_MAPS = [
  { file: "harbour", title: "The Old Harbour" },
  { file: "pass", title: "Pass in the Snow" },
];
const votes: Menus["vote"] = (is, make) => {
  const match = fight(make({}));
  // Every vote is allowed.
  const rules = { ...match.rules, voteflags: "0" };
  return { match: { ...match, rules, maps: OTHER_MAPS }, open: { menu: "vote", list: is === "maps" ? "map" : is } };
};

const ask: Menus["ask"] = (is, make) => {
  const scene = (match: Match): PreviewScene => ({ match, open: { menu: "ask" } });
  const alone = () => fight(make({ friends: 0 }));
  const inTeam = () => fight(make({}));
  const question = (
    match: Match,
    about: "apply" | "invite" | "propose" | "private" | "make" | "join",
    client = -1,
    by = -1,
  ) => scene(ago(match, 3000, (now) => withLine(now, { is: "question", about, client, by })));
  const answer = (match: Match, about: "apply" | "invite", what: "sent" | "approved" | "refused") =>
    scene(ago(match, 2000, (now) => withLine(now, { is: "answer", about, answer: what })));
  switch (is) {
    case "vote":
    case "voted": {
      const began = (LONG_S - 1303 - (is === "vote" ? 9 : 12)) * 1000;
      const strings = {
        [CS.voteTime]: String(began),
        [CS.voteText]: "nextmap",
        [CS.voteYes]: is === "vote" ? "3" : "4",
        [CS.voteNo]: "1",
      };
      const match = fight(make({ strings }));
      return scene(is === "vote" ? match : { ...match, voted: "yes" });
    }
    case "free":
      return question(alone(), "join");
    case "make":
      return question(alone(), "make");
    case "invite":
      return question(alone(), "invite", 1);
    case "apply":
      return question(youLead(inTeam()), "apply", 4);
    case "propose":
      return question(youLead(inTeam()), "propose", 4, 2);
    case "close":
      return question(youLead(inTeam()), "private");
    case "asked":
      return answer(alone(), "apply", "sent");
    case "took":
      return answer(inTeam(), "apply", "approved");
    case "refused":
      return answer(alone(), "apply", "refused");
    case "lives":
    case "last":
      return scene(
        make({
          // Behind the wall, away from every medic.
          at: [172, 96],
          lives: true,
          numbers: {
            health: 0,
            stamina: 0,
            moveType: 3,
            tapOut: 2,
            killer: 9,
            killedBy: BY.mp40,
            crosshairShown: 0,
            livesLeft: is === "lives" ? 2 : 0,
          },
        }),
      );
  }
};

/** Boyd and Doyle, who ask the mortar for fire: only a side of sixteen has them. */
const ASKS = [
  { client: 17, at: [142, 45] },
  { client: 21, at: [131, 141] },
] as const;
const sight: Menus["sight"] = (is, make) => {
  const [, rifle] = bitsOf([40]);
  const scoped: Numbers = {
    health: 90,
    stamina: 880,
    charge: 1000,
    zoom: 1,
    zoomValue: 200,
    weapon: 40,
    picked: 40,
    weaponsHigh: rifle,
    chargedHigh: rifle,
    clip: 8,
    clipMax: 10,
    reserve: 20,
    crosshairShown: 0,
    spread: 300,
    xp: 51,
  };
  const at = [63, 76] as const;
  const open = { menu: "sight" } as const;
  if (is === "scope") return { match: make({ at, cls: "covertops", numbers: scoped }), open };
  if (is === "unsteady")
    return { match: make({ at, cls: "covertops", numbers: { ...scoped, clip: 7, stamina: 200, spread: 820 } }), open };
  if (is === "glasses") {
    const numbers = {
      health: 90,
      stamina: 880,
      charge: 1000,
      chargeCost: 500,
      zoom: 2,
      zoomValue: 200,
      weapon: GUNS.binoculars,
      picked: GUNS.binoculars,
      clip: -1,
      clipMax: -1,
      reserve: -1,
      crosshairShown: 0,
      xp: 30,
    };
    return { match: make({ at, cls: "fieldops", numbers }), open };
  }
  const from = [84, 100] as const;
  const fell = unitsAt([133, 62]);
  const [, set] = bitsOf([43]);
  const match = make({
    men: 16,
    at: from,
    cls: "soldier",
    numbers: {
      health: 90,
      stamina: 880,
      charge: 220,
      chargeCost: 330,
      xp: 38,
      weapon: 43,
      picked: 43,
      weaponsHigh: set,
      clip: 11,
      clipMax: 1,
      reserve: -1,
      crosshairShown: 2,
      yaw: yawOf(58),
      mortarYaw: yawOf(58),
      mortarPitch: -30,
      aimYaw: yawOf(58),
      aimPitch: -30,
      shotYaw: yawOf(52),
      shotPitch: -70,
      shotAt: (LONG_S - 1303) * 1000 - 4000,
      mortarImpactTime: (LONG_S - 1303) * 1000 - 1500,
      impactX: fell.x,
      impactY: fell.y,
    },
  });
  const requests = ASKS.slice(0, is === "mortar" ? 1 : 2).map(({ client, at: place }) => ({
    ...unitsAt(place),
    client,
    time: match.time - 4000,
  }));
  return { match: { ...match, marks: { ...match.marks, requests } }, open };
};

const menus: Menus = { join, wait, chart, scores, end, voice, team, vote: votes, ask, sight };

/** The match and the open menu of a view. */
export function sceneOf(address: PreviewAddress): PreviewScene {
  const { men, friends, long } = address;
  const make: Make = (wish) => matchOf({ men, friends, long, ...wish });
  if (address.is === "") return { match: HUD[address.view](make), open: null };
  const menu = menus[address.view] as (is: string, make: Make) => PreviewScene;
  return menu(address.is, make);
}

/** The same match a little later, for what is drawn with every picture: the player turns, and walks around a square. */
export function moved(match: Match, seconds: number): Match {
  const n = match.numbers;
  if (!n) return match;
  const turn = (seconds * 24 * Math.PI) / 180;
  const radius = 9 / METRES;
  return {
    ...match,
    numbers: {
      ...n,
      x: Math.round(n.x + Math.sin(turn) * radius),
      y: Math.round(n.y + (1 - Math.cos(turn)) * radius),
      yaw: (((n.yaw - Math.round(seconds * 240)) % 3600) + 3600) % 3600,
      stamina: Math.round(500 + 500 * Math.cos(turn)),
      charge: Math.round((seconds * 120) % 1000),
    },
  };
}
