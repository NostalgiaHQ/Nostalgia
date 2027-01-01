// What instruments are made of: chance that comes out the same each time, waves, filters and envelopes. Pure numbers.

export const RATE = 44100;
export const samples = (seconds: number): number => Math.round(seconds * RATE);
export const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export type Chance = () => number;
/** Numbers from 0 to 1, the same ones for the same seed (mulberry32). */
export function chance(seed: number): Chance {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Takes the corner off a wave's jump, which would otherwise ring at pitches that belong to no note. */
function corner(phase: number, step: number): number {
  if (phase < step) {
    const t = phase / step;
    return t + t - t * t - 1;
  }
  if (phase > 1 - step) {
    const t = (phase - 1) / step;
    return t * t + t + t + 1;
  }
  return 0;
}

export type Wave = "saw" | "square" | "triangle" | "sine";

/** A wave that goes on from call to call. `hz` may change as it goes. */
export function oscillator(wave: Wave, start = 0): (hz: number) => number {
  let phase = start % 1;
  return (hz) => {
    const step = hz / RATE;
    let out = 0;
    if (wave === "sine") out = Math.sin(phase * 2 * Math.PI);
    else if (wave === "triangle") out = 1 - 4 * Math.abs(phase - 0.5);
    else if (wave === "saw") out = 2 * phase - 1 - corner(phase, step);
    else out = (phase < 0.5 ? 1 : -1) + corner(phase, step) - corner((phase + 0.5) % 1, step);
    phase += step;
    if (phase >= 1) phase -= 1;
    return out;
  };
}

export type Filter = (input: number, hz: number, ring?: number) => number;
/** A filter whose place may move with every sample: what it lets through is below, about or above `hz`. */
export function filter(kind: "low" | "band" | "high"): Filter {
  let [a, b] = [0, 0];
  return (input, hz, ring = 0.7) => {
    const g = Math.tan((Math.PI * Math.min(hz, RATE * 0.45)) / RATE);
    const k = 1 / ring;
    const high = (input - (k + g) * a - b) / (1 + k * g + g * g);
    const band = g * high + a;
    const low = g * band + b;
    a = g * high + band;
    b = g * band + low;
    return kind === "low" ? low : kind === "band" ? band * k : high;
  };
}

/** From 0 up in `attack` seconds, and down by half every `half`. */
export const strike = (t: number, attack: number, half: number): number =>
  t < attack ? t / attack : 2 ** (-(t - attack) / half);

/** A held note: up in `attack` seconds, steady, and down in `release` once `held` seconds have gone. Rounded at both ends. */
export function hold(t: number, held: number, attack: number, release: number): number {
  const up = Math.min(1, t / attack);
  const down = Math.min(1, Math.max(0, 1 - (t - held) / release));
  const least = Math.min(up, t > held ? down : 1);
  return least * least * (3 - 2 * least);
}

/** Fills a new sound of this length, one sample at a time. */
export function sound(seconds: number, at: (t: number, i: number) => number): Float32Array {
  const out = new Float32Array(samples(seconds));
  for (let i = 0; i < out.length; i++) out[i] = at(i / RATE, i);
  return out;
}

/** Bends loud parts over instead of cutting them, and warms what is driven into it. */
export const warm = (x: number, drive: number): number => Math.tanh(x * drive) / Math.tanh(drive);
