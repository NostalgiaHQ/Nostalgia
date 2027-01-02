// Enemy Territory's page (et.html): the web app's screen for the game, joining the server the launcher got ready as the
// profile picked there (join.ts's ticket). The server's host sends the game's files and carries its packets over one
// direct connection, as on the site's page (apps/browser-client/src/et), and the files stay on this computer. The window
// plays it full screen (src/main/main.ts); leaving goes back to the launcher.
import { createRoot } from "react-dom/client";
import "../../../../play/src/et/page.scss";
import { EtOffline } from "@/components/et/EtOffline";
import { EtScreen } from "@/components/et/EtScreen";
import { fetchEngine, startEngine } from "@/lib/et/engine";
import { openHud } from "@/lib/et/hud/link";
import { loadServer } from "@/lib/et/server";
import { openSession } from "@/lib/et/session";
import { keepOnDevice } from "@/lib/game/content/store";
import { openProfileBook } from "@/lib/game/setup/profileBook";
import { hostConnection } from "@/lib/game/transport/webTransport";
import { listPacks, loadPacks, openPackStore } from "@/lib/shared/packs";
import { hostGet, loadPlace } from "../../../../browser-client/src/direct/join";
import { et } from "../../../../server/src/games/et/game.ts";
import { ET_LICENCE } from "../../../../server/src/games/et/licence.ts";
import { type EtTicket, inviteLink, passLink, readTicket } from "../join";
import { ART } from "../pictures";
import { serverPasswordDoor } from "../serverPassword";
import { keepEt, readEt } from "./settings";

const EXIT = { href: "index.html", label: "Back to servers" };
/** The address kept packs have: the browser's cache takes no app:// one. Nothing is ever fetched from it. */
const PACKS = "https://packs.nostalgia.invalid";

const api = window.nostalgia;
const root = createRoot(document.getElementById("root")!);

async function show({ address, base, fingerprints, profile, locked, server: listed }: EtTicket): Promise<void> {
  document.title = `${listed.name} · Nostalgia`;
  document.documentElement.dataset.mode = listed.mode ?? "etobj";
  const place = { address, base, fingerprints, port: Number(address.split(":")[1]) };
  const host = hostConnection(place);
  window.addEventListener("pagehide", () => host.close());
  const load = await loadPlace(loadServer, host.get, place);
  if (load.kind === "offline") return root.render(<EtOffline message={load.message} exit={EXIT} />);
  const { server } = load;
  const mode = et.modes.find(({ id }) => id === server.mode);
  document.documentElement.dataset.mode = server.mode;
  const get = hostGet(host.get, place);
  const store = openPackStore(caches, "et", PACKS);
  const book = openProfileBook({ local: localStorage, session: sessionStorage, server: address });
  const name = book.open(profile)?.setup.name ?? "";
  root.render(
    <EtScreen
      server={{ ...server, modeName: mode?.name ?? "" }}
      picture={mode ? `${ART}/${mode.picture}.webp` : null}
      setup={readEt(localStorage, profile, name)}
      licence={ET_LICENCE}
      keep={(setup) => keepEt(localStorage, profile, setup)}
      password={locked || server.locked ? serverPasswordDoor(api, sessionStorage, address) : undefined}
      open={(setup, box, canvas, serverPassword) =>
        openSession({
          setup,
          adminKey: book.adminKey(profile),
          serverPassword,
          box,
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
      invite={inviteLink({ game: "et", address })}
      exit={EXIT}
      client={{ quit: { run: () => api.app.quit(), keys: api.platform === "darwin" ? "⌘Q" : undefined } }}
    />,
  );
}

const ticket = readTicket(sessionStorage, "et");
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
    console.error("[et]", error);
    root.render(<EtOffline message="The game server didn't answer. Try again in a minute." exit={EXIT} />);
  });
}
