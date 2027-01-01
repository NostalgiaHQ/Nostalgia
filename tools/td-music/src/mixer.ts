// From a score to a finished loop. Everything goes round: what rings on past the loop's end is added to its start, and
// the hall and the limiter hear the loop once before the time that is kept. So its end runs into its start unheard.
import { decibels, loudness, type Stereo } from "./loudness.ts";
import { BEATS, type Note, type Part, type Score } from "./score.ts";
import { chance, filter, hertz, RATE, samples } from "./synth.ts";

const silence = (length: number): [Float32Array, Float32Array] => [new Float32Array(length), new Float32Array(length)];

export const loopSamples = ({ bpm, chords }: Pick<Score, "bpm" | "chords">): number =>
  Math.round((chords.length * BEATS * 60 * RATE) / bpm);

/** Adds a sound to a loop from `at`, round its end. */
export function addRound(loop: Float32Array, sound: Float32Array, at: number, gain: number): void {
  let to = ((at % loop.length) + loop.length) % loop.length;
  for (let i = 0; i < sound.length; i++) {
    loop[to]! += sound[i]! * gain;
    if (++to === loop.length) to = 0;
  }
}

/** One part by itself, at its level. */
function playPart(part: Part, length: number, perBeat: number, seed: number): [Float32Array, Float32Array] {
  const out = silence(length);
  const random = chance(seed);
  const pan = ((part.pan ?? 0) + 1) * (Math.PI / 4);
  for (const note of part.notes) {
    // People are never quite together.
    const at = Math.round(note.at * perBeat + (random() - 0.5) * samples(0.007));
    const tone = {
      hz: hertz(note.midi),
      seconds: (note.beats * perBeat) / RATE,
      velocity: note.velocity * (0.94 + 0.06 * random()),
    };
    const seeds = [random(), random()].map((value) => Math.floor(value * 2 ** 32));
    if (part.wide) {
      const sides = seeds.map((each) => part.play(tone, chance(each)));
      const [near, far] = [0.9, 0.35];
      addRound(out[0], sides[0]!, at, near * Math.cos(pan) * Math.SQRT2);
      addRound(out[0], sides[1]!, at, far * Math.cos(pan) * Math.SQRT2);
      addRound(out[1], sides[1]!, at, near * Math.sin(pan) * Math.SQRT2);
      addRound(out[1], sides[0]!, at, far * Math.sin(pan) * Math.SQRT2);
    } else {
      const sound = part.play(tone, chance(seeds[0]!));
      addRound(out[0], sound, at, Math.cos(pan));
      addRound(out[1], sound, at, Math.sin(pan));
    }
  }
  const gain = decibels(part.level - loudness(out));
  for (const side of out) for (let i = 0; i < length; i++) side[i]! *= gain;
  return out;
}

/** Makes room at each note: down at once, and back over an eighth of a second or so. */
function duck([left, right]: Stereo, by: readonly Note[], depth: number, perBeat: number): void {
  const dip = new Float32Array(left.length);
  const shape = Float32Array.from({ length: samples(0.2) }, (_, i) => Math.min(1, i / 90) * 2 ** (-i / samples(0.05)));
  for (const { at, velocity } of by) {
    const start = Math.round(at * perBeat);
    shape.forEach((value, i) => {
      const to = (start + i) % dip.length;
      dip[to] = Math.max(dip[to]!, value * velocity);
    });
  }
  for (const side of [left, right]) for (let i = 0; i < side.length; i++) side[i]! *= 1 - depth * dip[i]!;
}

const LINES = [1423, 1637, 1889, 2143, 2399, 2687, 2957, 3251];
/** A hall: eight echoes that feed each other, each pass darker. Heard twice round, and the second is kept. */
export function hall([left, right]: Stereo, seconds: number, dark: number): [Float32Array, Float32Array] {
  const out = silence(left.length);
  const lines = LINES.map((length) => new Float32Array(length));
  const keep = LINES.map((length) => 10 ** ((-3 * length) / RATE / seconds));
  const soft = LINES.map(() => 0);
  const cut = 1 - Math.exp((-2 * Math.PI * dark) / RATE);
  const before = samples(0.018);
  const thin = [filter("high"), filter("high")];
  const heard = new Float64Array(LINES.length);
  for (let round = 0; round < 2; round++)
    for (let i = 0; i < left.length; i++) {
      const from = (i - before + left.length) % left.length;
      const [l, r] = [thin[0]!(left[from]!, 140), thin[1]!(right[from]!, 140)];
      const clock = i + round * left.length;
      let sum = 0;
      for (let n = 0; n < lines.length; n++) {
        soft[n]! += cut * (lines[n]![clock % LINES[n]!]! - soft[n]!);
        sum += heard[n] = soft[n]! * keep[n]!;
      }
      for (let n = 0; n < lines.length; n++)
        lines[n]![clock % LINES[n]!] = heard[n]! - sum / 4 + (n % 2 ? r : l) * (n & 2 ? -0.5 : 0.5);
      if (!round) continue;
      out[0][i] = heard[0]! - heard[2]! + heard[4]! - heard[6]!;
      out[1][i] = heard[1]! - heard[3]! + heard[5]! - heard[7]!;
    }
  return out;
}

/** Holds peaks under `ceiling`: turns down just ahead of one, and back up slowly. Round the loop, as the hall. */
export function limit([left, right]: Stereo, ceiling: number): [Float32Array, Float32Array] {
  const length = left.length;
  const ahead = samples(0.004);
  const need = new Float32Array(length);
  for (let i = 0; i < length; i++)
    need[i] = Math.min(1, ceiling / Math.max(1e-9, Math.abs(left[i]!), Math.abs(right[i]!)));
  // The least of the next few, then its average over as many: down in time, with no corner.
  const least = new Float32Array(length).fill(1);
  for (let i = 0; i < length; i++)
    if (need[i]! < 1)
      for (let k = 0; k <= ahead; k++) {
        const at = (i - k + length) % length;
        least[at] = Math.min(least[at]!, need[i]!);
      }
  const out = silence(length);
  const back = 1 - Math.exp(-1 / samples(0.09));
  const recent = new Float32Array(ahead).fill(1);
  let [gain, sum] = [1, ahead];
  for (let round = 0; round < 2; round++)
    for (let i = 0; i < length; i++) {
      gain = Math.min(least[i]!, gain + (1 - gain) * back);
      const slot = (i + round * length) % ahead;
      sum += gain - recent[slot]!;
      recent[slot] = gain;
      if (!round) continue;
      out[0][i] = left[i]! * (sum / ahead);
      out[1][i] = right[i]! * (sum / ahead);
    }
  return out;
}

/** What the finished loop measures, and the peak it stays under: an MP3's own peaks come out a little higher. */
export const TARGET = { lufs: -16, peak: -2.2 } as const;
export type Hall = { seconds: number; dark: number; level: number };

/** The finished loop, and each part by itself as it is in the mix, for looking at the balance. */
export function mix(
  score: Score,
  room: Hall,
  seed = 7,
): { loop: [Float32Array, Float32Array]; parts: Map<string, Stereo> } {
  const length = loopSamples(score);
  const perBeat = length / (score.chords.length * BEATS);
  const [dry, wet] = [silence(length), silence(length)];
  const parts = new Map<string, Stereo>();
  const by = score.parts.find(({ name }) => name === score.duckedBy)?.notes ?? [];
  score.parts.forEach((part, n) => {
    const sides = playPart(part, length, perBeat, seed * 1000 + n);
    if (part.duck) duck(sides, by, part.duck, perBeat);
    parts.set(part.name, sides);
    sides.forEach((side, s) => {
      for (let i = 0; i < length; i++) {
        dry[s as 0 | 1][i]! += side[i]!;
        wet[s as 0 | 1][i]! += side[i]! * part.hall;
      }
    });
  });
  const echo = hall(wet, room.seconds, room.dark);
  const back = decibels(room.level);
  const lows = [filter("high"), filter("high")];
  for (let round = 0; round < 2; round++)
    dry.forEach((side, s) => {
      for (let i = 0; i < length; i++) {
        // Under 38 Hz there is nothing to hear, only room for the rest taken away.
        const clean = lows[s]!(side[i]! + echo[s as 0 | 1][i]! * back, 38, 0.7);
        if (round) side[i] = clean;
      }
    });
  let loop = dry;
  for (let pass = 0; pass < 3; pass++) {
    const gain = decibels(TARGET.lufs - loudness(loop));
    for (const side of loop) for (let i = 0; i < length; i++) side[i]! *= gain;
    loop = limit(loop, decibels(TARGET.peak));
  }
  return { loop, parts };
}

/** The loop and one bar more, which goes on with it: a player can go back by a loop's length from anywhere in that bar. */
export function withOneMoreBar(loop: Stereo, bars: number): [Float32Array, Float32Array] {
  const more = Math.ceil(loop[0].length / bars);
  return loop.map((side) => {
    const out = new Float32Array(side.length + more);
    out.set(side);
    out.set(side.subarray(0, more), side.length);
    return out;
  }) as [Float32Array, Float32Array];
}

/** 16-bit WAV. */
export function wav([left, right]: Stereo): Uint8Array {
  const view = new DataView(new ArrayBuffer(44 + left.length * 4));
  const text = (at: number, letters: string) => [...letters].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, view.byteLength - 8, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, left.length * 4, true);
  const level = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + i * 4, level(left[i]!), true);
    view.setInt16(46 + i * 4, level(right[i]!), true);
  }
  return new Uint8Array(view.buffer);
}
