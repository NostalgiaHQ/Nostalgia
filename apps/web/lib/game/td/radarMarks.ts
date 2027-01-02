// What Tower Defence puts on the radar, over the map from above: the turrets, the creatures, the portal they come out of
// and the crystal they walk to. Worked out here as plain marks and drawn on one canvas, since there can be over a hundred.
import { CELL, CREATURES, type CreatureKind, POWERS, type TurretKind } from "@nostalgia/protocol/towerDefence";
import type { View } from "../engine/view";
import { RADAR_SIDE, type RadarRim, radarScale, radarSpot } from "../match/radar";
import { creatureAt, type Place, type Td } from "./feed";

export type TdMark = {
  shape: "turret" | "creature" | "portal" | "crystal" | "crate";
  /** Pixels from the radar's centre, right and down. */
  x: number;
  y: number;
  /** From its middle to its side, in pixels. */
  size: number;
  colour: string;
  /** From 0 to 1. */
  strength: number;
  /** Turned this far, clockwise, in radians: turrets lie square on the map. */
  turn: number;
};

/** As the turrets' shots look in the game: brass, fire, ice, lightning, a green ray and flames. */
export const TURRET_COLOURS: Record<TurretKind, string> = {
  gun: "#ffd75a",
  cannon: "#ff9a3d",
  frost: "#6fc8ff",
  coil: "#c79bff",
  rail: "#7dffc4",
  flamer: "#ff6a3c",
};
const CREATURE = "#ff4b3e";
const ARMOURED = "#ffc23c";
const LEAPING = "#62f06e";
export const PORTAL = "#c08cff";
export const CRYSTAL = "#5ff0e6";
export const CRATE = "#ff8a3c";

/** Half a creature's mark on a radar of RADAR_SIDE: the more lives it takes, the larger, and a boss largest. */
export const halfOf = (kind: CreatureKind) => ({ 1: 2.5, 2: 3, 3: 3.8 })[CREATURES[kind].lives] ?? 5.5;

export const colourOf = (powers: number) =>
  powers & POWERS.shine ? ARMOURED : powers & POWERS.leap ? LEAPING : CREATURE;

/** The marks for a camera at `view` on a radar `side` pixels wide, in the order they are drawn: creatures on top, and the crate over all. */
export function tdMarks(td: Td, view: View, side: number, rim: RadarRim, now: number): TdMark[] {
  const { reach, perUnit } = radarScale(side);
  const grow = side / RADAR_SIDE;
  const turn = ((view.yaw - 90) * Math.PI) / 180;
  const spot = (place: Place) => {
    const { x, y, edge } = radarSpot(view, { ...place, z: view.z }, rim);
    return { x: x * reach, y: y * reach, edge };
  };
  const marks: TdMark[] = [];
  for (const { kind, level, col, row } of td.turrets) {
    const { x, y, edge } = spot({ x: td.corner.x + (col + 0.5) * CELL, y: td.corner.y - (row + 0.5) * CELL });
    // What is out of reach is no help on the rim: there would be a wall of them.
    if (edge) continue;
    const size = Math.max(1.5 * grow, (CELL / 2) * perUnit * 0.86);
    marks.push({ shape: "turret", x, y, size, colour: TURRET_COLOURS[kind], strength: 0.6 + level * 0.04, turn });
  }
  for (const [shape, place, colour] of [
    ["portal", td.portal, PORTAL],
    ["crystal", td.crystal, CRYSTAL],
  ] as const) {
    const { x, y, edge } = spot(place);
    marks.push({ shape, x, y, size: 4.5 * grow, colour, strength: edge ? 0.7 : 1, turn: 0 });
  }
  for (const creature of Object.values(td.creatures)) {
    const { x, y, edge } = spot(creatureAt(creature, now));
    // A faint one is as hard to see here as it is on the way.
    const strength = (creature.powers & POWERS.faint ? 0.45 : 1) * (edge ? 0.6 : 1);
    const size = halfOf(creature.kind) * grow * (edge ? 0.8 : 1);
    marks.push({ shape: "creature", x, y, size, colour: colourOf(creature.powers), strength, turn: 0 });
  }
  if (td.crate) {
    const [col, row] = td.crate.cell;
    const { x, y } = spot({ x: td.corner.x + (col + 0.5) * CELL, y: td.corner.y - (row + 0.5) * CELL });
    marks.push({ shape: "crate", x, y, size: 4 * grow, colour: CRATE, strength: 1, turn: 0 });
  }
  return marks;
}

type Pen = Pick<
  CanvasRenderingContext2D,
  | "save"
  | "restore"
  | "translate"
  | "rotate"
  | "beginPath"
  | "closePath"
  | "moveTo"
  | "lineTo"
  | "arc"
  | "rect"
  | "fill"
  | "stroke"
  | "fillStyle"
  | "strokeStyle"
  | "lineWidth"
  | "globalAlpha"
>;

const OUTLINE = "rgb(8 10 12 / 80%)";

/** Draws the marks with the pen's middle at the radar's. */
export function drawMarks(pen: Pen, marks: readonly TdMark[], grow: number): void {
  for (const { shape, x, y, size, colour, strength, turn } of marks) {
    pen.save();
    pen.globalAlpha = strength;
    pen.translate(x, y);
    pen.rotate(turn);
    pen.fillStyle = colour;
    pen.strokeStyle = OUTLINE;
    pen.lineWidth = grow;
    pen.beginPath();
    if (shape === "turret" || shape === "crate") pen.rect(-size, -size, size * 2, size * 2);
    else if (shape === "crystal") {
      pen.moveTo(0, -size * 1.35);
      pen.lineTo(size * 0.85, 0);
      pen.lineTo(0, size * 1.35);
      pen.lineTo(-size * 0.85, 0);
      pen.closePath();
    } else pen.arc(0, 0, size, 0, Math.PI * 2);
    if (shape === "portal") {
      // A ring, so that it isn't taken for a creature.
      pen.strokeStyle = colour;
      pen.lineWidth = 2 * grow;
      pen.stroke();
    } else {
      pen.fill();
      // Ringed in white, so that it isn't taken for a turret.
      if (shape === "crate") [pen.strokeStyle, pen.lineWidth] = ["#fff", 1.5 * grow];
      pen.stroke();
    }
    pen.restore();
  }
}
