// The packs of single maps, for an id Tech 3 game with one for each: a player downloads only those of the maps they play.
// The engine looks for new packs as a map starts, so a map's pack has to be there before then. Pure but for what it is
// given, so it is unit tested.
import type { Pack, PackList, PackProgress } from "./packs";

/** Which of a server's packs are for one map. */
export type MapPacks = {
  /** The map a pack is for, or null for one that every game needs. */
  mapOf(pack: Pick<Pack, "name">): string | null;
};

/** The map a server is on now, and the one after it where that is known. */
export type Place = { map: string; next: string | null };

/** What a game on `map` starts with: every pack that isn't another map's. */
export const packsFor = (list: PackList, map: string, { mapOf }: MapPacks): PackList => ({
  ...list,
  packs: list.packs.filter((pack) => [null, map.toLowerCase()].includes(mapOf(pack))),
});

type Told = (progress: PackProgress) => void;
type Coming = { done: Promise<void>; last: PackProgress | null; told: Set<Told> };

export type MapShelf = {
  /**
   * Resolves once the engine has what `map` needs beyond the first packs: false for a map the server lists no pack for.
   * One that is already on its way is waited for, not fetched twice.
   */
  bring(map: string, told?: Told): Promise<boolean>;
};

/** `load` downloads the packs of a list into the engine. `here` is the map the game started on. */
export function openShelf(
  list: PackList,
  { mapOf }: MapPacks,
  here: string,
  load: (list: PackList, told: Told) => Promise<void>,
): MapShelf {
  const shelf = new Map<string, Coming>();
  const key = here.toLowerCase();
  return {
    async bring(name, told) {
      const map = name.toLowerCase();
      const packs = list.packs.filter((pack) => mapOf(pack) === map);
      if (packs.length === 0) return false;
      if (map === key) return true;
      let coming = shelf.get(map);
      if (!coming) {
        const listeners = new Set<Told>();
        const made: Coming = { done: Promise.resolve(), last: null, told: listeners };
        made.done = load({ ...list, packs }, (progress) => {
          made.last = progress;
          for (const listener of listeners) listener(progress);
        });
        // One that failed may be asked for again.
        made.done.catch(() => shelf.delete(map));
        shelf.set(map, made);
        coming = made;
      }
      if (told) {
        coming.told.add(told);
        if (coming.last) told(coming.last);
      }
      await coming.done;
      return true;
    },
  };
}
