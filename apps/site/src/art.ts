// The game modes' pictures, from Nostalgia Server's own (apps/server/src/assets/art), with what each shows.
import classic from "../../server/src/assets/art/classic.webp";
import csdm from "../../server/src/assets/art/csdm.webp";
import gungame from "../../server/src/assets/art/gungame.webp";
import home from "../../server/src/assets/art/home.webp";
import q3duel from "../../server/src/assets/art/q3duel.webp";
import q3ffa from "../../server/src/assets/art/q3ffa.webp";
import q3tdm from "../../server/src/assets/art/q3tdm.webp";
import war3 from "../../server/src/assets/art/war3.webp";
import zombie from "../../server/src/assets/art/zombie.webp";
import type { ArtName } from "./lib/games";

export const ART: Record<ArtName, { src: ImageMetadata; alt: string }> = {
  home: { src: home, alt: "Snowy mountains over a sea of clouds at sunset" },
  classic: { src: classic, alt: "Counter-terrorists entering a desert town, a guard on the wall above them" },
  zombie: { src: zombie, alt: "Soldiers facing a crowd of zombies in a green-lit street" },
  war3: { src: war3, alt: "Counter-Strike players with the powers of Warcraft 3's races" },
  csdm: { src: csdm, alt: "A deathmatch fight in the open" },
  gungame: { src: gungame, alt: "A player climbing GunGame's ladder of weapons" },
  q3ffa: { src: q3ffa, alt: "Fighters in a burning arena, everyone against everyone" },
  q3tdm: { src: q3tdm, alt: "Two teams meeting in an arena" },
  q3duel: { src: q3duel, alt: "Two fighters facing each other in a lit arena" },
};
