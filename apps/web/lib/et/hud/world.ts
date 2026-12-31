// The signs over the picture at the places of near objectives: "Blow up, 18 m". The original draws them too; our engine
// leaves them to the page. The maths are the game's (CG_DrawEnvironmentalAwareness in cg_draw.c).
import type { Match } from "./match";
import { distance, isOver, isWaiting, isWatcher, isWounded, metres, type Place } from "./numbers";
import { goalThings } from "./things";
import { throughOther } from "./pieces";
import type { GoalThing, Live, WorldMark } from "./view";

/** Not nearer than the crosshair's own reach, nor further than this. */
const NEAREST = 100;
const FURTHEST = 2000;
/** The smallest a sign gets. */
const LEAST = 0.25;
/** Room at the edges of the picture, in shares of half its size. */
const EDGE = 0.9;

/** The objectives near the player, while they play. */
export function worldView(state: Match): readonly GoalThing[] {
  const n = state.numbers;
  if (!n || isOver(n) || isWatcher(n) || isWaiting(n) || isWounded(n) || throughOther(n)) return [];
  return goalThings(state).filter(({ near, verb }) => near && verb !== "");
}

export interface PictureSize {
  width: number;
  height: number;
}
/** Half of what one sees, as the tangent of its angle: a wide screen sees more at its sides, and pixels are square. */
export function sightOf(fov: number, { width, height }: PictureSize): { x: number; y: number } {
  const y = Math.tan((fov * Math.PI) / 360) * 0.75;
  return { x: (y * width) / height, y };
}

/** Where a place in the world is on the picture. ahead: it is before the eyes. */
export function onScreen(
  live: Pick<Live, "at" | "heading" | "pitch" | "eyes" | "fov">,
  place: Place,
  size: PictureSize,
): { left: number; top: number; ahead: boolean } {
  const to = { x: place.x - live.at.x, y: place.y - live.at.y, z: place.z - (live.at.z + live.eyes) };
  const [turn, up] = [(live.heading * Math.PI) / 180, (live.pitch * Math.PI) / 180];
  // How far it is along the look, to the right of it, and over it.
  const level = to.x * Math.sin(turn) + to.y * Math.cos(turn);
  const right = to.x * Math.cos(turn) - to.y * Math.sin(turn);
  const ahead = level * Math.cos(up) + to.z * Math.sin(up);
  const over = to.z * Math.cos(up) - level * Math.sin(up);
  const sight = sightOf(live.fov, size);
  const middle = { x: size.width / 2, y: size.height / 2 };
  // Behind the back its side still tells where to turn.
  return {
    left: middle.x + (right / (Math.max(1, Math.abs(ahead)) * sight.x)) * middle.x,
    top: middle.y - (over / (Math.max(0.1, ahead) * sight.y)) * middle.y,
    ahead: ahead > 0,
  };
}

export function worldMarks(things: readonly GoalThing[], live: Live, size: PictureSize): WorldMark[] {
  const eyes = { ...live.at, z: live.at.z + live.eyes };
  const marks: WorldMark[] = [];
  for (const { key, sign, main, verb, at } of things) {
    const far = distance(eyes, at);
    if (far < NEAREST || far > FURTHEST) continue;
    const { left, top, ahead } = onScreen(live, at, size);
    const inside = (value: number, whole: number) =>
      Math.min((whole / 2) * (1 + EDGE), Math.max((whole / 2) * (1 - EDGE), value));
    const [x, y] = [inside(left, size.width), inside(top, size.height)];
    marks.push({
      key,
      sign,
      main,
      text: `${verb}, ${metres(far)} m`,
      left: x,
      top: y,
      aside: !ahead || x !== left || y !== top,
      scale: Math.max(LEAST, 1 - far / FURTHEST),
    });
  }
  return marks;
}
