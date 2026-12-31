// What the play pages of the id Tech 3 games do alike around their screens (components/shared/useGameScreen.ts): the page
// in its mode's colours, the password, the game's files, and the way to the server the page is served by. Each game's
// main.tsx has the rest.
import { adminKey } from "@/lib/game/adminKey";
import { keepOnDevice } from "@/lib/game/content/store";
import { askPage, passwordDoor } from "@/lib/game/serverPassword";
import { openTransport } from "@/lib/game/transport/open";
import { listPacks, loadPacks, openPackStore, type PackDeps, type PackList } from "@/lib/shared/packs";
import type { ServerLoad } from "@/lib/shared/playServer";
import { emoteModeOf } from "@nostalgia/theme/src/emotes/codes";
import { symbolMask } from "@nostalgia/theme/src/emotes/pattern";
import { inviteLink } from "./back";
import { pageStorage, tabStorage } from "./storage";

/** What every game's server.json says that the page needs here. */
type Server = { name: string; mode: string; map: string; players: number; locked: boolean };
type Install = Parameters<typeof loadPacks>[1];

export const get = (url: string, init: RequestInit = { cache: "no-store" }): Promise<Response> => fetch(url, init);

/** The page in the colours of the server's mode, with its name on the tab. */
export function dressPage({ name, mode }: Pick<Server, "name" | "mode">): void {
  const { dataset, style } = document.documentElement;
  // On the root, beside the theme: the light theme has darker accents for each mode.
  dataset.mode = mode;
  // What the dark and light themes have behind the page.
  style.setProperty("--symbols", symbolMask(emoteModeOf(mode)));
  document.title = `${name} · Nostalgia Server`;
}

/** The page of `server`, which keeps the packs of `game` on this device. `load` asks the server for its state. */
export function openPage<S extends Server>(game: string, server: S, load: (ask: typeof get) => Promise<ServerLoad<S>>) {
  const storage = pageStorage();
  const store = openPackStore(typeof caches === "undefined" ? undefined : caches, game);
  return {
    storage,
    store,
    /** For the screen. */
    screen: {
      password: server.locked
        ? passwordDoor({
            storage: tabStorage(),
            server: location.pathname,
            ask: askPage((url, init) => get(url, init)),
          })
        : undefined,
      look: async () => {
        const now = await load(get);
        return now.kind === "ready" ? { map: now.server.map, players: now.server.players } : null;
      },
      invite: inviteLink(location.href),
    },
    /** For the session, once the player has pressed Play. */
    session: () => ({
      adminKey: adminKey(storage, location.pathname),
      transport: openTransport({ kind: "host", url: new URL("connect", location.href).href }),
      listPacks: (signal: AbortSignal) => listPacks(get, signal),
      loadPacks: async (list: PackList, install: Install, deps: Pick<PackDeps, "signal" | "progress">) => {
        void keepOnDevice();
        await loadPacks(list, install, { ...deps, fetch: get, store: await store });
      },
    }),
  };
}
