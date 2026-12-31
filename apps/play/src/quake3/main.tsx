// Nostalgia Server's page for playing a Quake III Arena server: the web client's Quake III Arena screen, joining the server
// it is served by over WebTransport. scripts/build.ts bundles it, apart from Counter-Strike's page.
import { createRoot } from "react-dom/client";
import "./page.scss";
import { Quake3Offline } from "@/components/quake3/Quake3Offline";
import { Quake3Screen } from "@/components/quake3/Quake3Screen";
import { adminKey } from "@/lib/game/adminKey";
import { keepOnDevice } from "@/lib/game/content/store";
import { askPage, passwordDoor } from "@/lib/game/serverPassword";
import { openTransport } from "@/lib/game/transport/open";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { ownFileFor } from "@/lib/quake3/ownFile";
import { listPacks, loadPacks, openPackStore } from "@/lib/shared/packs";
import { loadServer } from "@/lib/quake3/server";
import { openSession } from "@/lib/quake3/session";
import { keepSetup, readSetup } from "@/lib/quake3/setup";
import { emoteModeOf } from "@nostalgia/theme/src/emotes/codes";
import { symbolMask } from "@nostalgia/theme/src/emotes/pattern";
import { quake3 } from "../../../server/src/games/quake3/game.ts";
import { ID_LICENCE } from "../../../server/src/games/quake3/licence.ts";
import { backTo, inviteLink } from "../page/back";
import { playSupport } from "../page/support";
import { ART } from "./art";

/** How long the server has to list its packs before the page opens. It reads each once, the largest for a second. */
const LIST_MS = 15_000;

/** The page's storage, or null where the browser refuses it (some private windows throw on access). */
function pageStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** This tab's own storage, likewise. */
function tabStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

const get = (url: string, init: RequestInit = { cache: "no-store" }) => fetch(url, init);

const exit = backTo(location.search);
const root = createRoot(document.getElementById("root")!);
const unsupported = playSupport(window.isSecureContext, typeof WebTransport !== "undefined");
const load = unsupported ?? (await loadServer(get));
if (load.kind === "offline") root.render(<Quake3Offline message={load.message} exit={exit} />);
else {
  const { server } = load;
  const mode = quake3.modes.find(({ id }) => id === server.mode);
  // On the root, beside the theme: the light theme has darker accents for each mode.
  document.documentElement.dataset.mode = server.mode;
  // What the dark and light themes have behind the page.
  document.documentElement.style.setProperty("--symbols", symbolMask(emoteModeOf(server.mode)));
  document.title = `${server.name} · Nostalgia Server`;
  const storage = pageStorage();
  const store = openPackStore(typeof caches === "undefined" ? undefined : caches, "quake3");
  const own = await ownFileFor(server, () => listPacks(get, AbortSignal.timeout(LIST_MS)), store);
  root.render(
    <Quake3Screen
      server={{ ...server, modeName: mode?.name ?? "" }}
      picture={mode?.picture ? `${ART}/${mode.picture}.webp` : null}
      setup={readSetup(storage)}
      own={own}
      licence={ID_LICENCE}
      keep={(setup) => keepSetup(storage, setup)}
      password={
        server.locked
          ? passwordDoor({
              storage: tabStorage(),
              server: location.pathname,
              ask: askPage((url, init) => fetch(url, init)),
            })
          : undefined
      }
      open={(setup, box, canvas, serverPassword) =>
        openSession({
          setup,
          serverPassword,
          box,
          adminKey: adminKey(storage, location.pathname),
          transport: openTransport({ kind: "host", url: new URL("connect", location.href).href }),
          fetchEngine: (signal) => fetchEngine(location.href, signal),
          listPacks: (signal) => listPacks(get, signal),
          loadPacks: async (list, install, deps) => {
            void keepOnDevice();
            await loadPacks(list, install, { ...deps, fetch: get, store: await store });
          },
          startEngine: (program, size, packs, hooks) => startEngine(program, canvas, size, packs, hooks),
        })
      }
      look={async () => {
        const now = await loadServer(get);
        return now.kind === "ready" ? { map: now.server.map, players: now.server.players } : null;
      }}
      invite={inviteLink(location.href)}
      exit={exit}
    />,
  );
}
