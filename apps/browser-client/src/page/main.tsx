// The site supplies the page and engine. The chosen host supplies the game data and socket.
import { MODS, modOf, siteMods } from "@nostalgia/protocol";
import { createRoot } from "react-dom/client";
import "@/app/globals.scss";
import "../costume/page.scss";
import { GameScreen } from "@/components/game/GameScreen";
import { memoryStorage, openProfileBook } from "@/lib/game/setup/profileBook";
import { touchesProfiles } from "@/lib/game/setup/profileStore";
import { hostConnection } from "@/lib/game/transport/webTransport";
import { askHost, passwordDoor } from "@/lib/game/serverPassword";
import { contentReader, installDownloads } from "@/lib/game/engine/downloads";
import { leaveNote } from "../../../play/src/page/back";
import { Offline } from "../../../play/src/page/Offline";
import { brandOf } from "../costume/brand";
import { costumeOf, titleOf, wear } from "../costume/costume";
import { cameFrom, exitTo, inviteLink, isLocal } from "../place";
import { countPlayers, DOWNLOADS, joinPlace, loadServer } from "./join";

function storage(kind: "localStorage" | "sessionStorage"): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

const site = costumeOf(
  location.search,
  siteMods.map((mod) => MODS[mod].game),
);
wear(site, document.documentElement);
const brand = brandOf(site);
const from = cameFrom(location.search, site);
const exit = exitTo(from);
const root = createRoot(document.getElementById("root")!);
const get = (url: string, init: RequestInit) =>
  fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(15000) });
const place = await joinPlace(location.search, get, isLocal(location.hostname)).catch(() => undefined);
if (!place)
  root.render(
    <Offline
      message="This server isn't listed for web play right now. Try the downloaded client or choose another server."
      exit={exit}
      brand={brand}
    />,
  );
else if (typeof WebTransport === "undefined")
  root.render(
    <Offline
      message="Web play needs a browser with WebTransport support. Update your browser or use the downloaded client."
      exit={exit}
      brand={brand}
    />,
  );
else {
  const host = hostConnection(place);
  window.addEventListener("pagehide", () => host.close());
  const contentBase = `${place.base}content/`;
  const load = await loadServer(host.get, place);
  if (load.kind === "offline") root.render(<Offline message={load.message} exit={exit} brand={brand} />);
  else {
    document.title = titleOf(load.server.name, from);
    const mod = modOf(load.server.mode);
    // Answer the WebAssembly engine's emulated HTTP downloads over this same session.
    installDownloads(contentReader(host.get, contentBase), mod);
    const session = storage("sessionStorage");
    const book = openProfileBook({
      local: storage("localStorage") ?? memoryStorage(),
      session: session ?? memoryStorage(),
      // A profile's admin secret is its own on each server.
      server: place.address,
      watch: (onChange) => {
        const onStorage = (e: StorageEvent) => {
          if (e.storageArea === window.localStorage && touchesProfiles(e.key)) onChange();
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
      },
    });
    root.render(
      <GameScreen
        server={load.server}
        name={book.tab().profile?.setup.name ?? "Player"}
        contentBase={contentBase}
        logoSource={{ base: contentBase, get: host.get }}
        bridge={{ kind: "link", open: host.open }}
        exit={{
          ...exit,
          onEnded: (reason) => leaveNote(session, { server: load.server.name, reason }),
        }}
        brand={brand}
        countPlayers={(signal) => countPlayers(host.get, place, signal)}
        setup={{ book }}
        password={
          load.locked
            ? passwordDoor({ storage: session, server: place.address, ask: askHost(host.get, place.base) })
            : undefined
        }
        pictures="/maps"
        builds={{ base: new URL(`build/${mod}/`, location.href).href, ...NOSTALGIA_BUILDS[mod] }}
        menu={{ invite: inviteLink(location.origin + location.pathname, place.address, from), appHref: DOWNLOADS }}
      />,
    );
  }
}
