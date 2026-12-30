// The game page (game.html): the web app's game screen (apps/web GameScreen, every Nostalgia overlay with it), joining the
// server the launcher got ready, as the profile picked there (join.ts's ticket). Datagrams go over UDP from the main
// process (transport.ts), and the game files come from this computer (store.ts), the engine's own downloads too
// (downloads.ts). The window plays it full screen, and keeps it so (src/main/main.ts): its Esc menu has no way out of
// full screen, but Quit; leaving goes back to the launcher, in its window.
import { modOf } from "@nostalgia/protocol";
import { createRoot } from "react-dom/client";
import "@/app/globals.scss";
import { GameScreen } from "@/components/game/GameScreen";
import { memoryStorage, openProfileBook } from "@/lib/game/setup/profileBook";
import { touchesProfiles } from "@/lib/game/setup/profileStore";
import { contentReader, installDownloads } from "@/lib/game/engine/downloads";
import { inviteLink, leaveNote, passLink, readGoldSrcTicket } from "../join";
import { PICTURES } from "../pictures";
import { serverPasswordDoor } from "../serverPassword";
import { localStore } from "../store";
import { linkTransport } from "../transport";

const LAUNCHER = "index.html";
const api = window.nostalgia;

function storage(kind: "localStorage" | "sessionStorage"): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

const session = storage("sessionStorage");
const ticket = readGoldSrcTicket(session);
if (!ticket) location.replace(LAUNCHER);
else {
  const { address, contentBase, profile, password, server } = ticket;
  document.title = `${server.name} · Nostalgia`;
  // A server that names no mode is one of its game's all the same: the mode says which game the engine runs.
  const mode = ticket.game === "hldm" && modOf(server.mode) !== "valve" ? "hlffa" : server.mode;
  // The engine's own downloads come from this computer (downloads.ts). Its class stands in for the browser's: SOCKFS
  // asks only for what DownloadSocket has.
  installDownloads(contentReader(window.fetch.bind(window), contentBase), modOf(mode));
  const book = openProfileBook({
    local: storage("localStorage") ?? memoryStorage(),
    session: session ?? memoryStorage(),
    // A profile's admin secret is its own on each server, as on the site.
    server: address,
    watch: (onChange) => {
      const onStorage = (e: StorageEvent) => {
        if (e.storageArea === window.localStorage && touchesProfiles(e.key)) onChange();
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
  });
  // A nostalgia:// link mid-match: leaving for its server is the player's call.
  api.links.onLink(() => {
    void api.links.take().then((next) => {
      if (!next || next === address) return;
      if (!confirm(`A nostalgia:// link asks to join ${next}. Leave ${server.name} for it?`)) return;
      passLink(session, next);
      location.assign(LAUNCHER);
    });
  });
  createRoot(document.getElementById("root")!).render(
    <GameScreen
      server={{ id: address, amxx: false, ...server, mode }}
      name={book.open(profile)?.setup.name ?? "Player"}
      contentBase={contentBase}
      bridge={{ kind: "link", open: () => linkTransport(api.game, address) }}
      exit={{
        href: LAUNCHER,
        label: "Back to servers",
        onEnded: (reason) => leaveNote(session, { server: server.name, reason }),
      }}
      countPlayers={async () => {
        const probe = await api.servers.probe(address);
        return probe && { players: probe.players, slots: probe.slots, map: probe.map };
      }}
      setup={{ book, profile: { id: profile, password } }}
      password={ticket.locked ? serverPasswordDoor(api, session, address) : undefined}
      pictures={PICTURES}
      store={async () => localStore(contentBase)}
      keptFullscreen
      menu={{
        invite: inviteLink(ticket),
        quit: { run: () => api.app.quit(), keys: api.platform === "darwin" ? "⌘Q" : undefined },
      }}
    />,
  );
}
