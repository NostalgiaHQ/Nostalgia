import { describe, expect, it } from "vitest";
import type { Face, Level } from "../level";
import type { Vec3 } from "../vector";
import { choose, clearance, sharing, view, wanted } from "./choose";
import type { Collision } from "./collision";
import { look, posterFace, POSTER } from "./eyeView";
import { FEET, reachable, starts } from "./reach";
import { framePoint, frames, plainWall, walls } from "./walls";

type Block = { mins: Vec3; maxs: Vec3 };

/** Whether the line between two points goes through a block. */
function crosses(a: Vec3, b: Vec3, { mins, maxs }: Block): boolean {
  let [enter, leave] = [0, 1];
  for (let k = 0; k < 3; k++) {
    const way = b[k]! - a[k]!;
    if (!way) {
      if (a[k]! <= mins[k]! || a[k]! >= maxs[k]!) return false;
      continue;
    }
    const [near, far] = [(mins[k]! - a[k]!) / way, (maxs[k]! - a[k]!) / way];
    enter = Math.max(enter, Math.min(near, far));
    leave = Math.min(leave, Math.max(near, far));
  }
  return enter < leave;
}

/** A box of air, 0 to `size`, with blocks in it, as the map's collision trees would answer for it. */
function room(size: Vec3, blocks: Block[] = []): Collision {
  const within = (p: Vec3, box: Block, pad: Vec3) =>
    p.every((value, k) => value > box.mins[k]! - pad[k]! && value < box.maxs[k]! + pad[k]!);
  const clear = (p: Vec3, pad: Vec3 = [0, 0, 0]) =>
    p.every((value, k) => value - pad[k]! >= 0 && value + pad[k]! <= size[k]!) &&
    !blocks.some((block) => within(p, block, pad));
  return {
    mins: [-16, -16, -16],
    maxs: size,
    parts: [],
    climbs: [],
    stuck: (p) => !clear(p, [16, 16, FEET]),
    clear: (p) => clear(p),
    sees: (a, b) => clear(a) && clear(b) && !blocks.some((block) => crosses(a, b, block)),
  };
}

/** An upright wall facing east (yaw 0) at `x`, from `y0` to `y1` and `z0` to `z1`. */
const wall = (x: number, y0: number, y1: number, z0: number, z1: number, texture = "sandwall"): Face => ({
  points: [
    [x, y0, z0],
    [x, y0, z1],
    [x, y1, z1],
    [x, y1, z0],
  ],
  normal: [1, 0, 0],
  texture,
  axes: { s: [0, 1, 0, 0], t: [0, 0, -1, 0] },
  light: null,
});

const size: Vec3 = [1024, 1024, 512];
const level = (faces: Face[]): Level => ({
  faces,
  lighting: new Uint8Array(0),
  entities: [{ classname: "worldspawn" }, { classname: "info_player_start", origin: "512 512 40" }],
});

describe("where a player gets to", () => {
  const top = (places: Vec3[]) => Math.max(...places.map((p) => p[2] - FEET));

  it("walks the floor from the map's starts", () => {
    const places = reachable(room(size), starts(level([]).entities));
    expect(places.length).toBeGreaterThan(700);
    expect(top(places)).toBeLessThan(2);
  });

  it("jumps onto a crate, but not onto a wall", () => {
    const crate = { mins: [256, 256, 0], maxs: [384, 384, 56] } as const;
    const block = { mins: [640, 640, 0], maxs: [768, 768, 120] } as const;
    expect(top(reachable(room(size, [crate]), [[512, 512, 40]]))).toBeCloseTo(56, -1);
    expect(top(reachable(room(size, [block]), [[512, 512, 40]]))).toBeLessThan(2);
  });

  it("jumps over a gap between two ledges", () => {
    const steps: Block[] = [
      { mins: [200, 0, 0], maxs: [300, 1024, 56] },
      { mins: [300, 0, 0], maxs: [420, 1024, 110] },
      { mins: [520, 0, 0], maxs: [640, 1024, 110] },
    ];
    const far = reachable(room(size, steps), [[100, 512, 40]]).filter((p) => p[0] > 540 && p[0] < 620);
    expect(top(far)).toBeGreaterThan(105);
  });

  it("climbs a ladder", () => {
    const ledge = { mins: [0, 0, 0], maxs: [256, 1024, 240] } as const;
    const ladder = { mins: [256, 480, 0], maxs: [260, 544, 260] } as const;
    expect(top(reachable({ ...room(size, [ledge]), climbs: [ladder] }, [[512, 512, 40]]))).toBeGreaterThan(230);
  });
});

describe("the walls with room for a poster", () => {
  it("joins the pieces the compiler cut a wall into, and stays off its edges", () => {
    const found = walls([wall(0, 0, 200, 0, 400), wall(0, 200, 512, 0, 400)]);
    expect(found).toHaveLength(1);
    const fits = frames(found[0]!, room(size));
    expect(fits.length).toBeGreaterThan(0);
    for (const frame of fits) {
      const [left, right] = [framePoint(frame, -1, -1, 0), framePoint(frame, 1, 1, 0)];
      expect(Math.min(left[1], right[1])).toBeGreaterThanOrEqual(16);
      expect(Math.max(left[1], right[1])).toBeLessThanOrEqual(496);
      expect(right[2]).toBeLessThanOrEqual(384);
      expect(frame.centre[0]).toBeCloseTo(0, 6);
    }
  });

  it("leaves windows, doors, water, skies and fences alone", () => {
    for (const texture of ["{fence", "!water", "glass_dark", "wndw02", "sky", "out_door1", "+0button"]) {
      expect(plainWall(texture), texture).toBe(false);
    }
    for (const texture of ["sandwall", "-0brick", "cstrike_wall3"]) expect(plainWall(texture), texture).toBe(true);
    const across = walls([wall(0, 0, 512, 0, 160), wall(0, 0, 512, 160, 240, "glass_dark"), wall(0, 0, 512, 240, 400)]);
    for (const { centre, height } of frames(across[0]!, room(size))) {
      expect(centre[2] + height / 2 <= 160 || centre[2] - height / 2 >= 240).toBe(true);
    }
  });

  it("centres a frame over a door, and over one in a corner with wall on one side only", () => {
    const beside = [wall(0, 0, 100, 0, 160), wall(0, 300, 1000, 0, 160), wall(0, 0, 1000, 160, 400)];
    const corner = [wall(0, 200, 1000, 0, 160), wall(0, 0, 1000, 160, 400)];
    for (const [faces, middle] of [
      [beside, 200],
      [corner, 100],
    ] as const) {
      const over = frames(walls(faces)[0]!, room(size)).filter((frame) => frame.middle === "opening");
      expect(over.length).toBeGreaterThan(0);
      for (const { centre, height } of over) {
        expect(Math.abs(centre[1] - middle)).toBeLessThanOrEqual(4);
        expect(centre[2] - height / 2).toBeGreaterThanOrEqual(176);
      }
    }
  });

  it("takes a wall we put back for a plain one", () => {
    const [painted] = walls([wall(0, 0, 512, 0, 400, "cssandwallgh1a")]);
    expect(painted?.textures).toEqual(["-0cssandwall"]);
    expect(frames(painted!, room(size)).length).toBeGreaterThan(0);
  });

  it("keeps away from the map's own signs", () => {
    const signed = walls([
      wall(0, 0, 400, 0, 400),
      wall(0, 400, 600, 200, 300, "sign_of_shop"),
      wall(0, 600, 1000, 0, 400),
    ]);
    const plain = walls([wall(0, 0, 400, 0, 400), wall(0, 400, 600, 200, 300, "banner"), wall(0, 600, 1000, 0, 400)]);
    for (const found of [signed, plain]) {
      const beside = frames(found[0]!, room(size)).filter(
        ({ centre, width, height }) =>
          Math.abs(centre[1] - 500) < 100 + 96 + width / 2 - 1 && Math.abs(centre[2] - 250) < 50 + 96 + height / 2 - 1,
      );
      expect(beside).toEqual([]);
    }
  });

  it("leaves out a wall with something in front of it, or a moving part", () => {
    const pipe = { mins: [4, 0, 0], maxs: [20, 1024, 512] } as const;
    const found = walls([wall(0, 0, 512, 0, 400)])[0]!;
    expect(frames(found, room(size, [pipe]))).toEqual([]);
    expect(frames(found, { ...room(size), parts: [{ mins: [0, 0, 0], maxs: [8, 512, 400] }] })).toEqual([]);
  });
});

describe("choosing the walls", () => {
  const frame = { centre: [0, 512, 300], yaw: 0, width: 256, height: 128 } as const;

  it("measures how high a frame is over the highest place near it", () => {
    expect(clearance(frame, [[50, 512, FEET]])).toBe(236);
    expect(
      clearance(frame, [
        [50, 512, FEET],
        [60, 600, FEET + 100],
      ]),
    ).toBe(136);
    expect(clearance(frame, [[600, 512, FEET + 100]])).toBe(Infinity);
  });

  it("scores a frame seen from in front, near enough and without looking far up", () => {
    const far = view([700, 512, 40], frame);
    expect(far).toBeGreaterThan(0.5);
    expect(view([90, 512, 40], frame)).toBe(0); // right under it
    expect(view([20, 1000, 280], frame)).toBe(0); // edge on
    expect(view([9000, 512, 40], frame)).toBe(0);
    expect(view([-700, 512, 40], frame)).toBe(0); // behind the wall
  });

  it("gives a map one poster, and a large one two", () => {
    expect([100, 1000, 5000].map(wanted)).toEqual([1, 1, 2]);
  });

  it("hangs them high, out of reach and not in the same view", () => {
    const divider = { mins: [624, 0, 0], maxs: [648, 900, 512] } as const;
    const faces = [wall(0, 0, 1024, 0, 512), wall(648, 0, 900, 0, 512)];
    const { choices } = choose(level(faces), room(size, [divider]), 2);
    expect(choices.map((choice) => Math.round(choice.centre[0])).sort((a, b) => a - b)).toEqual([0, 648]);
    for (const choice of choices) expect(choice.clearance).toBeGreaterThanOrEqual(140);
    expect(sharing(choices[0]!, choices[1]!)).toBeLessThanOrEqual(0.3);
  });

  it("takes a high spot over a better seen one that is within reach", () => {
    // A wide wall low down, and a narrower one above it, both seen from all over the room.
    const { choices } = choose(level([wall(0, 0, 1024, 100, 512)]), room(size), 1);
    expect(choices[0]!.clearance).toBeGreaterThanOrEqual(140);
  });

  it("finds none on a map whose walls are too low", () => {
    const low: Vec3 = [1024, 1024, 128];
    expect(choose(level([wall(0, 0, 1024, 0, 128)]), room(low)).choices).toEqual([]);
  });
});

describe("the view from a player's eyes", () => {
  it("shows a poster the right way round, in front of its wall and behind what hides it", () => {
    // Four quarters: red and green above, blue and white below.
    const poster = {
      width: 2,
      height: 2,
      pixels: Uint8Array.of(0, 1, 2, 3),
      palette: Uint8Array.of(255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255),
    };
    const hung = { centre: [0, 0, 100], yaw: 0, width: 128, height: 64 } as const;
    const faces = [wall(0, -512, 512, -100, 300), posterFace(hung, poster)];
    const eye = { at: [200, 0, 100] as const, yaw: 180, pitch: 0 };
    const pixel = (faces: Face[], x: number, y: number) => {
      const { color } = look(level(faces), new Map([[POSTER, poster]]), eye, 100, 60);
      return [...color.subarray((y * 100 + x) * 3, (y * 100 + x) * 3 + 3)];
    };
    expect(pixel(faces, 45, 26)).toEqual([1, 0, 0]);
    expect(pixel(faces, 55, 26)).toEqual([0, 1, 0]);
    expect(pixel(faces, 45, 34)).toEqual([0, 0, 1]);
    expect(pixel(faces, 55, 34)).toEqual([1, 1, 1]);
    expect(pixel(faces, 5, 30)[0]).toBeCloseTo(0.55);
    expect(pixel([...faces, wall(100, -512, 512, -100, 300)], 45, 26)[0]).toBeCloseTo(0.55);
  });
});
