// The game modes' pictures, from Nostalgia Server's own (apps/server/src/assets/art), with what each shows.
import classic from "../../server/src/assets/art/classic.webp";
import csdm from "../../server/src/assets/art/csdm.webp";
import dodobj from "../../server/src/assets/art/dodobj.webp";
import dodrealism from "../../server/src/assets/art/dodrealism.webp";
import dodsnipers from "../../server/src/assets/art/dodsnipers.webp";
import dodtdm from "../../server/src/assets/art/dodtdm.webp";
import etobj from "../../server/src/assets/art/etobj.webp";
import gungame from "../../server/src/assets/art/gungame.webp";
import home from "../../server/src/assets/art/home.webp";
import hlctf from "../../server/src/assets/art/hlctf.webp";
import hlffa from "../../server/src/assets/art/hlffa.webp";
import hlinstagib from "../../server/src/assets/art/hlinstagib.webp";
import hllms from "../../server/src/assets/art/hllms.webp";
import hltdm from "../../server/src/assets/art/hltdm.webp";
import oactf from "../../server/src/assets/art/oactf.webp";
import oaduel from "../../server/src/assets/art/oaduel.webp";
import oaelim from "../../server/src/assets/art/oaelim.webp";
import oaffa from "../../server/src/assets/art/oaffa.webp";
import oatdm from "../../server/src/assets/art/oatdm.webp";
import q3ctf from "../../server/src/assets/art/q3ctf.webp";
import q3duel from "../../server/src/assets/art/q3duel.webp";
import q3ffa from "../../server/src/assets/art/q3ffa.webp";
import q3tdm from "../../server/src/assets/art/q3tdm.webp";
import td from "../../server/src/assets/art/td.webp";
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
  td: { src: td, alt: "A soldier with a glowing tablet over rows of turrets, as creatures come from a violet portal" },
  q3ffa: { src: q3ffa, alt: "Fighters in a burning arena, everyone against everyone" },
  q3tdm: { src: q3tdm, alt: "Two teams meeting in an arena" },
  q3duel: { src: q3duel, alt: "Two fighters facing each other in a lit arena" },
  q3ctf: { src: q3ctf, alt: "A runner carrying a violet flag over a broken bridge between two castles" },
  hlffa: { src: hlffa, alt: "Survivors fighting outside a bunker in a red desert canyon" },
  hltdm: { src: hltdm, alt: "Soldiers and scientists fighting around a glowing green reactor" },
  hlinstagib: {
    src: hlinstagib,
    alt: "A scientist firing one straight pink beam across the floating islands of an alien world",
  },
  hllms: { src: hllms, alt: "A guard with a lowered revolver faces the last opponent in a flooded tunnel lit red" },
  hlctf: { src: hlctf, alt: "A player pulling a red flag from its stand in a bunker while a guard takes aim behind" },
  dodobj: { src: dodobj, alt: "Soldiers running through a ruined town square in the rain, a church tower behind it" },
  dodtdm: { src: dodtdm, alt: "Soldiers fighting over a bridge at night" },
  dodsnipers: { src: dodsnipers, alt: "A sniper dressed in white, lying in the snow behind a scoped rifle" },
  dodrealism: { src: dodrealism, alt: "Soldiers wading ashore on a grey beach" },
  etobj: { src: etobj, alt: "Tents, trucks and a radio mast of a field headquarters in the desert at nightfall" },
  oaffa: { src: oaffa, alt: "A penguin on a rock firing a rocket launcher across a sunny ruined arena" },
  oaduel: { src: oaduel, alt: "A lizard and a woman in armour aiming at each other across a jungle pool" },
  oatdm: {
    src: oatdm,
    alt: "A winged gargoyle leading the red team over a bridge above molten metal, against the blue",
  },
  oactf: { src: oactf, alt: "A merman carrying a red flag down flooded steps while both teams shoot" },
  oaelim: { src: oaelim, alt: "A hooded figure on a rooftop at night, with three soldiers coming along the ridge" },
};
