// The player's own copy of the full game's main pack, for a server that doesn't send it: checked against the pack the
// server lists, then kept in this browser for the next game. It is only read here and never sent anywhere.
import { MAIN_PACK, MAIN_PACK_CHANGED, mainPackProblem } from "@nostalgia/protocol/quake3Files";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { keepOnDevice } from "../game/content/store";
import type { PackList, PackStore } from "../shared/packs";

/** How far a file has come: read to check it, then copied into this browser. */
export type AddProgress = { step: "checking" | "keeping"; bytes: number };

export type Added =
  /** `kept`: here the next time too, not only while the page is open. */
  { kind: "added"; kept: boolean } | { kind: "wrong"; problem: string };

export type OwnFile = {
  name: string;
  size: number;
  /** It was in this browser when the page opened. */
  here: boolean;
  add(file: Blob, progress: (at: AddProgress) => void, signal: AbortSignal): Promise<Added>;
  remove(): Promise<void>;
};

/** How long a server has to list its packs before the page opens. It reads each once, the largest for a second. */
const LIST_MS = 15_000;

/** The file players of a server with these packs bring themselves, or null when it sends every pack. */
export async function openOwnFile({ base, packs }: PackList, store: PackStore): Promise<OwnFile | null> {
  // Only ever this one: a server can't have the page ask a player for some other file.
  const pack = packs.find(({ name, own }) => own && name.toLowerCase() === MAIN_PACK.name);
  if (!pack) return null;
  const { name, size } = pack;
  return {
    name,
    size,
    here: await store.has(base, pack),
    async add(file, progress, signal) {
      const problem = mainPackProblem(file.size, size);
      if (problem) return { kind: "wrong", problem };
      let bytes = 0;
      const hash = sha256.create();
      const reader = file.stream().getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (signal.aborted) await reader.cancel();
        signal.throwIfAborted();
        if (done) break;
        hash.update(value);
        bytes += value.length;
        progress({ step: "checking", bytes });
      }
      if (bytesToHex(hash.digest()) !== pack.tag) return { kind: "wrong", problem: MAIN_PACK_CHANGED };
      bytes = 0;
      // The browser may clear what a page keeps unless it is asked not to.
      void keepOnDevice();
      const kept = await store.keep(base, pack, file, (more) => {
        bytes += more;
        progress({ step: "keeping", bytes });
      });
      return { kind: "added", kept };
    },
    remove: () => store.remove(base, pack),
  };
}

/**
 * The file players of `server` bring, or null when there is none. A server that can't list its packs right now gives
 * null too: the join asks again, and says why it fails.
 */
export async function ownFileFor(
  server: { ownFiles: boolean },
  list: (signal: AbortSignal) => Promise<PackList>,
  store: Promise<PackStore>,
): Promise<OwnFile | null> {
  if (!server.ownFiles) return null;
  try {
    return await openOwnFile(await list(AbortSignal.timeout(LIST_MS)), await store);
  } catch (error) {
    console.warn("[quake3] the server's game files couldn't be listed:", error);
    return null;
  }
}
