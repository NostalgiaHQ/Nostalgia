// Quake III Arena's page (quake3.html): the web app's screen for the game, joining the server the launcher got ready as the
// profile picked there (join.ts's ticket). The server's host sends the game's files and carries its packets over one
// direct connection, as on the site's page (apps/browser-client/src/quake3), and the files stay on this computer. The
// window plays it full screen (src/main/main.ts); leaving goes back to the launcher.
import { createRoot } from "react-dom/client";
import "../../../../play/src/quake3/page.scss";
import { Quake3Offline } from "@/components/quake3/Quake3Offline";
import { Quake3Screen } from "@/components/quake3/Quake3Screen";
import { keepOnDevice } from "@/lib/game/content/store";
import { openProfileBook } from "@/lib/game/setup/profileBook";
import { hostConnection } from "@/lib/game/transport/webTransport";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { ownFileFor } from "@/lib/quake3/ownFile";
import { listPacks, loadPacks, openPackStore } from "@/lib/shared/packs";
import { loadServer } from "@/lib/quake3/server";
import { openSession } from "@/lib/quake3/session";
import { hostGet, loadPlace } from "../../../../browser-client/src/direct/join";
import { quake3 } from "../../../../server/src/games/quake3/game.ts";
import { ID_LICENCE } from "../../../../server/src/games/quake3/licence.ts";
import { inviteLink, passLink, type Quake3Ticket, readTicket } from "../join";
import { ART } from "../pictures";
import { serverPasswordDoor } from "../serverPassword";
import { keepQuake3, readQuake3 } from "./settings";

const EXIT = { href: "index.html", label: "Back to servers" };
/** How long the server has to list its packs before the page opens. It reads each once, the largest for a second. */
const LIST_MS = 15_000;
/** The address kept packs have: the browser's cache takes no app:// one. Nothing is ever fetched from it. */
const PACKS = "https://packs.nostalgia.invalid";

const api = window.nostalgia;
const root = createRoot(document.getElementById("root")!);

async function show({ address, base, fingerprints, profile, locked, server: listed }: Quake3Ticket): Promise<void> {
  document.title = `${listed.name} · Nostalgia`;
  document.documentElement.dataset.mode = listed.mode ?? "q3ffa";
  const place = { address, base, fingerprints, port: Number(address.split(":")[1]) };
  const host = hostConnection(place);
  window.addEventListener("pagehide", () => host.close());
  const load = await loadPlace(loadServer, host.get, place);
  if (load.kind === "offline") return root.render(<Quake3Offline message={load.message} exit={EXIT} />);
  const { server } = load;
  const mode = quake3.modes.find(({ id }) => id === server.mode);
  document.documentElement.dataset.mode = server.mode;
  const get = hostGet(host.get, place);
  const store = openPackStore(caches, "quake3", PACKS);
  const own = await ownFileFor(server, () => listPacks(get, AbortSignal.timeout(LIST_MS)), store);
  const book = openProfileBook({ local: localStorage, session: sessionStorage, server: address });
  const name = book.open(profile)?.setup.name ?? "";
  root.render(
    <Quake3Screen
      server={{ ...server, modeName: mode?.name ?? "" }}
      picture={mode?.picture ? `${ART}/${mode.picture}.webp` : null}
      setup={readQuake3(localStorage, profile, name)}
      own={own}
      licence={ID_LICENCE}
      keep={(setup) => keepQuake3(localStorage, profile, setup)}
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
        })
      }
      look={async () => {
        const now = await loadPlace(loadServer, host.get, place);
        return now.kind === "ready" ? { map: now.server.map, players: now.server.players } : null;
      }}
      invite={inviteLink({ game: "quake3", address })}
      exit={EXIT}
      client={{ quit: { run: () => api.app.quit(), keys: api.platform === "darwin" ? "⌘Q" : undefined } }}
    />,
  );
}

const ticket = readTicket(sessionStorage, "quake3");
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
    console.error("[quake3]", error);
    root.render(<Quake3Offline message="The game server didn't answer. Try again in a minute." exit={EXIT} />);
  });
}
