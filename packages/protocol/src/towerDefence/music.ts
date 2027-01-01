// Tower Defence's music, our own: for each theme one loop while creatures walk and a heavier one for waves with a boss.
// tools/td-music composes and renders the files, and its tests keep these lengths true. Each file is its loop and one bar
// more, which goes on as the loop's start does: play from TD_MUSIC_FROM to TD_MUSIC_FROM + `loop` seconds, again and again.

/** Where to go back to, in seconds: past the silence an MP3 begins with. */
export const TD_MUSIC_FROM = 0.25;

export const TD_MUSIC = {
  march: {
    name: "March",
    walk: { file: "sound/nostalgia/td_march_walk.mp3", loop: 1603636 / 44100 },
    boss: { file: "sound/nostalgia/td_march_boss.mp3", loop: 1824828 / 44100 },
  },
  desert: {
    name: "Desert",
    walk: { file: "sound/nostalgia/td_desert_walk.mp3", loop: 1707097 / 44100 },
    boss: { file: "sound/nostalgia/td_desert_boss.mp3", loop: 1840696 / 44100 },
  },
  machine: {
    name: "Machine",
    walk: { file: "sound/nostalgia/td_machine_walk.mp3", loop: 1814400 / 44100 },
    boss: { file: "sound/nostalgia/td_machine_boss.mp3", loop: 1814400 / 44100 },
  },
} as const;
export type TdTheme = keyof typeof TD_MUSIC;
