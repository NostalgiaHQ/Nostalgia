// OpenArena's page (openarena.html): the web app's screen for the game, joining the server the launcher got ready as the
// profile picked there (join.ts's ticket), with the character the profile has. The server's host sends the packs of the
// maps that are played and carries the game's packets over one direct connection, as on the site's page
// (apps/browser-client/src/openarena), and the packs stay on this computer. The window plays it full screen
// (src/main/main.ts); leaving goes back to the launcher.
import { createRoot } from "react-dom/client";
import "../../../../play/src/quake3/page.scss";
import "../../../../play/src/openarena/fonts.scss";
import { OpenArenaOffline } from "@/components/openarena/OpenArenaOffline";
import { OpenArenaScreen } from "@/components/openarena/OpenArenaScreen";
import { keepOnDevice } from "@/lib/game/content/store";
import { openProfileBook } from "@/lib/game/setup/profileBook";
import { hostConnection } from "@/lib/game/transport/webTransport";
import { openSession } from "@/lib/openarena/game";
import { loadServer, placeIn } from "@/lib/openarena/server";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { listPacks, loadPacks, openPackStore } from "@/lib/shared/packs";
import { hostGet, loadPlace } from "../../../../browser-client/src/direct/join";
import { openarena } from "../../../../server/src/games/openarena/game.ts";
import { GPL } from "../../../../server/src/games/openarena/licence.ts";
import { inviteLink, type OpenArenaTicket, passLink, readTicket } from "../join";
import { ART } from "../pictures";
import { serverPasswordDoor } from "../serverPassword";
import { keepOpenArena, readOpenArena } from "./settings";

const EXIT = { href: "index.html", label: "Back to servers" };
/** The address kept packs have: the browser's cache takes no app:// one. Nothing is ever fetched from it. */
const PACKS = "https://packs.nostalgia.invalid";

const api = window.nostalgia;
const root = createRoot(document.getElementById("root")!);

async function show({ address, base, fingerprints, profile, locked, server: listed }: OpenArenaTicket): Promise<void> {
  document.title = `${listed.name} · Nostalgia`;
  document.documentElement.dataset.mode = listed.mode ?? "oaffa";
  const place = { address, base, fingerprints, port: Number(address.split(":")[1]) };
  const host = hostConnection(place);
  window.addEventListener("pagehide", () => host.close());
  const load = await loadPlace(loadServer, host.get, place);
  if (load.kind === "offline") return root.render(<OpenArenaOffline message={load.message} exit={EXIT} />);
  const { server } = load;
  const mode = openarena.modes.find(({ id }) => id === server.mode);
  document.documentElement.dataset.mode = server.mode;
  const get = hostGet(host.get, place);
  const store = openPackStore(caches, "openarena", PACKS);
  const book = openProfileBook({ local: localStorage, session: sessionStorage, server: address });
  const name = book.open(profile)?.setup.name ?? "";
  root.render(
    <OpenArenaScreen
      server={{ ...server, modeName: mode?.name ?? "OpenArena" }}
      picture={mode?.picture ? `${ART}/${mode.picture}.webp` : null}
      art={ART}
      setup={readOpenArena(localStorage, profile, name)}
      licence={GPL}
      keep={(setup) => keepOpenArena(localStorage, profile, setup)}
      password={locked || server.locked ? serverPasswordDoor(api, sessionStorage, address) : undefined}
      open={(setup, box, canvas, serverPassword) =>
        openSession({
          setup,
          adminKey: book.adminKey(profile),
          serverPassword,
          box,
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
      invite={inviteLink({ game: "openarena", address })}
      exit={EXIT}
      client={{ quit: { run: () => api.app.quit(), keys: api.platform === "darwin" ? "⌘Q" : undefined } }}
    />,
  );
}

const ticket = readTicket(sessionStorage, "openarena");
if (!ticket) location.replace(EXIT.href);
else {
  // A nostalgia:// link mid-match: leaving for its server is the player's call.
  api.links.onLink(() => {
    void api.links.take().then((next) => {
      if (!next || next === ticket.address) return;
      if (!confirm(`A nostalgia:// link asks to join ${next}. Leave ${ticket.server.name} for it?`)) return;
      passLink(sessionStorage, next);
      location.assign(EXIT.href);
    });
  });
  await show(ticket).catch((error: unknown) => {
    console.error("[openarena]", error);
    root.render(<OpenArenaOffline message="The game server didn't answer. Try again in a minute." exit={EXIT} />);
  });
}
