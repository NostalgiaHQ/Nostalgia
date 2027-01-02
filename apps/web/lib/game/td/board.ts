// The map from above for building (design/tower-defence.html, M1): the map's own picture with its squares, the puddles, the
// way the creatures take, and everything on it. The tablet shows it small and the build screen large, with the same pen.
// One canvas, since there can be a hundred turrets; the numbers are worked out here, so they are unit tested.
import type { RadarPlacement } from "@nostalgia/protocol/radar";
import {
  CELL,
  type Cell,
  fieldOf,
  HIGH,
  LOW,
  NOTHING,
  type Plan,
  POWERS,
  puddleCells,
  route,
  type TurretKind,
  UPGRADES,
} from "@nostalgia/protocol/towerDefence";
import { coverage, squareUnder, turretOn, whyNot } from "./build";
import { creatureAt, isFloorKind, type Place, SQUARE, type Td } from "./feed";
import { colourOf, CRATE, CRYSTAL, halfOf, PORTAL, TURRET_COLOURS } from "./radarMarks";

/** The squares a board shows, from its top left one. */
export type Box = { col: number; row: number; cols: number; rows: number };

/** All the floor there is, with a square of wall round it. */
export function boardBox(td: Td): Box {
  const { cols = 1, squares = [] } = td.plan ?? {};
  const floor = squares.flatMap((square, at) =>
    square === SQUARE.wall || square === SQUARE.air ? [] : [[at % cols, Math.floor(at / cols)]],
  );
  if (!floor.length) return { col: 0, row: 0, cols: 1, rows: 1 };
  const [x, y] = [floor.map(([c]) => c!), floor.map(([, r]) => r!)];
  const [col, row] = [Math.min(...x) - 1, Math.min(...y) - 1];
  return { col, row, cols: Math.max(...x) + 2 - col, rows: Math.max(...y) + 2 - row };
}

/** How a box fits a canvas of this size: pixels a square, and what is left over on each side. */
export function fitBox(box: Box, width: number, height: number): { size: number; left: number; top: number } {
  const size = Math.min(width / box.cols, height / box.rows);
  return { size, left: (width - size * box.cols) / 2, top: (height - size * box.rows) / 2 };
}

/** The square under a point of that canvas; null off the board. */
export function squareAt(box: Box, width: number, height: number, x: number, y: number): Cell | null {
  const { size, left, top } = fitBox(box, width, height);
  const [col, row] = [Math.floor((x - left) / size), Math.floor((y - top) / size)];
  return col < 0 || row < 0 || col >= box.cols || row >= box.rows ? null : [box.col + col, box.row + row];
}

/** The plan as the shared rules read it, with the portal and the crystal back on it. */
function planOf(td: Td): { plan: Plan; start: number } | null {
  const [portal, crystal] = [squareUnder(td, td.portal), squareUnder(td, td.crystal)];
  if (!td.plan || !portal || !crystal) return null;
  const { cols, rows, squares } = td.plan;
  const marks = squares.map((square) => "#-.+_"[square] ?? "#");
  marks[crystal[1] * cols + crystal[0]] = "E";
  const lines = Array.from({ length: rows }, (_, row) => marks.slice(row * cols, (row + 1) * cols).join(""));
  return { plan: { name: "", cols, rows, lines }, start: portal[1] * cols + portal[0] };
}

/** The squares a small creature walks from the portal to the crystal, given the turrets there are. */
export function wayOf(td: Td): Cell[] {
  const found = planOf(td);
  if (!found) return [];
  const { plan, start } = found;
  const standing = new Uint8Array(plan.cols * plan.rows).fill(NOTHING);
  for (const { col, row, level } of td.turrets)
    standing[row * plan.cols + col] = level >= UPGRADES.rampart ? HIGH : LOW;
  const walker = { size: 1, leaps: false } as const;
  return route(plan, standing, walker, fieldOf(plan, standing, walker), start).squares.map((at) => [
    at % plan.cols,
    Math.floor(at / plan.cols),
  ]);
}

export type BoardLook = {
  /** The map's own picture, once it has loaded, and where it lies. */
  picture: { image: CanvasImageSource; placement: RadarPlacement } | null;
  way: readonly Cell[];
  /** The player: where, and which way they look, in degrees. */
  me: (Place & { yaw: number }) | null;
  /** The square pointed at, and the turret that would stand there. */
  hover: Cell | null;
  pick: TurretKind;
  now: number;
  /** Small, on the tablet: no squares and no levels. */
  small: boolean;
};

const CAN = "#5cf0b8";
const CANNOT = "#ff6a5a";

/** Draws the board on a canvas of this size. */
export function drawBoard(pen: CanvasRenderingContext2D, td: Td, width: number, height: number, look: BoardLook): void {
  const box = boardBox(td);
  const { size, left, top } = fitBox(box, width, height);
  const dot = 1 / size;
  const at = ({ x, y }: Place) => [(x - td.corner.x) / CELL, (td.corner.y - y) / CELL] as const;
  pen.save();
  pen.translate(left, top);
  pen.scale(size, size);
  pen.beginPath();
  pen.rect(0, 0, box.cols, box.rows);
  pen.clip();
  pen.translate(-box.col, -box.row);
  if (look.picture) {
    const { left: x, top: y, unitsPerPixel, width: w, height: h } = look.picture.placement;
    const [col, row] = at({ x, y });
    pen.drawImage(look.picture.image, col, row, (w * unitsPerPixel) / CELL, (h * unitsPerPixel) / CELL);
  }
  drawGround(pen, td, look);
  drawWay(pen, look.way);
  for (const { kind, level, col, row, mine } of td.turrets) {
    pen.fillStyle = "rgb(18 20 26 / 92%)";
    pen.strokeStyle = mine ? "#fff" : "rgb(255 255 255 / 45%)";
    pen.lineWidth = 0.08;
    pen.beginPath();
    pen.roundRect(col + 0.06, row + 0.06, 0.88, 0.88, level >= UPGRADES.rampart ? 0.02 : 0.24);
    pen.fill();
    pen.stroke();
    drawGlyph(pen, kind, col + 0.5, row + 0.5);
    if (!look.small) drawLevel(pen, level, col + 0.95, row + 0.06);
  }
  drawEnds(pen, at(td.portal), at(td.crystal));
  if (td.crate) {
    const [col, row] = td.crate.cell;
    pen.fillStyle = CRATE;
    pen.strokeStyle = "#fff";
    pen.lineWidth = 0.14;
    pen.beginPath();
    pen.rect(col + 0.1, row + 0.1, 0.8, 0.8);
    pen.fill();
    pen.stroke();
  }
  for (const creature of Object.values(td.creatures)) {
    const [x, y] = at(creatureAt(creature, look.now));
    pen.globalAlpha = creature.powers & POWERS.faint ? 0.5 : 1;
    pen.fillStyle = colourOf(creature.powers);
    pen.strokeStyle = "rgb(8 10 12 / 80%)";
    pen.lineWidth = dot * 1.5;
    pen.beginPath();
    pen.arc(x, y, halfOf(creature.kind) * 0.13, 0, Math.PI * 2);
    pen.fill();
    pen.stroke();
    pen.globalAlpha = 1;
  }
  if (look.me) drawMe(pen, at(look.me), look.me.yaw, look.small ? 1.5 : 0.8);
  if (look.hover) drawHover(pen, td, look.hover, look.pick);
  pen.restore();
}

function drawGround(pen: CanvasRenderingContext2D, td: Td, { small }: BoardLook): void {
  const { cols, squares } = td.plan ?? { cols: 1, squares: [] };
  squares.forEach((square, i) => {
    const [col, row] = [i % cols, Math.floor(i / cols)];
    if (square === SQUARE.open || square === SQUARE.place) return;
    pen.fillStyle = !isFloorKind(square) ? "rgb(8 10 15 / 62%)" : "rgb(0 0 0 / 30%)";
    // A hair over its square, so no seams show between walls.
    pen.fillRect(col, row, 1.02, 1.02);
  });
  for (const puddle of td.puddles) {
    const cells = puddleCells(puddle);
    const [[c, r], [c2, r2]] = [cells[0]!, cells.at(-1)!];
    pen.fillStyle = "rgb(70 160 220 / 72%)";
    pen.strokeStyle = "#bfe6ff";
    pen.lineWidth = 0.07;
    pen.beginPath();
    pen.ellipse(
      (c + c2 + 1) / 2,
      (r + r2 + 1) / 2,
      (c2 - c + 1) / 2 - 0.05,
      (r2 - r + 1) / 2 - 0.05,
      0,
      0,
      Math.PI * 2,
    );
    pen.fill();
    pen.stroke();
  }
  if (small) return;
  pen.strokeStyle = "rgb(255 255 255 / 26%)";
  pen.lineWidth = 0.03;
  pen.beginPath();
  squares.forEach((square, i) => {
    if (isFloorKind(square) || square === SQUARE.place) pen.rect(i % cols, Math.floor(i / cols), 1, 1);
  });
  pen.stroke();
}

function drawWay(pen: CanvasRenderingContext2D, way: readonly Cell[]): void {
  if (way.length < 2) return;
  pen.strokeStyle = PORTAL;
  pen.lineWidth = 0.26;
  pen.lineJoin = "round";
  pen.setLineDash([0.6, 0.5]);
  pen.beginPath();
  for (const [col, row] of way) pen.lineTo(col + 0.5, row + 0.5);
  pen.stroke();
  pen.setLineDash([]);
}

// A turret's sign: a barrel for the gun, a wide one for the cannon, a flake for the frost, a bolt for the coil,
// two rails and a flame.
const BOLT = [
  [0.12, -0.34],
  [-0.14, 0.02],
  [0.14, -0.02],
  [-0.12, 0.34],
] as const;
function drawGlyph(pen: CanvasRenderingContext2D, kind: TurretKind, x: number, y: number): void {
  pen.fillStyle = pen.strokeStyle = TURRET_COLOURS[kind];
  pen.beginPath();
  if (kind === "gun") {
    pen.arc(x, y, 0.2, 0, Math.PI * 2);
    pen.rect(x, y - 0.06, 0.36, 0.12);
    pen.fill();
  } else if (kind === "cannon") {
    pen.rect(x - 0.25, y - 0.24, 0.42, 0.48);
    pen.rect(x, y - 0.12, 0.36, 0.24);
    pen.fill();
  } else if (kind === "coil") {
    pen.lineWidth = 0.11;
    for (const [px, py] of BOLT) pen.lineTo(x + px, y + py);
    pen.stroke();
  } else if (kind === "rail") {
    pen.rect(x - 0.34, y - 0.15, 0.7, 0.09);
    pen.rect(x - 0.34, y + 0.06, 0.7, 0.09);
    pen.rect(x - 0.34, y - 0.2, 0.2, 0.4);
    pen.fill();
  } else if (kind === "flamer") {
    pen.moveTo(x, y - 0.34);
    pen.quadraticCurveTo(x + 0.34, y + 0.06, x, y + 0.32);
    pen.quadraticCurveTo(x - 0.34, y + 0.06, x, y - 0.34);
    pen.fill();
  } else {
    pen.lineWidth = 0.11;
    for (const angle of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
      const [dx, dy] = [Math.cos(angle) * 0.3, Math.sin(angle) * 0.3];
      pen.moveTo(x - dx, y - dy);
      pen.lineTo(x + dx, y + dy);
    }
    pen.stroke();
  }
}

function drawLevel(pen: CanvasRenderingContext2D, level: number, x: number, y: number): void {
  pen.fillStyle = "#ffd27a";
  pen.beginPath();
  pen.arc(x, y, 0.28, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#241a05";
  pen.font = "800 0.42px system-ui";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(String(level), x, y + 0.02);
}

function drawEnds(
  pen: CanvasRenderingContext2D,
  portal: readonly [number, number],
  crystal: readonly [number, number],
): void {
  pen.strokeStyle = PORTAL;
  pen.fillStyle = "rgb(70 30 130 / 80%)";
  pen.lineWidth = 0.3;
  pen.beginPath();
  pen.arc(portal[0], portal[1], 1, 0, Math.PI * 2);
  pen.fill();
  pen.stroke();
  const [x, y] = crystal;
  pen.fillStyle = CRYSTAL;
  pen.strokeStyle = "#fff";
  pen.lineWidth = 0.12;
  pen.beginPath();
  pen.moveTo(x, y - 1.5);
  pen.lineTo(x + 1, y);
  pen.lineTo(x, y + 1.5);
  pen.lineTo(x - 1, y);
  pen.closePath();
  pen.fill();
  pen.stroke();
}

function drawMe(pen: CanvasRenderingContext2D, [x, y]: readonly [number, number], yaw: number, size: number): void {
  pen.save();
  pen.translate(x, y);
  pen.rotate((-yaw * Math.PI) / 180);
  pen.fillStyle = "#fff";
  pen.strokeStyle = "#0b0d11";
  pen.lineWidth = 0.14 * size;
  pen.beginPath();
  pen.moveTo(size, 0);
  pen.lineTo(-0.65 * size, 0.62 * size);
  pen.lineTo(-0.3 * size, 0);
  pen.lineTo(-0.65 * size, -0.62 * size);
  pen.closePath();
  pen.stroke();
  pen.fill();
  pen.restore();
}

function drawHover(pen: CanvasRenderingContext2D, td: Td, cell: Cell, pick: TurretKind): void {
  const turret = turretOn(td, cell);
  const colour = turret || !whyNot(td, cell) ? CAN : CANNOT;
  if (colour === CAN) {
    const edge = coverage(td, cell, turret?.kind ?? pick, turret?.level ?? 1);
    pen.beginPath();
    for (const { x, y } of edge) pen.lineTo((x - td.corner.x) / CELL, (td.corner.y - y) / CELL);
    pen.closePath();
    pen.fillStyle = "rgb(92 240 184 / 16%)";
    pen.strokeStyle = CAN;
    pen.lineWidth = 0.1;
    pen.fill();
    pen.stroke();
  }
  const [col, row] = cell;
  pen.globalAlpha = turret ? 0.25 : 0.5;
  pen.fillStyle = colour;
  pen.fillRect(col, row, 1, 1);
  pen.globalAlpha = 1;
  pen.strokeStyle = "#fff";
  pen.lineWidth = 0.1;
  pen.strokeRect(col, row, 1, 1);
  if (!turret && colour === CAN) drawGlyph(pen, pick, col + 0.5, row + 0.5);
}
