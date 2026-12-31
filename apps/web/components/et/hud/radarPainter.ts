// Puts the round map on its canvas: the player's own picture of the map turned under them, the signs on it, and at the
// ring what lies beyond. Everything is in the HUD's own pixels from the middle of the map; what looks the same each time
// (a sign, a letter, the ring) is drawn once and kept.
import type { Sign } from "@/lib/et/hud/art";
import type { Side } from "@/lib/et/hud/classes";
import type { MapThing, RadarDot, RadarFrame, RimPoint } from "@/lib/et/hud/view";
import { trace } from "../drawings/parts";
import { SIGN_DRAWINGS } from "../drawings/signs";
import type { Inks } from "./inks";

/** The map's radius inside its ring, and the room around it that the points and the letters need. */
export const RADIUS = 74;
const ROOM = 18;
const SHADE = 0.5;
export const RADAR_SIDE = (RADIUS + ROOM) * 2;

type Pen = CanvasRenderingContext2D;
interface Stamp {
  picture: HTMLCanvasElement;
  side: number;
}

const TAU = Math.PI * 2;
const circle = (pen: Pen, x: number, y: number, radius: number) => {
  pen.beginPath();
  pen.arc(x, y, radius, 0, TAU);
};

/** ratio: the screen's pixels for one of the HUD's. */
export function radarPainter(pen: Pen, inks: Inks, ratio: number) {
  const stamps = new Map<string, Stamp>();
  const colourOf = (side: Side) => (side === "axis" ? inks.axis : inks.ally);

  /** A square drawing kept under its name; `draw` has its middle at 0, 0. */
  function stamp(name: string, side: number, draw: (pen: Pen) => void): Stamp {
    const known = stamps.get(name);
    if (known) return known;
    const picture = document.createElement("canvas");
    picture.width = picture.height = Math.max(1, Math.ceil(side * ratio));
    const own = picture.getContext("2d");
    if (own) {
      own.setTransform(ratio, 0, 0, ratio, picture.width / 2, picture.height / 2);
      draw(own);
    }
    const made = { picture, side: picture.width / ratio };
    stamps.set(name, made);
    return made;
  }
  function put({ picture, side }: Stamp, x: number, y: number, alpha = 1): void {
    pen.globalAlpha = alpha;
    pen.drawImage(picture, x - side / 2, y - side / 2, side, side);
    pen.globalAlpha = 1;
  }

  const inkSign = (own: Pen, sign: Sign, size: number, colour: string) => {
    own.save();
    own.fillStyle = own.strokeStyle = colour;
    own.scale(size / 24, size / 24);
    own.translate(-12, -12);
    trace(own, SIGN_DRAWINGS[sign]);
    own.restore();
  };
  /** A sign alone, with a dark edge that keeps it readable over a light map. */
  function sign(name: Sign, size: number, colour: string): Stamp {
    return stamp(`${name} ${size} ${colour}`, size + 10, (own) => {
      const bare = stamp(`bare ${name} ${size} ${colour}`, size + 10, (inner) => inkSign(inner, name, size, colour));
      for (const [blur, share] of [
        [1.5, 1],
        [1.5, 1],
        [3, 0.8],
      ] as const) {
        own.shadowColor = inks.deep(share);
        own.shadowBlur = blur * ratio;
        own.drawImage(bare.picture, -bare.side / 2, -bare.side / 2, bare.side, bare.side);
      }
    });
  }
  const PLATES = {
    now: { side: 19, sign: 13, round: 4 },
    later: { side: 17, sign: 12, round: 4 },
    asks: { side: 19, sign: 13, round: 9.5 },
  } as const;
  /** A sign on a small plate: amber for what is to do now, dark for the others. */
  function plate(kind: keyof typeof PLATES, name: Sign): Stamp {
    const look = PLATES[kind];
    return stamp(`${kind} ${name}`, look.side + 4, (own) => {
      own.beginPath();
      own.roundRect(-look.side / 2, -look.side / 2, look.side, look.side, look.round);
      own.fillStyle = kind === "later" ? inks.deep(0.88) : inks.accent;
      own.fill();
      if (kind === "later") {
        own.strokeStyle = inks.ink;
        own.globalAlpha = 0.55;
        own.lineWidth = 1;
        own.beginPath();
        own.roundRect(-look.side / 2 - 0.5, -look.side / 2 - 0.5, look.side + 1, look.side + 1, look.round + 0.5);
        own.stroke();
        own.globalAlpha = 1;
      }
      inkSign(own, name, look.sign, kind === "later" ? inks.ink : inks.deep());
    });
  }

  const ring = () =>
    stamp("ring", RADAR_SIDE, (own) => {
      // Its shadow falls outside only: the map is not darkened by it.
      own.save();
      own.beginPath();
      own.rect(-RADAR_SIDE, -RADAR_SIDE, RADAR_SIDE * 2, RADAR_SIDE * 2);
      own.arc(0, 0, RADIUS, 0, TAU, true);
      own.clip();
      own.shadowColor = inks.deep(0.6);
      own.shadowBlur = 12 * ratio;
      own.shadowOffsetY = 2 * ratio;
      circle(own, 0, 0, RADIUS + 1);
      own.fillStyle = inks.deep();
      own.fill();
      own.restore();
      own.lineWidth = 2;
      own.strokeStyle = inks.deep(0.75);
      circle(own, 0, 0, RADIUS + 3.5);
      own.stroke();
      own.lineWidth = 2.5;
      own.strokeStyle = inks.soft;
      circle(own, 0, 0, RADIUS + 1.25);
      own.stroke();
    });

  /** Somebody: a dot of the own side, a diamond of the enemy's, with a small point where they look. */
  function person(kind: "friend" | "foe", colour: string): Stamp {
    return stamp(`${kind} ${colour}`, 16, (own) => {
      own.fillStyle = inks.deep(0.85);
      const shape = (more: number) => {
        own.beginPath();
        if (kind === "friend") return own.arc(0, 0, 4 + more, 0, TAU);
        const half = 7 + more * 1.4;
        own.moveTo(0, -half);
        own.lineTo(half, 0);
        own.lineTo(0, half);
        own.lineTo(-half, 0);
        own.closePath();
      };
      shape(1.5);
      own.fill();
      own.fillStyle = colour;
      shape(0);
      own.fill();
    });
  }
  /** The medics' sign, its cross as dark as its edge. */
  const wounded = (colour: string): Stamp =>
    stamp(`wounded ${colour}`, 20, (own) => {
      circle(own, 0, 0, 7);
      own.fillStyle = inks.deep();
      own.fill();
      inkSign(own, "medic", 13, colour);
    });
  function nose(colour: string, reach: number): Stamp {
    return stamp(`nose ${colour} ${reach}`, 26, (own) => {
      own.beginPath();
      own.moveTo(0, -reach - 3.6);
      own.lineTo(3, -reach);
      own.lineTo(-3, -reach);
      own.closePath();
      own.lineWidth = 2.6;
      own.lineJoin = "round";
      own.strokeStyle = inks.deep(0.85);
      own.stroke();
      own.fillStyle = colour;
      own.fill();
    });
  }
  function turnedPut(what: Stamp, x: number, y: number, turn: number, alpha = 1): void {
    pen.save();
    pen.translate(x, y);
    pen.rotate((turn * Math.PI) / 180);
    put(what, 0, 0, alpha);
    pen.restore();
  }
  function somebody(thing: Extract<MapThing, { kind: "friend" | "foe" }>, x: number, y: number, turn: number | null) {
    const colour = colourOf(thing.side);
    if (thing.kind === "friend") {
      if (thing.calls) return put(sign(thing.calls, 16, inks.accent), x, y);
      if (thing.wounded) return put(wounded(colour), x, y);
    }
    if (thing.carries) return put(sign("documents", 14, thing.kind === "friend" ? inks.accent : colour), x, y);
    if (turn !== null) turnedPut(nose(colour, thing.kind === "friend" ? 4.6 : 7.6), x, y, turn);
    put(person(thing.kind, colour), x, y);
    if (thing.kind !== "friend") return;
    if (thing.disguised) put(sign("disguise", 11, inks.ink), x, y);
    if (thing.picked) {
      circle(pen, x, y, 7);
      pen.lineWidth = 1.5;
      pen.strokeStyle = inks.accent;
      pen.stroke();
    }
  }
  function dot({ thing, x, y, turn }: RadarDot): void {
    const [left, top] = [x * RADIUS, y * RADIUS];
    switch (thing.kind) {
      case "friend":
      case "foe":
        return somebody(thing, left, top, turn);
      case "goal":
        return put(plate(thing.main ? "now" : "later", thing.sign), left, top);
      case "place":
        return put(sign(thing.sign, 12, inks.soft), left, top);
      case "mine":
        return put(sign("mine", 11, thing.own ? inks.soft : inks.low), left, top);
      case "start":
        return put(sign("spawn", thing.yours ? 15 : 12, colourOf(thing.side)), left, top);
      case "request":
        return put(plate("asks", "artillery"), left, top, thing.share);
      case "shell":
        return put(sign("lost", 13, inks.low), left, top, thing.share);
    }
  }

  /** A point through the ring towards what lies beyond it. */
  const pointer = (kind: RimPoint["kind"], mates: string): Stamp =>
    stamp(`point ${kind} ${kind === "mate" ? mates : ""}`, RADAR_SIDE, (own) => {
      const look = { main: [0.95, 87, 2.5], later: [0.6, 82, 3.5], mate: [0.5, 79, 6] } as const;
      const [scale, out, edge] = look[kind];
      own.translate(-10 * scale, -out);
      own.scale(scale, scale);
      own.beginPath();
      if (kind === "mate") {
        own.arc(10, 10, 8, 0, TAU);
      } else {
        own.moveTo(10, 1);
        own.lineTo(18.5, 18);
        own.lineTo(1.5, 18);
        own.closePath();
      }
      own.lineJoin = "round";
      own.lineWidth = edge;
      own.strokeStyle = inks.deep();
      own.stroke();
      own.fillStyle = { main: inks.accent, later: inks.ink, mate: mates }[kind];
      own.fill();
    });
  const letter = (text: string): Stamp =>
    stamp(`letter ${text}`, 18, (own) => {
      const north = text === "N";
      circle(own, 0, 0, 8.5);
      own.fillStyle = north ? inks.ink : inks.deep();
      own.fill();
      own.fillStyle = north ? inks.deep() : inks.ink;
      own.font = `700 11px ${inks.figures}`;
      own.textAlign = "center";
      own.textBaseline = "middle";
      own.fillText(text, 0, 0.7);
    });

  /** `picture`: of the map; null: there is none. `side`: whose mates the dots at the ring are. */
  return function paint(frame: RadarFrame, picture: CanvasImageSource | null, side: Side): void {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height);
    pen.setTransform(ratio, 0, 0, ratio, pen.canvas.width / 2, pen.canvas.height / 2);

    pen.save();
    circle(pen, 0, 0, RADIUS);
    pen.clip();
    pen.fillStyle = inks.deep(0.6);
    pen.fill();
    if (picture && frame.picture) {
      const { x, y, width, height, turn } = frame.picture;
      pen.translate(x * RADIUS, y * RADIUS);
      pen.rotate((turn * Math.PI) / 180);
      const [wide, high] = [width * RADIUS, height * RADIUS];
      pen.drawImage(picture, -wide / 2, -high / 2, wide, high);
      // The games' own maps are light paper: under a shade the signs and the dots stand out.
      pen.fillStyle = inks.deep(SHADE);
      pen.fillRect(-wide / 2, -high / 2, wide, high);
    }
    pen.restore();

    put(ring(), 0, 0);
    pen.save();
    circle(pen, 0, 0, RADIUS + 1);
    pen.clip();
    for (const one of frame.dots) dot(one);
    pen.restore();
    put(sign("me", 16, inks.ink), 0, 0);

    for (const { letter: text, turn, hidden } of frame.winds) {
      if (hidden) continue;
      const at = (turn * Math.PI) / 180;
      put(letter(text), Math.sin(at) * RADIUS, -Math.cos(at) * RADIUS);
    }
    for (const { kind, turn, strength } of frame.rim) turnedPut(pointer(kind, colourOf(side)), 0, 0, turn, strength);
  };
}
export type PaintRadar = ReturnType<typeof radarPainter>;
