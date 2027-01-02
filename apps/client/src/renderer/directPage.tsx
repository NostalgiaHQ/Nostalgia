// The window's page for a game that connects by itself, around the game's own screen: the server the launcher got ready,
// joined as the profile picked there (join.ts's ticket). The server's host sends the game's files and carries its packets
// over one direct connection, as on the site's page (apps/browser-client/src/direct), and the files stay on this
// computer. The window plays it full screen (src/main/main.ts); leaving goes back to the launcher. Each game's main.tsx
// has the rest.
import type { ComponentType, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { DirectGame } from "@nostalgia/protocol/joins";
import { openProfileBook } from "@/lib/game/setup/profileBook";
import { hostConnection } from "@/lib/game/transport/webTransport";
import { type DirectServer, type Host, openDirect, type PageGame } from "../../../browser-client/src/direct/page";
import type { ClientApi } from "../shared/api";
import { inviteLink, type JoinTicket, passLink, readTicket } from "./join";
import { serverPasswordDoor } from "./serverPassword";

const EXIT = { href: "index.html", label: "Back to servers" };
/** The address kept packs have: the browser's cache takes no app:// one. Nothing is ever fetched from it. */
const PACKS = "https://packs.nostalgia.invalid";

export type DirectTicket = Extract<JoinTicket, { game: DirectGame }>;

type Desk = {
  host: Host;
  api: Pick<ClientApi, "platform"> & {
    app: Pick<ClientApi["app"], "quit">;
    game: Pick<ClientApi["game"], "checkPassword">;
  };
  /** What the app keeps, and what the window keeps until it closes. */
  storage: Storage;
  tab: Storage;
  caches: Pick<CacheStorage, "open">;
};

/** The game's port in the address the launcher joined. */
const portOf = (address: string): number => Number(address.split(":")[1]);

/** The ticket's server with what its page in the window needs, or why it can't be joined. */
export async function openClientPage<S extends DirectServer>(
  game: PageGame<S>,
  { address, base, profile, locked }: Pick<DirectTicket, "address" | "base" | "profile" | "locked">,
  { host, api, storage, tab, caches }: Desk,
) {
  const opened = await openDirect(game, { base, port: portOf(address) }, { host, caches, packs: PACKS });
  if (opened.kind === "offline") return opened;
  const book = openProfileBook({ local: storage, session: tab, server: address });
  return {
    ...opened,
    storage,
    /** The profile playing, and its name. */
    profile,
    name: book.open(profile)?.setup.name ?? "",
    screen: {
      ...opened.screen,
      password: locked || opened.server.locked ? serverPasswordDoor(api, tab, address) : undefined,
      invite: inviteLink({ game: game.id, address }),
      exit: EXIT,
      client: { quit: { run: () => api.app.quit(), keys: api.platform === "darwin" ? "⌘Q" : undefined } },
    },
    session: () => ({ ...opened.session(), adminKey: book.adminKey(profile) }),
  };
}
export type ClientPage<S extends DirectServer> = Extract<
  Awaited<ReturnType<typeof openClientPage<S>>>,
  { kind: "ready" }
>;

type Start<S extends DirectServer> = PageGame<S> & {
  /** The mode whose colours the page has until the server says its own, if the list didn't either. */
  firstMode: string;
  /** The game's page when there is no game to join. */
  Offline: ComponentType<{ message: string; exit: typeof EXIT }>;
};

/** A nostalgia:// link mid-match: leaving for its server is the player's call. */
function watchLinks(api: ClientApi, { address, server }: DirectTicket): void {
  api.links.onLink(() => {
    void api.links.take().then((next) => {
      if (!next || next === address) return;
      if (!confirm(`A nostalgia:// link asks to join ${next}. Leave ${server.name} for it?`)) return;
      passLink(sessionStorage, next);
      location.assign(EXIT.href);
    });
  });
}

/** Runs the page: joins the ticket's server, with the screen `render` gives, or says why it can't. */
export async function startClientPage<S extends DirectServer>(
  { firstMode, Offline, ...game }: Start<S>,
  render: (page: ClientPage<S>) => ReactNode | Promise<ReactNode>,
): Promise<void> {
  const api = window.nostalgia;
  const ticket = readTicket(sessionStorage, game.id);
  if (!ticket) return location.replace(EXIT.href);
  watchLinks(api, ticket);
  const root = createRoot(document.getElementById("root")!);
  const offline = (message: string) => root.render(<Offline message={message} exit={EXIT} />);
  const { dataset } = document.documentElement;
  document.title = `${ticket.server.name} · Nostalgia`;
  dataset.mode = ticket.server.mode ?? firstMode;
  try {
    const host = hostConnection(ticket);
    window.addEventListener("pagehide", () => host.close());
    const page = await openClientPage(game, ticket, { host, api, storage: localStorage, tab: sessionStorage, caches });
    if (page.kind === "offline") return offline(page.message);
    dataset.mode = page.server.mode;
    root.render(await render(page));
  } catch (error) {
    console.error(`[${game.id}]`, error);
    offline("The game server didn't answer. Try again in a minute.");
  }
}
