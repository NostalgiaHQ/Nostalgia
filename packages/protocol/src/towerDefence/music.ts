// Tower Defence's music: one song while creatures walk and a heavier one for waves with a boss. The owner made both with
// Suno. tools/td-music cuts them: each begins at its start, plays to the end of its loop, and goes on from `from` again and
// again. A few seconds past that end are in the file too, the same as those after `from`.

/** An MP3 can begin with a little silence. The loop is turned this much later, in seconds, where both its ends are the same. */
export const TD_MUSIC_LATE = 0.25;

/** `from` and `loop`, in seconds: where the loop begins, on a bar's first beat, and how long it is, in whole bars. */
export type TdTrack = { file: string; from: number; loop: number };
export const TD_MUSIC = {
  walk: { file: "sound/nostalgia/td_walk.mp3", from: 20.476, loop: 43.886 },
  boss: { file: "sound/nostalgia/td_boss.mp3", from: 30.167, loop: 41.721 },
} as const satisfies Record<string, TdTrack>;
export type TdMoment = keyof typeof TD_MUSIC;
