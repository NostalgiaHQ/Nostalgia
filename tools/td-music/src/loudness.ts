// How loud something is to a listener, in LUFS, as broadcasters measure it (ITU-R BS.1770-4): highs count for more than
// lows, and what is far quieter than the rest doesn't count. Each part of a mix, and each finished loop, is set by it.
import { RATE, samples } from "./synth.ts";

export type Stereo = readonly [left: Float32Array, right: Float32Array];

/** The standard's two filters, at 44.1 kHz, worked out from their analogue shapes. */
function weigh(input: Float32Array): Float64Array {
  const stage = (hz: number, q: number, gain: number | null) => {
    const k = Math.tan((Math.PI * hz) / RATE);
    const a0 = 1 + k / q + k * k;
    const a1 = (2 * (k * k - 1)) / a0;
    const a2 = (1 - k / q + k * k) / a0;
    if (gain === null) return [1, -2, 1, a1, a2] as const;
    const high = 10 ** (gain / 20);
    const band = high ** 0.4996667741545416;
    return [
      (high + (band * k) / q + k * k) / a0,
      (2 * (k * k - high)) / a0,
      (high - (band * k) / q + k * k) / a0,
      a1,
      a2,
    ] as const;
  };
  let signal: Float32Array | Float64Array = input;
  for (const [b0, b1, b2, a1, a2] of [
    stage(1681.974450955533, 0.7071752369554196, 3.999843853973347),
    stage(38.13547087602444, 0.5003270373238773, null),
  ]) {
    const out: Float64Array = new Float64Array(signal.length);
    let [z1, z2] = [0, 0];
    for (let i = 0; i < out.length; i++) {
      const x = signal[i]!;
      const y = b0 * x + z1;
      z1 = b1 * x - a1 * y + z2;
      z2 = b2 * x - a2 * y;
      out[i] = y;
    }
    signal = out;
  }
  return signal as Float64Array;
}

const toLufs = (power: number) => -0.691 + 10 * Math.log10(power);

export function loudness([left, right]: Stereo): number {
  const [l, r] = [weigh(left), weigh(right)];
  const [block, hop] = [Math.min(samples(0.4), l.length), samples(0.1)];
  const powers: number[] = [];
  for (let from = 0; from + block <= l.length; from += hop) {
    let sum = 0;
    for (let i = from; i < from + block; i++) sum += l[i]! ** 2 + r[i]! ** 2;
    powers.push(sum / block);
  }
  const mean = (list: readonly number[]) => list.reduce((sum, power) => sum + power, 0) / list.length;
  const heard = powers.filter((power) => toLufs(power) > -70);
  if (!heard.length) return -Infinity;
  const gate = toLufs(mean(heard)) - 10;
  return toLufs(mean(heard.filter((power) => toLufs(power) > gate)));
}

export const decibels = (db: number): number => 10 ** (db / 20);
