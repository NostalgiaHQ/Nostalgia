// Enemy Territory's maps, as its own site names them.

/** The six the game comes with, in the order the site shows them, by the name a server gives. */
export const ET_MAPS = {
  oasis: { name: "Oasis", task: "Take the old town, then blow up its two guns" },
  battery: { name: "Battery", task: "Land on the beach and silence the coastal gun" },
  goldrush: { name: "Gold Rush", task: "Steal a tank, then the gold in the bank" },
  radar: { name: "Radar", task: "Break in and carry off the radar’s parts" },
  railgun: { name: "Railgun", task: "Bring up the shells and fire the great gun" },
  fueldump: { name: "Fuel Dump", task: "Bring a tank through the snow to the depot" },
} as const;
export type EtMap = keyof typeof ET_MAPS;
export const ET_MAP_IDS = Object.keys(ET_MAPS) as EtMap[];

/** A map as people know it: "Gold Rush". One the site doesn't know keeps the name its server gives. */
export const mapName = (map: string): string => (Object.hasOwn(ET_MAPS, map) ? ET_MAPS[map as EtMap].name : map);
