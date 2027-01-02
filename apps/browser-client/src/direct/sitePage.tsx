// The site's page for a game that connects by itself, around the game's own screen: the costume of the site its player came
// from, the server the address names, and what the browser keeps for it. Each game's main.tsx has the rest.
import type { ComponentType, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { FromSite, GameSite } from "@nostalgia/protocol/gameSites";
import { adminKey } from "@/lib/game/adminKey";
import { askHost, passwordDoor } from "@/lib/game/serverPassword";
import { hostConnection } from "@/lib/game/transport/webTransport";
import { pageStorage, tabStorage } from "../../../play/src/page/storage";
import { brandOf } from "../costume/brand";
import { costumeOf, titleOf, wear } from "../costume/costume";
import { cameFrom, exitTo, inviteLink, isLocal, type Place } from "../place";
import { directPlace } from "./join";
import { type DirectServer, type Host, openDirect, type PageGame } from "./page";

type Visit = {
  host: Host;
  /** What the browser and the tab keep, or null where it refuses. */
  storage: Storage | null;
  tab: Storage | null;
  caches: Pick<CacheStorage, "open"> | undefined;
  /** This page's address, without query or hash. */
  page: string;
  /** The site whose costume the page wears, and where its player came from. */
  site?: GameSite | undefined;
  from?: FromSite | undefined;
};

/** The server at `place` with what its page on the site needs, or why it can't be joined. */
export async function openSitePage<S extends DirectServer>(
  game: PageGame<S>,
  place: Pick<Place<never>, "address" | "base" | "port">,
  { host, storage, tab, caches, page, site, from }: Visit,
) {
  const opened = await openDirect(game, place, { host, caches });
  if (opened.kind === "offline") return opened;
  const { address, base } = place;
  return {
    ...opened,
    storage,
    screen: {
      ...opened.screen,
      password: opened.server.locked
        ? passwordDoor({ storage: tab, server: address, ask: askHost(host.get, base) })
        : undefined,
      invite: inviteLink(page, address, from),
      exit: exitTo(from),
      brand: brandOf(site),
    },
    session: () => ({ ...opened.session(), adminKey: adminKey(storage, address) }),
  };
}
export type SitePage<S extends DirectServer> = Extract<Awaited<ReturnType<typeof openSitePage<S>>>, { kind: "ready" }>;

type Start<S extends DirectServer> = PageGame<S> & {
  /** The game's page when there is no game to join. */
  Offline: ComponentType<{ message: string; exit: ReturnType<typeof exitTo> }>;
  /** Why the game can't be played on this device at all. */
  unsupported?: string | undefined;
};

/** Runs the page: joins the server its address names, with the screen `render` gives, or says why it can't. */
export async function startSitePage<S extends DirectServer>(
  { Offline, unsupported, ...game }: Start<S>,
  render: (page: SitePage<S>) => ReactNode | Promise<ReactNode>,
): Promise<void> {
  const { dataset } = document.documentElement;
  const site = costumeOf(location.search, [game.id]);
  wear(site, document.documentElement);
  const from = cameFrom(location.search, site);
  const root = createRoot(document.getElementById("root")!);
  const offline = (message: string) => root.render(<Offline message={message} exit={exitTo(from)} />);
  if (unsupported) return offline(unsupported);
  if (typeof WebTransport === "undefined")
    return offline("Web play needs a browser with WebTransport support. Update your browser, then try again.");
  const get = (url: string, init: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  const place = await directPlace(game.id, location.search, get, isLocal(location.hostname)).catch(() => undefined);
  if (!place) return offline("This server isn't listed for web play right now. Choose another server.");
  const host = hostConnection(place);
  window.addEventListener("pagehide", () => host.close());
  const page = await openSitePage(game, place, {
    host,
    storage: pageStorage(),
    tab: tabStorage(),
    caches: typeof caches === "undefined" ? undefined : caches,
    page: location.origin + location.pathname,
    site,
    from,
  });
  if (page.kind === "offline") return offline(page.message);
  // On the root, beside the theme: the light theme has darker accents for each mode.
  dataset.mode = page.server.mode;
  document.title = titleOf(page.server.name, from);
  root.render(await render(page));
}
