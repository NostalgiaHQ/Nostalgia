// Screenshots of the game, by file name in assets/shots/game, for the home page's slideshow and the modes' pages.
import classicBomb from "./assets/shots/game/classic-bomb-planted.webp";
import classicMega from "./assets/shots/game/classic-mega-kill.webp";
import classicMulti from "./assets/shots/game/classic-multi-kill.webp";
import dayofdefeatAnzio from "./assets/shots/game/dayofdefeat-anzio.webp";
import halflifeCrossfire from "./assets/shots/game/halflife-crossfire.webp";
import quake3Ready from "./assets/shots/game/quake3-ready.webp";
import war3Race from "./assets/shots/game/war3-select-race.webp";
import war3Spree from "./assets/shots/game/war3-killing-spree.webp";
import zombieInfected from "./assets/shots/game/zombie-infected.webp";
import zombieNight from "./assets/shots/game/zombie-night-vision.webp";

export type Shot = {
  mode: "classic" | "zombie" | "war3" | "q3ffa" | "hlffa" | "dodobj";
  src: ImageMetadata;
  alt: string;
};

/** In the slideshow's order. */
export const SHOTS: Record<string, Shot> = {
  "classic-mega-kill": {
    mode: "classic",
    src: classicMega,
    alt: "de_dust2: Ultimate Sounds calls a mega kill as a teammate fires an M4A1",
  },
  "classic-bomb-planted": {
    mode: "classic",
    src: classicBomb,
    alt: "de_dust2: the bomb is planted at A, dual Elites drawn",
  },
  "classic-multi-kill": {
    mode: "classic",
    src: classicMulti,
    alt: "de_dust2: a multi kill, a Steyr AUG and the round timer counting the bomb",
  },
  "zombie-infected": {
    mode: "zombie",
    src: zombieInfected,
    alt: "Zombie Plague: you're infected, and choose a zombie class",
  },
  "zombie-night-vision": {
    mode: "zombie",
    src: zombieNight,
    alt: "Zombie Plague: zombies charge the last human, seen through night vision",
  },
  "war3-killing-spree": {
    mode: "war3",
    src: war3Spree,
    alt: "Warcraft 3: a killing spree wins the round, and the Orcish Horde earns 20 XP",
  },
  "war3-select-race": {
    mode: "war3",
    src: war3Race,
    alt: "Warcraft 3: choosing a race, Undead, Human, Orc or Night Elf, or a hero",
  },
  "quake3-ready": {
    mode: "q3ffa",
    src: quake3Ready,
    alt: "Quake III Arena: a name, the picture size and the mouse, then straight into q3dm17",
  },
  "halflife-crossfire": {
    mode: "hlffa",
    src: halflifeCrossfire,
    alt: "Half-Life Deathmatch: over the yard on crossfire, with a pistol",
  },
  "dayofdefeat-anzio": {
    mode: "dodobj",
    src: dayofdefeatAnzio,
    alt: "Day of Defeat: the Allies' flag on a square in Anzio at dusk, a blast down the street, and the radar pointing to the other flags",
  },
};
