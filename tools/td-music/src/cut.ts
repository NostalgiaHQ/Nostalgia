// Makes a song go round: it plays to the end of its loop, where the music turns into what follows the loop's beginning.

export type Stereo = readonly [left: Float32Array, right: Float32Array];
/** The turn, in seconds: too short to hear two drums, long enough not to click. And how much of the next round follows. */
export const TURN = 0.04;
export const AFTER = 2;

/** `from` and `loop` in seconds, at `rate` samples a second. */
export function cut(song: Stereo, { from, loop }: { from: number; loop: number }, rate: number): Stereo {
  const [length, turn] = [Math.round(loop * rate), Math.round(TURN * rate)];
  const end = Math.round(from * rate) + length;
  if (Math.round(from * rate) < turn || end > song[0].length) throw new Error("The loop is longer than the song.");
  const side = (sound: Float32Array) =>
    Float32Array.from({ length: end + Math.round(AFTER * rate) }, (_, i) => {
      if (i < end - turn) return sound[i]!;
      const again = sound[i - length]!;
      if (i >= end) return again;
      // The two are different music: their powers add up, not their waves.
      const part = ((i - (end - turn)) / turn) * (Math.PI / 2);
      return sound[i]! * Math.cos(part) + again * Math.sin(part);
    });
  return [side(song[0]), side(song[1])];
}
