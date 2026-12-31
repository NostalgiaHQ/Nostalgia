// What Enemy Territory's HUD and menus draw, as plain data: every drawing takes one of these and nothing else. The match
// (match.ts) is made into them by the module each part names; parts.ts gives them to the page, and preview.ts makes
// the moments the page /dev/et shows. Null: there is nothing to draw.
//
// Live is what changes with every picture (a bar, a direction, a place). Drawings read it in a frame of the page and
// write it to an element or a canvas by ref; the rest may be rendered by React, as each part is the same object
// until something in it is another.
//
// Shares are 0 to 1. Headings are degrees with the clock from north. Places are the game's units, y grows to the north.
// Times are the server's milliseconds, seconds are whole. Texts are ready to show, without the game's colours.
import type { Art, Sign } from "./art";
import type { Carried, ClassName, Side } from "./classes";
import type { Bounds, Grid } from "./map";
import type { Place } from "./numbers";
import type { Skill } from "./skills";

/* ================ What changes with every picture ================ */

/** live.ts */
export interface Live {
  time: number;
  stamina: number;
  /** Below 1 under water: it takes the stamina's place then. */
  breath: number;
  charge: number;
  /** The charge one use of the weapon in the hand, or of the class's own thing, takes. */
  chargeNeed: number;
  /** Of a machine gun. */
  heat: number;
  /** How unsteady the aim is. */
  spread: number;
  /** What the thing under the crosshair has: how far it is built, armed or defused, or its health (PromptView.shows). */
  work: number;
  /** The name under the crosshair fades from 1 to 0 when one looks away (TargetView). */
  look: number;
  /** Milliseconds until the grenade in the hand goes off; 0: none. */
  grenade: number;
  /** Shares of the time adrenaline, and the shield after a start, still last; 0: off. */
  adrenaline: number;
  shield: number;
  at: Place;
  heading: number;
  /** Up is plus. */
  pitch: number;
  /** The height of the eyes over `at`. */
  eyes: number;
  /** How wide one sees on a 4:3 screen, in degrees. A wider screen shows more at its sides (world.ts). */
  fov: number;
  /** Hurt a moment ago. angle: from where, degrees with the clock from ahead; null: from all round. */
  hurt: { angle: number | null; share: number } | null;
  /** Where the mortar points now, while it is set up (SightView). */
  mortar: { heading: number; up: number } | null;
}

/* ================ The four corners ================ */

export interface WeaponView {
  id: number;
  name: string;
  art: Art;
  /** One in each hand. */
  twice: boolean;
}

export interface RankView {
  /** 0 to 10. */
  level: number;
  name: string;
}

export interface SkillView {
  skill: Skill;
  name: string;
  /** 0 to 4. */
  level: number;
}

/** The lower left corner: oneself, or whom one looks through. own.ts */
export interface OwnView {
  /** Their name while one looks through another's eyes, else null. */
  through: string | null;
  side: Side;
  cls: ClassName;
  rank: RankView;
  xp: number;
  health: number;
  healthMax: number;
  low: boolean;
  /** The class's own first, then Battle Sense and Light (or Heavy) Weapons. */
  skills: readonly SkillView[];
  /** Null: lives are not counted. */
  lives: number | null;
  carries: boolean;
  /** The uniform worn. */
  disguise: ClassName | null;
  /** Under water: Live.breath is what to show. */
  underWater: boolean;
  adrenaline: boolean;
  /** Can't be hurt for a moment after a start. */
  shielded: boolean;
}

/** The lower right corner. arms.ts */
export interface ArmsView {
  weapon: WeaponView;
  /** Null: this one has none to show. */
  clip: number | null;
  /** What a clip holds. Null: this weapon has no clips, all it has is in `clip`. */
  clipMax: number | null;
  reserve: number | null;
  /** Rounds in the other hand's pistol. */
  other: number | null;
  /** The clip is nearly empty. */
  low: boolean;
  /** Hand grenades. count null: one has some, and the game has not said how many. */
  grenades: { count: number | null; art: Art } | null;
  /** The charge bar: full at Live.chargeNeed. ready: enough for one use; its sign has the colour then. */
  charge: { ready: boolean; sign: Sign; waits: Sign } | null;
  /** Live.heat has something to show. */
  hot: boolean;
  /** A grenade in the hand goes off soon: Live.grenade. */
  cooking: boolean;
}

export type MateState = "up" | "wounded" | "waits";

/** One of the fireteam: a round health bar with the class's face. fireteam.ts */
export interface MateView {
  client: number;
  name: string;
  cls: ClassName;
  /** Another class they have picked for their next start, or null. */
  next: ClassName | null;
  state: MateState;
  /** 0 when wounded; null: not known. */
  health: number | null;
  /** 0 to 1. */
  share: number;
  low: boolean;
  weapon: WeaponView | null;
  leads: boolean;
  carries: boolean;
  disguised: boolean;
  /** Can't be hurt for a moment after a start. */
  shielded: boolean;
  /** Called a moment ago. */
  calls: Sign | null;
  /** Picked, to be the one who hears the next call. */
  picked: boolean;
  /** Their connection stalls. */
  stalls: boolean;
  /** The square of the map they are in, "D 3". */
  square: string | null;
}
export interface FireteamView {
  name: string;
  /** One gets in only by being asked. */
  closed: boolean;
  mates: readonly MateView[];
}

/** The top middle. clock.ts */
export interface ClockView {
  /** early: before the match. waits: for more players. paused: the match stands still. */
  phase: "play" | "early" | "waits" | "paused" | "over";
  /** Seconds left of the match, or until it starts; null: no limit, or not known. */
  left: number | null;
  /** The whole time of the match in seconds; null: no limit. */
  of: number | null;
  /** In place of a time: "Waits for 2 more players". */
  words: string;
  /** Seconds to the next reinforcements. Of one who plays only the own side's, of one who watches both. */
  waves: readonly { side: Side; left: number }[];
  /** Before the match: whether the player has said that they are ready (readyOrder in orders.ts); null: nobody asks. */
  ready: boolean | null;
}

/* ================ The radar and the large map ================ */

export type ThingKind = "friend" | "foe" | "goal" | "place" | "mine" | "start" | "request" | "shell";
interface AnyThing {
  /** The same thing keeps its key as it moves. */
  key: string;
  kind: ThingKind;
  at: Place;
  /** Where it looks; null: not known, or it has no front. */
  heading: number | null;
  name: string;
}
export interface FriendThing extends AnyThing {
  kind: "friend";
  /** Null: not known. */
  cls: ClassName | null;
  side: Side;
  /** In one's own fireteam. */
  mate: boolean;
  picked: boolean;
  wounded: boolean;
  carries: boolean;
  disguised: boolean;
  /** Called a moment ago. */
  calls: Sign | null;
}
/** An enemy the side has spotted. */
export interface FoeThing extends AnyThing {
  kind: "foe";
  cls: ClassName | null;
  side: Side;
  carries: boolean;
}
/** Something to blow up, build, take or guard. */
export interface GoalThing extends AnyThing {
  kind: "goal";
  sign: Sign;
  /** The match's main objective of the side. */
  main: boolean;
  /** One of the objectives that decide the match. */
  counts: boolean;
  /** What is done there, in a word or two: "Blow up". */
  verb: string;
  /** Shown over the picture too, at its place in the world (world.ts). */
  near: boolean;
  /** The satchel of a covert ops is enough. */
  satchel: boolean;
  /** Its number in GoalsView, or null. */
  goal: number | null;
}
/** Cabinets with health and ammunition, command posts nobody has to do anything with now, traps. */
export interface PlaceThing extends AnyThing {
  kind: "place";
  sign: Sign;
}
export interface MineThing extends AnyThing {
  kind: "mine";
  /** False: an enemy's that a covert ops has found. */
  own: boolean;
}
/** Where a side starts from. */
export interface StartThing extends AnyThing {
  kind: "start";
  id: number;
  side: Side;
  /** How many come back there. */
  players: number;
  /** Where one comes back oneself. */
  yours: boolean;
}
/** A field ops asks a mortar for fire here. */
export interface RequestThing extends AnyThing {
  kind: "request";
  /** 1, and going to 0 in its last seconds. */
  share: number;
}
/** Where the last shell of one's own mortar fell. */
export interface ShellThing extends AnyThing {
  kind: "shell";
  share: number;
}
export type MapThing =
  | FriendThing
  | FoeThing
  | GoalThing
  | PlaceThing
  | MineThing
  | StartThing
  | RequestThing
  | ShellThing;

/** The map's picture: a view of a player's own file, or of a drawing in the preview. mapPicture.ts makes the picture. */
export interface PictureView {
  /** The map's name, by which the picture is asked for. */
  map: string;
  bounds: Bounds;
  /** Which floor's picture, from 0. */
  floor: number;
  floors: number;
}

/** What the round map draws, a new one with each snapshot. radar.ts makes a RadarFrame of it and Live. */
export interface RadarView {
  picture: PictureView | null;
  /** How much of the map it shows: the map's width is `zoom` times the radar's. */
  zoom: number;
  /** The last drawn lie on top. */
  things: readonly MapThing[];
}

/** A sign on the round map. x and y: from its middle in shares of its radius, right and down are plus. */
export interface RadarDot {
  thing: MapThing;
  x: number;
  y: number;
  /** Degrees with the clock, for signs with a front. */
  turn: number | null;
  /** Far away: it waits inside the ring towards its place, and the ring has a point for it. */
  pinned: boolean;
}
/** A point on the ring for what lies beyond it. */
export interface RimPoint {
  key: string;
  kind: "main" | "later" | "mate";
  /** Degrees with the clock from straight ahead. */
  turn: number;
  /** 0 to 1: it fades in as the thing goes out of the ring. */
  strength: number;
}
export interface RadarFrame {
  /** The picture: its middle from the radar's middle and its width, in shares of the radius, and how it is turned. */
  picture: { x: number; y: number; width: number; height: number; turn: number } | null;
  dots: readonly RadarDot[];
  rim: readonly RimPoint[];
  /** N, E, S, W on the ring. hidden: a point is there. */
  winds: readonly { letter: "N" | "E" | "S" | "W"; turn: number; hidden: boolean }[];
}

/** An objective's sign over the picture, at its place in the world: "Blow up, 18 m". world.ts */
export interface WorldMark {
  key: string;
  sign: Sign;
  main: boolean;
  text: string;
  /** Pixels from the left and the top of the picture. */
  left: number;
  top: number;
  /** It is beside the picture or behind: the sign waits at the edge. */
  aside: boolean;
  /** 1 near, smaller far away. */
  scale: number;
}

export interface GoalView {
  /** As the map counts them, from 1; 0: not one of its list. */
  number: number;
  sign: Sign;
  name: string;
  /** The map's own words, from the server's or the player's files. */
  text: string;
  /** now: the side's main objective. */
  state: "done" | "failed" | "now" | "open";
  /** One of those that decide the match; the others are useful. */
  counts: boolean;
  /** What to do, in a word or two: "Blow up". Empty: nothing. */
  verb: string;
  /** The next step for the player's own class, in our words. */
  step: string;
  at: Place | null;
}
/** The match's objectives, those that decide it first. goals.ts */
export interface GoalsView {
  map: string;
  /** What the side has to do, the map's own words. */
  task: string;
  goals: readonly GoalView[];
}

/** The large map, while its key is held. chart.ts */
export interface ChartView {
  title: string;
  picture: PictureView | null;
  grid: Grid | null;
  things: readonly MapThing[];
  goals: GoalsView;
  clock: ClockView;
}

/* ================ What comes and goes ================ */

export interface WhoView {
  client: number;
  name: string;
  /** Null: they watch, or have left. */
  side: Side | null;
  you: boolean;
}

/** Somebody died, top right. feed.ts */
export interface KillView {
  key: number;
  /** Null: nobody did it. */
  by: WhoView | null;
  who: WhoView;
  weapon: WeaponView;
  head: boolean;
  /** By one of the own side. */
  teamKill: boolean;
  /** With nobody else to blame: "drowned". */
  words: string;
}

/** News of the match: something was built, taken, somebody joined. feed.ts */
export interface NewsView {
  key: number;
  sign: Sign;
  text: string;
  /** Tells of an objective: it may be drawn larger. */
  big: boolean;
}

export interface GainView {
  key: number;
  skill: Skill;
  name: string;
  points: number;
  /** The server's word for it, or empty. */
  reason: string;
}
/** A new level of a skill, or a new rank. feed.ts */
export interface PromotionView {
  key: number;
  sign: Sign;
  title: string;
  text: string;
  rank: RankView | null;
}

export type Audience = "all" | "side" | "fireteam";
/** What somebody said or called. talk.ts */
export interface TalkView {
  key: number;
  from: WhoView | null;
  to: Audience;
  text: string;
  /** Out of the voice menu. */
  voice: boolean;
  sign: Sign;
  /** The square of the map it was said from: only the own side's say it. */
  square: string | null;
}

/** Under the crosshair. target.ts */
export interface TargetView {
  kind: "friend" | "spy" | "vehicle" | "building" | "explosive";
  name: string;
  sign: Sign;
  cls: ClassName | null;
  rank: RankView | null;
  side: Side | null;
  /** 0 to 1; null: none to show. */
  health: number | null;
  points: number | null;
}

/** What the use key does here, or how far the work is. prompt.ts */
export interface PromptView {
  sign: Sign;
  text: string;
  /** Said under it: what helps, or what is missing. */
  hint: string;
  /** The key to press, by what it does. */
  action: "use" | "attack" | null;
  /** The digit that takes the tool the hint asks for. */
  bank: number | null;
  /**
   * What shows Live.work. ring: the player's own work goes on, and the ring takes the crosshair's place. bar: what a thing
   * has while they don't work at it, its health or how far it was built. Null: there is nothing to show.
   */
  shows: "ring" | "bar" | null;
}

/** A question to the player, answered with yes and no, or what came of one. asks.ts */
export interface AskView {
  key: string;
  /** The text in parts: people and things stand out. */
  text: readonly { text: string; strong: boolean; side: Side | null }[];
  sign: Sign;
  /** Null: there is nothing to answer. */
  answers: { yes: string; no: string } | null;
  /** Votes so far, for a vote. */
  votes: { yes: number; no: number } | null;
  /** What the player said to it. */
  said: "yes" | "no" | "voted" | null;
  /** Seconds left; null: news, which goes by itself. */
  left: number | null;
}

/** Wounded on the ground. down.ts */
export interface DownView {
  by: WhoView | null;
  weapon: WeaponView;
  /** What was done, after the name of who did it ("stabbed you"), or after "You" with nobody to blame ("fell too far"). */
  words: string;
  /** The nearest medic who stands. */
  medic: { name: string; metres: number } | null;
  /** Seconds to the reinforcements one would come with. */
  wave: number | null;
  lives: number | null;
  /** How one gives up: a press, a held key where lives are counted, or not at all with the last one. */
  giveUp: "press" | "hold" | "never" | "wait";
}

/** Waits for the reinforcements, and sees a mate's game. wait.ts */
export interface WaitView {
  /** Whose game one sees. */
  through: WhoView | null;
  cls: ClassName | null;
  /** wave: comes back with it. early: the match has not begun. never: no lives left. */
  back: "wave" | "early" | "never";
  left: number | null;
  lives: number | null;
  /** What one comes back as. */
  next: { side: Side; cls: ClassName; first: WeaponView; second: WeaponView | null; start: string; lost: boolean };
}

/** Only watches. wait.ts */
export interface WatchView {
  /** Null: flies freely. */
  through: WhoView | null;
  cls: ClassName | null;
  /** How many watch too. */
  others: number;
}

/** The middle of the picture. arms.ts */
export interface CrosshairView {
  kind: "cross" | "scope" | "binoculars" | "mortar" | "none";
  /** One of the own side is there: don't shoot. */
  friend: boolean;
  /** A rocket can't be fired lying down. */
  cannot: boolean;
}

/** Through a scope, binoculars, or with the mortar set up. sight.ts */
export type SightView =
  | {
      /** steady: 1 - Live.spread. */
      kind: "scope";
    }
  | { kind: "binoculars"; /** A field ops can call artillery. */ calls: boolean }
  | {
      kind: "mortar";
      /** How far it turns, headings with the clock from `from` to `to`; and up, in degrees over the ground. */
      turns: { from: number; to: number };
      ups: { from: number; to: number };
      /** The last shot: where the mortar pointed then, from 1 fading to 0; null: none, or too long ago. outside: it fell beyond the map. */
      last: { heading: number; up: number; outside: boolean; share: number } | null;
      /** Who asks for fire, with the heading to there. */
      asks: readonly { key: string; name: string; heading: number; share: number }[];
    };

/** The lines in the middle that say one thing at a time. feed.ts */
export interface CentreView {
  /** The server's own line in the middle ("The Allies hold the Old City"). */
  line: { key: number; text: string } | null;
  /** A line across the top, for ten seconds. */
  banner: { key: number; text: string } | null;
  /** "You are near the wall". */
  near: string | null;
}

/** Papers, or gold, that are away from their place: somebody carries them, or they lie where they fell. papers.ts */
export interface PapersView {
  key: string;
  with: "mates" | "enemies" | "nobody";
  /** How many are carried: more than one on a few maps. */
  count: number;
  text: string;
}

export interface LinkView {
  /** The server has not answered for a while. */
  lost: boolean;
  ping: number;
}

/* ================ The scores and the end ================ */

export type ScoreState = "ready" | "wounded" | "waits" | "disguised" | "started" | "carries" | null;
export interface ScoreRow {
  client: number;
  name: string;
  you: boolean;
  /** Null for an enemy during the match. */
  cls: ClassName | null;
  rank: RankView | null;
  xp: number;
  /** Null: they are joining. */
  ping: number | null;
  bot: boolean;
  state: ScoreState;
  /** Null: lives are not counted. -1: out for good. */
  lives: number | null;
  medals: readonly Skill[];
}
export interface SideScores {
  side: Side;
  xp: number;
  /** The middle ping of the people; null: only bots. */
  ping: number | null;
  rows: readonly ScoreRow[];
}
/** What somebody did with a weapon. */
export interface WeaponCount {
  weapon: WeaponView;
  shots: number;
  hits: number;
  /** A share; null: the game doesn't count its shots so. */
  accuracy: number | null;
  kills: number;
}
/** While Tab is held. scores.ts */
export interface ScoresView {
  clock: ClockView;
  /** The own side first. */
  sides: readonly SideScores[];
  watching: readonly { name: string; ping: number | null }[];
  livesCounted: boolean;
  /** The own numbers so far, once the server has told them. */
  you: OwnNumbers | null;
}
export interface OwnNumbers {
  kills: number;
  deaths: number;
  accuracy: number | null;
  damage: number;
  taken: number;
  weapons: readonly WeaponCount[];
}

export interface EndRow {
  client: number;
  name: string;
  you: boolean;
  cls: ClassName | null;
  xp: number;
  /** Null until the server has told them. */
  kills: number | null;
  assists: number | null;
  deaths: number | null;
}
export interface EndSide {
  side: Side;
  xp: number;
  rows: readonly EndRow[];
}
export interface AwardView {
  sign: Art;
  field: string;
  /** Empty: nobody. */
  name: string;
  side: Side | null;
  you: boolean;
  value: string;
}
export interface SkillGain extends SkillView {
  /** The level before the match. */
  before: number;
  /** XP of this match. */
  xp: number;
  /** What the new level gives; empty without one. */
  won: string;
}
/** One player's own numbers at the end. */
export interface PersonView {
  client: number;
  name: string;
  side: Side | null;
  cls: ClassName | null;
  rank: RankView | null;
  xp: number;
  kills: number;
  assists: number;
  deaths: number;
  gibs: number;
  ownKills: number;
  teamKills: number;
  minutes: number;
  accuracy: number | null;
  damage: number | null;
  taken: number | null;
  skills: readonly SkillGain[];
  weapons: readonly WeaponCount[];
  /** Where they hit, in shares; null: no hits, or not told. */
  body: { head: number; arms: number; body: number; legs: number } | null;
}
/** The match is over. end.ts */
export interface EndView {
  winner: Side | "nobody" | null;
  title: string;
  /** The last news of an objective as it came, or after how long. */
  said: string;
  /** Seconds the match took; null: not known. */
  played: number | null;
  /** Until the next map; null: not known. */
  nextIn: number | null;
  /** Of the people who play. */
  ready: { yes: number; of: number; you: boolean };
  sides: readonly EndSide[];
  /** Whose numbers show at the right: the own, or those of a line one has picked. */
  person: PersonView | null;
  awards: readonly AwardView[];
}

/* ================ Joining, step by step ================ */

export type JoinStep = "side" | "class" | "weapon" | "start";
export const JOIN_STEPS = ["side", "class", "weapon", "start"] as const satisfies readonly JoinStep[];

/** What one has chosen. first, second: the weapons' numbers, 0 for the class's own. start: as Start.id, 0 for the game's choice. */
export interface Picks {
  side: Side | "watch";
  cls: ClassName;
  first: number;
  second: number;
  start: number;
}
interface Choice {
  picked: boolean;
  /** Why it can't be picked: "4 of 4, full". Empty: it can. */
  locked: string;
  /** The same in a whole sentence, for a tip. */
  why: string;
}
export interface SideChoice extends Choice {
  side: Side | "watch";
  name: string;
  /** "Attack", "Defend", "Your side", "Only look". */
  does: string;
  /** What the side has to do, in the map's own words. */
  task: string;
  players: number;
  /** How many of each class, oneself left out; null: the game tells it only of the own side. */
  classes: Readonly<Record<ClassName, number>> | null;
}
export interface ClassChoice extends Choice {
  cls: ClassName;
  name: string;
  does: string;
  carries: readonly Carried[];
  skill: SkillView;
  /** Of others on the side; null: not known. */
  players: number | null;
  limit: number | null;
}
export interface ArmChoice extends Choice {
  id: number;
  weapon: WeaponView;
  /** Loaded and in reserve; null: `comes` says it. */
  clip: number | null;
  spare: number;
  comes: string;
  note: string;
}
export interface StartChoice extends Choice {
  id: number;
  name: string;
  at: Place | null;
  /** How many others come back there. */
  players: number;
  /** The enemy has it: one starts from `now` until it is won back. */
  lost: boolean;
  /** Under the name: "5 come back here". */
  words: string;
}
/** The questions of joining, one at a time. join.ts */
export interface JoinView {
  step: JoinStep;
  /** The side one plays on already; null: none. */
  on: Side | null;
  /** What is chosen, after what was full has given way. */
  picks: Picks;
  title: string;
  help: string;
  sides: readonly SideChoice[];
  classes: readonly ClassChoice[];
  firsts: readonly ArmChoice[];
  /** Only one that isn't locked: there is nothing to choose. */
  seconds: readonly ArmChoice[];
  starts: readonly StartChoice[];
  /** The game tells one's own side's places only. */
  startsKnown: boolean;
  /** The bar of the steps. text: what is chosen there. */
  trail: readonly { step: JoinStep; label: string; text: string; art: Art; here: boolean; ahead: boolean }[];
  /** When one would start; label: "Next start in". */
  next: { label: string; left: number } | null;
  go: { label: string; /** What to send to the server, in order. */ orders: readonly string[] };
  /** What had to give way, or what the server said to the last wish. */
  said: string;
  /** For the map beside the starting places. */
  picture: PictureView | null;
  things: readonly MapThing[];
  goals: GoalsView;
  clock: ClockView;
  xp: number;
}

/* ================ Lists beside the crosshair: the voice menu and the fireteam's ================ */

export interface ListRow {
  /** The digit that picks it. */
  key: string;
  /** The original's letter for it, which works too; empty: none. */
  letter: string;
  sign: Sign | null;
  text: string;
  /** At the right, small: "both sides", "3 of 6". */
  more: string;
  locked: boolean;
  /** send: goes to the server, and the list shuts. open: another list. */
  act: { is: "send"; orders: readonly string[] } | { is: "open"; list: string } | { is: "none" };
}
/** voice.ts and team.ts */
export interface ListView {
  /** The key that opened it, by what it does. A vote is called from the Esc menu, and has none. */
  opens: "voice" | "fireteam" | "vote";
  title: string;
  /** Beside the title: who hears it. */
  to: string;
  rows: readonly ListRow[];
  /** The list Backspace goes back to; null: it shuts. */
  back: string | null;
}
