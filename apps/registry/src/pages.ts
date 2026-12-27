// The servers, written into the site's pages before they are sent: search engines and visitors get them with the page,
// not after a script. The pages mark the places (apps/site: data-playing, data-block, data-rows and so on) and
// apps/site/src/lib/rows.ts writes what goes there. This says what goes where; index.ts applies it with HTMLRewriter.
import type { ListedGameServer } from "@nostalgia/protocol";
import { inOrder, isPlaying, playingCount, playingRows, serverRow } from "@nostalgia/site/src/lib/rows";
import { count, GAME_ORDER, totals } from "@nostalgia/site/src/lib/servers";

/** The pages that show servers. wrangler.jsonc's run_worker_first names the same ones, so no other page costs a request. */
export const showsServers = (pathname: string): boolean =>
  pathname === "/" || pathname === "/servers/" || /^\/games\/[a-z0-9-]+\/$/.test(pathname);

/** The part of HTMLRewriter's element this needs. */
export type Place = {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): unknown;
  removeAttribute(name: string): unknown;
  setInnerContent(content: string, options?: { html?: boolean }): unknown;
};
export type Filling = { selector: string; write: (place: Place) => void };

/** What to put where, for a list of servers. A place whose attribute names nothing known stays as it is. */
export function fillings(servers: readonly ListedGameServer[]): Filling[] {
  const games = GAME_ORDER.map((game) => {
    const own = inOrder(servers.filter((server) => server.game === game));
    return { game, own, online: totals(own) };
  });
  return [
    {
      selector: "[data-playing]",
      write(place) {
        const playing = place.getAttribute("data-playing");
        if (!isPlaying(playing)) return;
        place.setInnerContent(String(playingRows(servers, playing)), { html: true });
        place.setAttribute("data-filled", "");
      },
    },
    {
      selector: "[data-playing-count]",
      write(place) {
        const playing = place.getAttribute("data-playing-count");
        if (isPlaying(playing)) place.setInnerContent(playingCount(servers, playing));
      },
    },
    // The Servers page: a block for each game that has servers. One without stays hidden until the script says so.
    ...games.flatMap(({ game, own, online }): Filling[] => [
      {
        selector: `[data-people="${game}"]`,
        write: (place) => place.setInnerContent(count(online.people, "player")),
      },
      ...(own.length === 0
        ? []
        : [
            { selector: `[data-block="${game}"]`, write: (place: Place) => place.removeAttribute("hidden") },
            {
              selector: `[data-rows="${game}"]`,
              write: (place: Place) =>
                place.setInnerContent(own.map((server) => String(serverRow(server))).join(""), { html: true }),
            },
            {
              selector: `[data-online="${game}"]`,
              write: (place: Place) =>
                place.setInnerContent(`${count(online.people, "player")} on ${count(online.servers, "server")}`),
            },
          ]),
    ]),
    {
      selector: "[data-loading]",
      write: (place) => place.setInnerContent(servers.length === 0 ? "No servers online right now." : ""),
    },
  ];
}
