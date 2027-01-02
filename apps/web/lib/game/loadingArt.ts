import type { WebMode } from "@nostalgia/protocol";
import { WAR3_FRAME } from "./match/war3Art";

type Scene = {
  name: string;
  /** The wallpaper. */
  image: string;
  /** The mode's drawn crest, if it has one; the others have their name in lettering, its second part in the accent. */
  frame: string | null;
  lettering: readonly [string, string?];
  tagline: string;
};

const classic: Scene = {
  name: "Classic",
  image: "desert-squad.webp",
  frame: null,
  lettering: ["Classic"],
  tagline: "Counter-Strike 1.6",
};

const scenes = {
  classic,
  csdm: { name: "CSDM", image: "dead-heat.webp", frame: null, lettering: ["CS", "DM"], tagline: "Deathmatch" },
  gungame: {
    name: "GunGame",
    image: "switchback.webp",
    frame: null,
    lettering: ["Gun", "Game"],
    tagline: "Race to the knife",
  },
  war3: {
    name: "War3FT",
    image: "winter-squad.webp",
    frame: WAR3_FRAME,
    lettering: ["War3", "FT"],
    tagline: "Counter-Strike 1.6",
  },
  zombie: {
    name: "Zombie Plague",
    image: "outbreak-squad.webp",
    frame: "quarantine.webp",
    lettering: ["Zombie ", "Plague"],
    tagline: "Counter-Strike 1.6",
  },
  td: {
    name: "Tower Defence",
    image: "turret-maze.webp",
    frame: null,
    lettering: ["Tower ", "Defence"],
    tagline: "Counter-Strike 1.6",
  },
  hlffa: {
    name: "Deathmatch",
    image: "canyon-base.webp",
    frame: null,
    lettering: ["Death", "match"],
    tagline: "Half-Life",
  },
  hltdm: {
    name: "Team Deathmatch",
    image: "reactor.webp",
    frame: null,
    lettering: ["Team ", "Deathmatch"],
    tagline: "Half-Life",
  },
  hlinstagib: {
    name: "Instagib",
    image: "one-beam.webp",
    frame: null,
    lettering: ["Insta", "gib"],
    tagline: "Half-Life",
  },
  hllms: {
    name: "Last Man Standing",
    image: "last-one.webp",
    frame: null,
    lettering: ["Last Man ", "Standing"],
    tagline: "Half-Life",
  },
  hlctf: {
    name: "Capture the Flag",
    image: "two-bases.webp",
    frame: null,
    lettering: ["Capture ", "the Flag"],
    tagline: "Half-Life",
  },
  dodobj: {
    name: "Objectives",
    image: "town-square.webp",
    frame: null,
    lettering: ["Object", "ives"],
    tagline: "Day of Defeat",
  },
  dodtdm: {
    name: "Team Deathmatch",
    image: "burning-river.webp",
    frame: null,
    lettering: ["Team ", "Deathmatch"],
    tagline: "Day of Defeat",
  },
  dodsnipers: {
    name: "Snipers Only",
    image: "lone-shot.webp",
    frame: null,
    lettering: ["Snipers ", "Only"],
    tagline: "Day of Defeat",
  },
  dodrealism: {
    name: "Realism",
    image: "grey-beach.webp",
    frame: null,
    lettering: ["Real", "ism"],
    tagline: "Day of Defeat",
  },
} satisfies Record<string, Scene>;

type SceneMode = keyof typeof scenes;

/** A mode's pictures and words. Without a picture folder, only the words. */
export type LoadingArt = Omit<Scene, "image" | "frame"> & {
  mode: SceneMode;
  image: string | null;
  frame: string | null;
};

// The desktop and self-hosted builds copy these alongside the map pictures and race portraits.
export const LOADING_FILES = [
  ...new Set(
    Object.values(scenes).flatMap(({ image, frame }: Scene) => [image, frame].filter((file) => file !== null)),
  ),
];

/**
 * What the loading screen shows for `mode`, with its files under `pictures`, the folder the page serves them from. Maps
 * can be shared across modes, so a mode's own look needs a server or registry that names it. An unnamed mode gets the
 * game's: Classic's wallpaper under Counter-Strike's name.
 */
export function loadingArt(mode: WebMode | undefined, pictures: string | undefined): LoadingArt {
  const known = mode !== undefined && mode !== "unknown";
  const { name, image, frame, lettering, tagline }: Scene = known
    ? scenes[mode]
    : { ...classic, name: "Counter-Strike", lettering: ["Counter-", "Strike"], tagline: "1.6" };
  const file = (at: string | null) =>
    pictures === undefined || at === null ? null : `${pictures.replace(/\/$/, "")}/${at}`;
  return { mode: known ? mode : "classic", name, lettering, tagline, image: file(image), frame: file(frame) };
}
