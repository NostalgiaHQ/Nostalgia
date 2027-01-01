// The site's page for playing an OpenArena server: the web client's screen for the game. The site supplies the page, the
// engine and the characters' pictures; the server's own host supplies the packs of the maps that are played and carries the
// game's packets, over one direct connection. scripts/page.ts bundles it, apart from the other games' pages. Its
// costume, for players from the game's own site, is the screen's own (components/openarena/_costume.scss).
import { createRoot } from "react-dom/client";
import "../../../play/src/quake3/page.scss";
import "./fonts.scss";
import { OpenArenaOffline } from "@/components/openarena/OpenArenaOffline";
import { OpenArenaScreen } from "@/components/openarena/OpenArenaScreen";
import { adminKey } from "@/lib/game/adminKey";
import { keepOnDevice } from "@/lib/game/content/store";
import { askHost, passwordDoor } from "@/lib/game/serverPassword";
import { hostConnection } from "@/lib/game/transport/webTransport";
import { openSession } from "@/lib/openarena/game";
import { loadServer, placeIn } from "@/lib/openarena/server";
import { keepSetup, readSetup } from "@/lib/openarena/setup";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { listPacks, loadPacks, openPackStore } from "@/lib/shared/packs";
import { ART } from "../../../play/src/openarena/art";
import { openarena } from "../../../server/src/games/openarena/game.ts";
import { GPL } from "../../../server/src/games/openarena/licence.ts";
import { brandOf } from "../costume/brand";
import { costumeOf, titleOf, wear } from "../costume/costume";
import { cameFrom, exitTo, inviteLink, isLocal } from "../place";
import { type DirectPlace, directPlace, hostGet, loadPlace } from "../direct/join";
import { pageStorage, tabStorage } from "../../../play/src/page/storage";

const site = costumeOf(location.search, ["openarena"]);
wear(site, document.documentElement);
const from = cameFrom(location.search, site);
const exit = exitTo(from);
const root = createRoot(document.getElementById("root")!);
const offline = (message: string) => root.render(<OpenArenaOffline message={message} exit={exit} />);

async function show(place: DirectPlace<"openarena">): Promise<void> {
  const host = hostConnection(place);
  window.addEventListener("pagehide", () => host.close());
  const load = await loadPlace(loadServer, host.get, place);
  if (load.kind === "offline") return offline(load.message);
  const { server } = load;
  const mode = openarena.modes.find(({ id }) => id === server.mode);
  // On the root, beside the theme: the light theme has darker accents for each mode.
  document.documentElement.dataset.mode = server.mode;
  document.title = titleOf(server.name, from);
  const storage = pageStorage();
  const get = hostGet(host.get, place);
  const store = openPackStore(typeof caches === "undefined" ? undefined : caches, "openarena");
  root.render(
    <OpenArenaScreen
      server={{ ...server, modeName: mode?.name ?? "OpenArena" }}
      picture={mode?.picture ? `${ART}/${mode.picture}.webp` : null}
      art={ART}
      setup={readSetup(storage)}
      licence={GPL}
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
          place: async () => placeIn(await loadPlace(loadServer, host.get, place)),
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

if (typeof WebTransport === "undefined")
  offline("Web play needs a browser with WebTransport support. Update your browser, then try again.");
else {
  const get = (url: string, init: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  const place = await directPlace("openarena", location.search, get, isLocal(location.hostname)).catch(() => undefined);
  if (place) await show(place);
  else offline("This server isn't listed for web play right now. Choose another server.");
}
