import type { TdTheme } from "../../../../packages/protocol/src/towerDefence/music.ts";
import type { Hall } from "../mixer.ts";
import type { Score } from "../score.ts";
import { desertBoss, desertWalk } from "./desert.ts";
import { machineBoss, machineWalk } from "./machine.ts";
import { marchBoss, marchWalk } from "./march.ts";

export const MOMENTS = ["walk", "boss"] as const;
export type Moment = (typeof MOMENTS)[number];
/** Each theme's two loops, and the hall both are played in. */
export const THEMES: Record<TdTheme, Record<Moment, Score> & { hall: Hall }> = {
  march: { walk: marchWalk, boss: marchBoss, hall: { seconds: 2.1, dark: 4200, level: -5 } },
  desert: { walk: desertWalk, boss: desertBoss, hall: { seconds: 1.5, dark: 3600, level: -6 } },
  machine: { walk: machineWalk, boss: machineBoss, hall: { seconds: 1.3, dark: 5200, level: -6 } },
};
