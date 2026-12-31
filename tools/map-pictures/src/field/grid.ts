// Sums over a picture's pixels the field map's ink is made with.

/** A softened copy: each pixel the mean of those within `reach` of it, across and then down, `times` over. */
export function blur(values: Float32Array, width: number, reach: number, times = 2): Float32Array {
  const height = values.length / width;
  let from = values;
  for (let time = 0; time < times; time++) {
    for (const [lines, length, line, next] of [
      [height, width, width, 1],
      [width, height, 1, width],
    ] as const) {
      const to = new Float32Array(from.length);
      for (let j = 0; j < lines; j++) {
        let sum = 0;
        for (let k = -reach; k < length; k++) {
          if (k + reach < length) sum += from[j * line + (k + reach) * next]!;
          if (k - reach - 1 >= 0) sum -= from[j * line + (k - reach - 1) * next]!;
          if (k >= 0) to[j * line + k * next] = sum / (2 * reach + 1);
        }
      }
      from = to;
    }
  }
  return from;
}

/** From 0 at `from` to 1 at `to`, easing at both ends. */
export function ease(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
