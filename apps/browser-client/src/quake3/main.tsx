// the site's page for playing a Quake III Arena server: the web client's Quake III Arena screen. The site supplies the
// page and the engine; the server's own host supplies the game's files and carries its packets, over one direct
// connection. scripts/page.ts bundles it, apart from Counter-Strike's page.
import { createRoot } from "react-dom/client";
import "../../../play/src/quake3/page.scss";
import "../costume/quake3.scss";
import { Quake3Offline } from "@/components/quake3/Quake3Offline";
import { Quake3Screen } from "@/components/quake3/Quake3Screen";
import { adminKey } from "@/lib/game/adminKey";
import { keepOnDevice } from "@/lib/game/content/store";
import { askHost, passwordDoor } from "@/lib/game/serverPassword";
import { hostConnection } from "@/lib/game/transport/webTransport";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { ownFileFor } from "@/lib/quake3/ownFile";
import { listPacks, loadPacks, openPackStore } from "@/lib/shared/packs";
import { openSession } from "@/lib/quake3/session";
import { keepSetup, readSetup } from "@/lib/quake3/setup";
import { ART } from "../../../play/src/quake3/art";
import { quake3 } from "../../../server/src/games/quake3/game.ts";
import { ID_LICENCE } from "../../../server/src/games/quake3/licence.ts";
import { brandOf } from "../costume/brand";
import { costumeOf, titleOf, wear } from "../costume/costume";
import { exitTo, inviteLink, isLocal } from "../place";
import { hostGet, loadPlace, type Quake3Place, quake3Place } from "./join";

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

const site = costumeOf(location.search, ["quake3"]);
wear(site, document.documentElement);
const exit = exitTo(site);
const root = createRoot(document.getElementById("root")!);
const offline = (message: string) => root.render(<Quake3Offline message={message} exit={exit} />);

async function show(place: Quake3Place): Promise<void> {
  const host = hostConnection(place);
  window.addEventListener("pagehide", () => host.close());
  const load = await loadPlace(host.get, place);
  if (load.kind === "offline") return offline(load.message);
  const { server } = load;
  const mode = quake3.modes.find(({ id }) => id === server.mode);
  // On the root, beside the theme: the light theme has darker accents for each mode.
  document.documentElement.dataset.mode = server.mode;
  document.title = titleOf(server.name, site);
  const storage = pageStorage();
  const get = hostGet(host.get, place);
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
          ? passwordDoor({ storage: tabStorage(), server: place.address, ask: askHost(host.get, place.base) })
          : undefined
      }
      open={(setup, box, canvas, serverPassword) =>
        openSession({
          setup,
          serverPassword,
          box,
          adminKey: adminKey(storage, place.address),
          // Open from here to the game's end: the packs come over the connection the game then plays on.
          transport: host.open(),
          fetchEngine: (signal) => fetchEngine(location.href, signal),
          listPacks: (signal) => listPacks(get, signal),
          loadPacks: async (list, install, deps) => {
            void keepOnDevice();
            await loadPacks(list, install, { ...deps, fetch: get, store: await store, parts: true });
          },
          startEngine: (program, size, packs, hooks) => startEngine(program, canvas, size, packs, hooks),
        })
      }
      look={async () => {
        const now = await loadPlace(host.get, place);
        return now.kind === "ready" ? { map: now.server.map, players: now.server.players } : null;
      }}
      invite={inviteLink(location.origin + location.pathname, place.address, site)}
      exit={exit}
      brand={brandOf(site)}
    />,
  );
}

if (typeof WebTransport === "undefined")
  offline("Web play needs a browser with WebTransport support. Update your browser, then try again.");
else {
  const get = (url: string, init: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  const place = await quake3Place(location.search, get, isLocal(location.hostname)).catch(() => undefined);
  if (place) await show(place);
  else offline("This server isn't listed for web play right now. Choose another server.");
}
