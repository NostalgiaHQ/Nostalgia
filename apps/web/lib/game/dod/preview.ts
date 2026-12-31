// Made-up moments of a Day of Defeat match on dod_anzio for the HUD's preview (/dev/front): the server's messages and
// the client's numbers that bring the screens to each. Pure, so each moment is tested.
import type { PlayerInfo } from "../engine/players";
import { ADMIN_SLOT } from "../match/admin";
import { apply, initialState, type MatchState, withChat } from "../match/state";
import { VOTE_KICK_SLOTS } from "../match/voteKick";
import { type FrontNumbers, type MapView, NO_NUMBERS } from "./client";
import type { FrontMessage } from "./messages";
import { saidDraft } from "./say";
import {
  applyFront,
  type Front,
  initialFront,
  KILLER_SLOTS,
  MODE_SLOTS,
  sideName,
  withDeath,
  withNumbers,
  withPlayer,
} from "./state";

export const FRONT_MOMENTS = {
  play: "In the fight",
  taking: "Taking a flag",
  losing: "Losing a flag",
  machineGun: "Machine gun",
  select: "Choosing a weapon",
  dead: "Dead",
  watch: "Spectating",
  team: "Choosing a side",
  soldier: "Choosing a class",
  paratrooper: "Ten classes",
  scores: "Scoreboard",
  won: "Round won",
  deathmatch: "Team Deathmatch",
  realism: "Realism",
  fallen: "Dead in Realism",
} as const;
export type FrontMoment = keyof typeof FRONT_MOMENTS;
export const isFrontMoment = (value: unknown): value is FrontMoment =>
  typeof value === "string" && Object.hasOwn(FRONT_MOMENTS, value);

const ME = 1;
/** Name, side, class, flags, kills, deaths, ping, and whether they are dead. */
const MEN = [
  ["Rook", 1, 1, 3, 11, 7, 24, false],
  ["Miller", 1, 7, 4, 12, 9, 31, false],
  ["Kowalski", 1, 1, 2, 9, 10, 47, true],
  ["Reyes", 1, 5, 0, 8, 4, 38, false],
  ["Brandt", 2, 18, 3, 14, 8, 22, false],
  ["Weber", 2, 10, 2, 10, 11, 40, false],
  ["Vogel", 2, 13, 1, 7, 9, 55, true],
  ["Kruse", 2, 12, 1, 5, 12, 29, false],
  ["Watcher", 3, 0, 0, 0, 0, 61, false],
] as const;

export const FRONT_PLAYERS: readonly PlayerInfo[] = MEN.map(([name, , , , , , ping], i) => ({
  index: i + 1,
  name,
  ping,
  loss: 0,
  me: i + 1 === ME,
  spectator: name === "Watcher",
  model: "",
  bot: i > 3 && name !== "Watcher",
}));

const FLAGS = [
  [1, 1, -1495, -326],
  [2, 0, -698, 923],
  [3, 0, 448, 800],
  [4, 2, 1040, -288],
  [5, 2, 1375, 1682],
] as const;
export const FRONT_NAMES = new Map(
  (["Laundry", "Plaza", "Street", "Bridge", "Hill"] as const).map((title, i) => [
    i + 1,
    { title, inline: `the ${title.toLowerCase()}` },
  ]),
);

export const FRONT_MAP: MapView = {
  picture: { x: 307, y: 372, zoom: 1.11, rotated: false },
  us: { x: -976, y: 1060, yaw: -24 },
  items: [
    { kind: "player", id: 2, x: -560, y: 1010, yaw: 0 },
    { kind: "player", id: 4, x: -300, y: 820, yaw: 0 },
    { kind: "grenade", id: 70, x: -420, y: 1120, yaw: 0 },
  ],
};

const ARMS = [
  [1, -1, 2, 0, -1],
  [3, 4, 1, 0, 7],
  [5, 2, 0, 0, 8],
  [13, 9, 3, 0, -1],
  [18, 7, 0, 1, 150],
] as const;

export function previewFront(moment: FrontMoment, now: number): { front: Front; match: MatchState } {
  let front = initialFront();
  let match = initialState();
  const hear = (message: FrontMessage) => {
    front = applyFront(front, message, match, now);
  };
  const numbers = (change: Partial<FrontNumbers>) => {
    front = withNumbers(front, { ...front.numbers, ...change });
  };
  const slot = (index: number, value: number) => {
    match = apply(match, { name: "StatusValue", data: { index, value } }, now);
  };
  const say = (player: number, text: string) => {
    const said = saidDraft(
      { player, text },
      (index) => FRONT_PLAYERS[index - 1]?.name,
      (index) => sideName(front.standings[index]?.team),
    );
    if (said) match = withChat(match, said, now);
  };

  hear({ name: "GameRules", data: { allies: 2, axis: 2 } });
  for (const [id, ammo, slotAt, position, clip] of ARMS)
    hear({ name: "WeaponList", data: { id, ammo, slot: slotAt, position, clip } });
  for (const [type, count] of [
    [2, 72],
    [4, 14],
    [7, 300],
    [9, 2],
  ] as const)
    hear({ name: "AmmoX", data: { type, count } });
  hear({
    name: "InitObj",
    data: {
      points: FLAGS.map(([point, owner, x, y]) => ({
        entity: 100 + point,
        point,
        owner,
        visible: true,
        icons: [0, 1, 2] as const,
        x,
        y,
      })),
    },
  });
  MEN.forEach(([, team, playerClass, flags, frags, deaths, , dead], i) => {
    const player = i + 1;
    hear({ name: "ScoreInfo", data: { player, team, playerClass, flags, frags, deaths, status: dead ? 1 : 0 } });
    match = withPlayer(match, front, player, { frags, deaths });
  });
  match = { ...match, teams: { T: 84, CT: 71 }, hud: { ...match.hud, health: 76 } };
  slot(ADMIN_SLOT, 0);
  numbers({
    ...NO_NUMBERS,
    team: 1,
    playerClass: 1,
    stamina: 58,
    weapon: 5,
    clip: 5,
    weaponBits: (1 << 1) | (1 << 3) | (1 << 5) | (1 << 13),
    crosshair: 6,
    secondsLeft: 726,
  });
  match = withDeath(match, { killer: 3, victim: 6, weapon: 5 }, now - 2000);
  match = withDeath(match, { killer: 5, victim: 2, weapon: 17 }, now - 1000);
  match = withDeath(match, { killer: ME, victim: 7, weapon: 5 }, now);
  say(3, "\u0002(TEAM) Kowalski: two of them on the hill");
  say(2, "\u0002(Voice) Miller: Move up the machine gun!");

  switch (moment) {
    case "play":
      numbers({ aimedAt: 2 });
      hear({ name: "StatusValue", data: { health: 88 } });
      break;
    case "taking":
      hear({ name: "PlayersIn", data: { point: 2, team: 1, men: 2, needed: 2 } });
      hear({ name: "StartProg", data: { point: 2, owner: 1, seconds: 12 } });
      break;
    case "losing":
      hear({ name: "StartProg", data: { point: 1, owner: 2, seconds: 12 } });
      break;
    case "machineGun":
      numbers({ weapon: 18, clip: 96, weaponBits: (1 << 1) | (1 << 3) | (1 << 18), deployed: 2, heat: 64 });
      hear({ name: "Object", data: { sprite: "sprites/obj_icons/icon_obj_docs_allies.spr" } });
      break;
    case "select":
      numbers({ selecting: 3 });
      break;
    case "deathmatch":
      front = { ...front, points: [] };
      hear({ name: "NosStatus", data: { index: MODE_SLOTS.killLimit, value: 100 } });
      break;
    case "realism":
    case "fallen":
      match = { ...match, kills: [] };
      hear({ name: "NosStatus", data: { index: MODE_SLOTS.realism, value: 1 } });
      if (moment === "realism") break;
      match = { ...match, hud: { ...match.hud, health: 0 } };
      hear({ name: "PStatus", data: { player: ME, status: 1 } });
      hear({ name: "WaveTime", data: { seconds: 7 } });
      numbers({ deadFlag: 2, observing: 4, watched: 2 });
      break;
    case "dead":
      match = { ...match, hud: { ...match.hud, health: 0 } };
      match = withDeath(match, { killer: 5, victim: ME, weapon: 17 }, now);
      front = { ...front, killer: { player: 5, weapon: 17, metres: null, health: null } };
      hear({ name: "NosStatus", data: { index: KILLER_SLOTS.metres, value: 41 } });
      hear({ name: "NosStatus", data: { index: KILLER_SLOTS.health, value: 22 } });
      hear({ name: "PStatus", data: { player: ME, status: 1 } });
      hear({ name: "WaveTime", data: { seconds: 7 } });
      slot(VOTE_KICK_SLOTS.value, 0);
      slot(VOTE_KICK_SLOTS.state, 1);
      numbers({ deadFlag: 2, observing: 4, watched: 2 });
      break;
    case "watch":
      numbers({ team: 3, playerClass: 0, observing: 4, watched: 5 });
      match = { ...match, hud: { ...match.hud, health: 1 } };
      break;
    case "team":
      numbers({ team: 0, playerClass: 0, observing: 1 });
      hear({ name: "VGUIMenu", data: { menu: 2, param: 0 } });
      break;
    case "soldier":
      hear({ name: "VGUIMenu", data: { menu: 10, param: 0xff | (0b10100 << 16) } });
      break;
    case "paratrooper":
      numbers({ team: 2, playerClass: 15 });
      hear({ name: "VGUIMenu", data: { menu: 14, param: 0x3ff } });
      break;
    case "scores":
      numbers({ intermission: true });
      break;
    case "won":
      front = { ...front, roundSince: now - 494_000, before: {} };
      hear({ name: "RoundState", data: { state: 3 } });
      break;
  }
  return { front, match };
}
