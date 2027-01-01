// The site's page for playing an Enemy Territory server: the web client's screen for the game. The site supplies the page
// and the engine; the server's own host supplies the game's files and carries its packets, over one direct connection.
// scripts/page.ts bundles it, apart from the other games' pages.
import { createRoot } from "react-dom/client";
import "../../../play/src/et/page.scss";
import "../costume/et.scss";
import { EtOffline } from "@/components/et/EtOffline";
import { EtScreen } from "@/components/et/EtScreen";
import { fetchEngine, startEngine } from "@/lib/et/engine";
import { openHud } from "@/lib/et/hud/link";
import { loadServer } from "@/lib/et/server";
import { openSession } from "@/lib/et/session";
import { keepSetup, readSetup } from "@/lib/et/setup";
import { hasMouse, NEEDS_MOUSE } from "@/lib/et/tab";
import { adminKey } from "@/lib/game/adminKey";
import { keepOnDevice } from "@/lib/game/content/store";
import { askHost, passwordDoor } from "@/lib/game/serverPassword";
import { hostConnection } from "@/lib/game/transport/webTransport";
import { listPacks, loadPacks, openPackStore } from "@/lib/shared/packs";
import { ART } from "../../../play/src/et/art";
import { et } from "../../../server/src/games/et/game.ts";
import { ET_LICENCE } from "../../../server/src/games/et/licence.ts";
import { brandOf } from "../costume/brand";
import { costumeOf, titleOf, wear } from "../costume/costume";
import { type DirectPlace, directPlace, hostGet, loadPlace } from "../direct/join";
import { pageStorage, tabStorage } from "../../../play/src/page/storage";
import { cameFrom, exitTo, inviteLink, isLocal } from "../place";

const site = costumeOf(location.search, ["et"]);
wear(site, document.documentElement);
const from = cameFrom(location.search, site);
const exit = exitTo(from);
const root = createRoot(document.getElementById("root")!);
const offline = (message: string) => root.render(<EtOffline message={message} exit={exit} />);

async function show(place: DirectPlace<"et">): Promise<void> {
  const host = hostConnection(place);
  window.addEventListener("pagehide", () => host.close());
  const load = await loadPlace(loadServer, host.get, place);
  if (load.kind === "offline") return offline(load.message);
  const { server } = load;
  const mode = et.modes.find(({ id }) => id === server.mode);
  // On the root, beside the theme: the light theme has darker accents for each mode.
  document.documentElement.dataset.mode = server.mode;
  document.title = titleOf(server.name, from);
  const storage = pageStorage();
  const get = hostGet(host.get, place);
  const store = openPackStore(typeof caches === "undefined" ? undefined : caches, "et");
  root.render(
    <EtScreen
      server={{ ...server, modeName: mode?.name ?? "" }}
      picture={mode ? `${ART}/${mode.picture}.webp` : null}
      setup={readSetup(storage)}
      licence={ET_LICENCE}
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
          openHud,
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
        const now = await loadPlace(loadServer, host.get, place);
        return now.kind === "ready" ? { map: now.server.map, players: now.server.players } : null;
      }}
      invite={inviteLink(location.origin + location.pathname, place.address, from)}
      exit={exit}
      brand={brandOf(site)}
    />,
  );
}

if (!hasMouse(window)) offline(NEEDS_MOUSE);
else if (typeof WebTransport === "undefined")
  offline("Web play needs a browser with WebTransport support. Update your browser, then try again.");
else {
  const get = (url: string, init: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  const place = await directPlace("et", location.search, get, isLocal(location.hostname)).catch(() => undefined);
  if (place) await show(place);
  else offline("This server isn't listed for web play right now. Choose another server.");
}
