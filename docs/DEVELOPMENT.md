# Developing Nostalgia

One repository for Nostalgia Game Server (`apps/server`: the desktop app and the Docker image that host
Counter-Strike 1.6 servers) and the Nostalgia website, which lists those servers and lets people join them from the
browser. Theme: the glass look (`design/server-glass.html`); Counter-Strike's in-match screens keep the Retro Panel. Rules
for changing the code are in [AGENTS.md](../AGENTS.md).

## Layout

| Path | What it is |
| --- | --- |
| `apps/server` | Nostalgia Game Server: the Electron desktop app that runs CS 1.6 dedicated servers with AMX Mod X, and the Docker image with its web page. Own `package.json` and lockfile; not an npm workspace yet. See [apps/server/README.md](../apps/server/README.md). |
| `apps/client` | Nostalgia's game client: an Electron app that plays on Nostalgia's servers with the web client's screens: Counter-Strike, Half-Life and Day of Defeat over UDP from its main process, Quake III Arena over WebTransport. It opens `nostalgia://` links. Own `package.json` and lockfile. See [apps/client/README.md](../apps/client/README.md). |
| `apps/web` | The browser game client (`components/game`, `lib/game`), which the play page builds, and its development pages on Next.js 16. |
| `apps/play` | The play page the Docker image serves at `/play/`: the web client's game screen joining the image's server, and its server side (content and WebTransport access). |
| `apps/browser-client` | The site’s `/play/` pages, one for each game, and their engine builds. The browser connects directly to the selected game host. |
| `apps/registry` | Nostalgia's server list: a Cloudflare Worker with D1 that listed servers register with, and that checks them every few minutes. It serves the site too, with the servers written into its pages. |
| `apps/site` | The site's pages: an Astro site built to static files (home, servers, host guide, game modes, downloads, docs). |
| `packages/protocol` | Zod schemas and constants shared by everything: the registry's routes and payloads, the content manifest, player names. |
| `packages/theme` | The Retro Panel theme in SCSS (tokens, mixins, primitives, the app shell), the glass look (`scss/glass`), and the festive logo (`src/festive`): the days, their drawings and the card, shared by Nostalgia Server and the site. |
| `tools/dev-content`, `tools/dev-bridge` | Development-only file server, game server launcher and WebTransport-to-UDP bridge for the web client. |
| `tools/map-pictures` | Renders the maps' pictures for the server list, the loading screen and the radar from a game folder (below). |
| `tools/td-maps`, `tools/td-music` | Tower Defence's maps, rules and balance, and the loops of its two songs (below). |
| `tools/readme-art` | Makes the README's slideshows, thumbnails and cards from the site's screenshots (below). |
| `scripts/setup.ts` | `npm run setup`: everything a fresh clone needs. |
| `design/` | Theme, layout and logo option pages. |
| `docs/` | The README's pages (features, the desktop apps, Docker's guides), design notes, and the README's images in `docs/assets/readme`. |

## Clone and run

You need Node 24 or newer, git and your own Counter-Strike 1.6 game files. Valve's files are never committed: setup links them from a Steam install it
finds, or from a folder you name. Building AMX Mod X for the server app needs an Apple Silicon Mac with the Xcode
command line tools and python3.

```sh
git clone https://github.com/NostalgiaHQ/Nostalgia.git
cd Nostalgia
npm run setup                 # dependencies, .env, game data link, web client build
npm run setup -- --amxx       # Apple Silicon: also build AMX Mod X for the server app (a few minutes)
```

`npm run setup -- --game-data "/path/to/Half-Life"` points it at game files outside Steam (the folder holding `valve/` and `cstrike/`). Setup is safe to run again
after pulling changes.

### Nostalgia Game Server

```sh
npm run server               # builds and opens the app; first run: Install, then Browse to apps/server/server-data
npm run test:server
npm run build:amxx --prefix apps/server   # rebuild AMX Mod X after changing apps/server/native
```

See [apps/server/README.md](../apps/server/README.md) for plugins, game modes and packaging, and for the Docker
image (the same server with a web page, published to GHCR by CI).

#### Placing advertisements

The advertisement plugin hangs its picture at the spots in `apps/server/native/adverts/spots.ini`, and on Half-Life's and Day of
Defeat's maps at those in `halflife.ini` and `dod.ini` beside it: one on a map, two on a large one. `tools/map-pictures/src/adverts` works out good ones from a map file (`choose()`): plain upright walls over
everyone's reach, seen from many of the places players get to, over a door or in the middle of a wall where it can. It
can't tell a window or a sign painted into a wall's texture, so look at each one (`look()` draws it from a player's
eyes) before it goes in the file, and give it its wall's light (`wallLight()`) as the ninth number.
`apps/server/tests/advert-spots.test.ts` names the maps that have none.

Quake III Arena has no plugins: our fork's game code draws its signs, from a pack the server sends
(`apps/server/src/games/quake3/advert-pack.ts`). `tools/map-pictures/src/quake3` reads its maps for the same `choose()`,
and `quake3WallLight()` gives the ninth number. Only the free demo's four maps have spots.

On Counter-Strike's maps you can also place them in the game, with a development-only editor (`nostalgia_advert_editor.sma`), which is never in
the plugin catalog: it loads only when the server starts with `NOSTALGIA_ADVERT_EDITOR=1`.

1. Build AMX Mod X (`npm run build:amxx --prefix apps/server`) and start the dev server with the flag:
   `NOSTALGIA_ADVERT_EDITOR=1 npm run dev:server` (pick the map with `MAP=de_dust2`).
2. Join it from the web client (http://localhost:3000/dev/play) as an admin. Give yourself the admin role from the
   server console (`oa_grant`, or an invite code); moderators can't use the editor.
3. Say `/ad` (or type `nostalgia_ad` in the console) to open the menu:
   - **Place on the wall I look at** puts a 2:1 frame (256 x 128 units) on the wall in your sights, facing out of it.
   - **Pick the spot I look at** chooses the frame to edit; the new one is picked at once, and pulses.
   - **Move the picked spot** nudges it 8 units left, right, up or down, as you see it from the front.
   - **Resize the picked spot** changes it 16 units at a time, or shapes it 2:1, 4:3 or 1:1 at its width.
   - **Delete the spot I look at**, **Undo** (the last 12 changes) and **List the spots** (in the console).
4. Every change is saved at once to `<engine folder>/cstrike/addons/amxmodx/data/nostalgia_advert_spots.ini`, a section per
   map, so spots survive map changes and restarts. A map that has no section there is filled in from `spots.ini` when the
   server starts; a map whose spots you all deleted stays empty.
5. Merge the saved spots into the repo and commit `spots.ini`:
   `npm run adverts:import -w apps/server -- .cache/dev-server/engine`. It replaces the repo's spots for every map the
   editor saved, sorts them, prints the spots per map and lists the maps that still have none.

The merge is `mergeSpots` in `apps/server/src/main/advert.ts`, which takes parsed spots, so a converter for spots from
another source can use it unchanged. Without the flag nothing is installed and nothing is deleted: the editor stays
ready for maps added later.

### Web client

```sh
npm run dev:content           # http://127.0.0.1:4100  engine, client and the local game folder
npm run dev:server            # a real CS 1.6 server on 127.0.0.1:27115 (a headless server app, AMX Mod X included)
npm run dev:bridge            # http://127.0.0.1:4101  local tickets and WebTransport on UDP 4101
npm run dev:web               # http://localhost:3000  the web client's development pages
```

Then open http://localhost:3000/dev/play to join that server in the browser; http://localhost:3000 lists the other
development pages.
`AMXX_PLUGINS=war3ft npm run dev:server` adds plugins (catalog IDs from `apps/server/src/games/cs16/catalog.ts`),
`BOTS=6` adds YaPB bots that fill the server to six players once you join, and `MAP` and `SERVER_PORT` change the
map and port. AMX Mod X is built only for Apple Silicon; on other machines the dev server starts without plugins.
The dev server uses the server app's own launch code: it copies the engine from an installed server app or
downloads it, keeps it in `.cache/dev-server`, and reads game data through `-rodir`.

The [WebTransport experiment](../tools/dev-bridge/webtransport/README.md) runs a separate local browser test
against that game or a temporary Linux container. It checks file downloads, certificate fingerprints and gameplay.

### The Docker page without Docker

```sh
npm run dev:page --prefix apps/server   # http://localhost:8080  the image's control page and play pages
```

It gets what the image carries (both engines and the map pack) on its first run, and again when their pins move, builds
the pages and starts them. It keeps everything in `.cache/local-docker`, with `data` in place of the image's volume, and
its servers are never listed. A variable you set yourself wins, such as `NOSTALGIA_WEB_PORT` or `NOSTALGIA_DATA`.

### In VS Code

**Run and Debug** (`.vscode/launch.json`) starts each part above in a terminal of its own, with the debugger attached to
its Node processes, so breakpoints work:

| Entry | Starts |
| --- | --- |
| Everything | All of the parts below. Heavy: nine processes and their builds |
| Web client, with a game server | The web client's four parts; open http://localhost:3000/dev/play |
| Site, with its server list | The site with live reload at http://localhost:4321, and the Worker it asks for servers |
| Server, Game client, Site, Web client | One part on its own. The name says its address |

**Terminal > Run Task** (`.vscode/tasks.json`) has **Set up** for a fresh clone, each check, and **All checks**, which runs
them side by side and is the default test task. A new part goes in both the list and **Everything**;
`scripts/vscode.test.ts` checks that, and that every script the files name exists.

### Checks

`npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` and `npm run test:server`. A pre-commit hook
(husky and lint-staged, installed by `npm install`) lints the staged code and formats the staged files;
`npm run lint:fix` and `npm run format` do the whole repo.

## Releases

Work goes to `develop`, the default branch, and `main` holds what is released.

| | `develop` | `main` |
| --- | --- | --- |
| Gets | every pull request | `develop` when it's time for a release, and hotfixes |
| Docker image | `:dev` | `:latest`, `:2.30.0`, `:2.30`, `:2` |
| Desktop apps and game client | none | a release of their own |
| Version | the last release's next patch and the commits since, `2.30.1-dev.4` (`scripts/dev-version.ts`) | from the commits |
| The sites and the server list | no deploy | deployed after the release |

**To release**, open a pull request from `develop` to `main` and merge it with a merge commit. Never squash it: the
version and the notes come from develop's commits, and a squash would also make the next release conflict. `develop`
stays, and needs nothing merged back.

**For a hotfix**, branch from `main`, open the pull request against `main`, and once it's released merge `main` into
`develop` through a pull request, again with a merge commit.

A dev build may be broken. Try one beside your own server, on a volume of its own, as settings a newer build wrote may not
suit an older one, and with `NOSTALGIA_LISTED=0` unless it should be on the public list, which knows only released
games. Pushes that arrive while develop builds wait, and only the newest of them is built. To try develop's desktop apps,
start a CI run by hand with **desktop** ticked (below): they call themselves a dev build and don't look for updates.

The server app's version comes from the commits on `main` (semantic-release, `.releaserc.json`), and only from those
that change what it ships: `apps/server`, the play page (`apps/play`) and the browser client it builds from
(`apps/web/lib/game`, `apps/web/components/game`, the web app's icons and global styles, and the stock maps'
pictures in `apps/site/public/maps`), `packages/content`,
`packages/protocol`, `packages/theme`, the engine action and the licence, and Nostalgia's game client (`apps/client`,
with what it shares with the site: the list helpers `servers.ts` and `games.ts` in `apps/site/src/lib`, and how its play
page joins a server, `contract.ts`, `place.ts`, `direct/join.ts` and `direct/page.ts` in `apps/browser-client/src`) (`SHIPPED` in `scripts/server-release.ts`). A `feat` makes a minor release, a `fix` or `perf` a patch, a breaking change
(`feat!:` or `BREAKING CHANGE:`) a major one. After every check on main passes, CI tags the version, builds the
desktop apps for macOS (Apple Silicon), Windows and Linux on a draft GitHub release, adds the game client's
installers for the same three systems (`nostalgia-client-windows-x64.exe`, `nostalgia-client-macos-arm64.dmg`,
`nostalgia-client-linux-x64.AppImage`), publishes the Docker image under the same version and as `latest`, then
publishes the release. Commits that make no release publish no image,
so `latest` stays on the newest release. An older release's run that finishes late, or is run again, leaves `latest`
on the image and on GitHub where they are. The installers keep the same file names on every release
(`nostalgia-game-server-windows-x64.exe` and so on), so the README's `releases/latest/download/` links always fetch the
newest. Both desktop apps' version checks read the published releases from GitHub's API and show their notes in an
Updates drawer (`apps/server/src/main/updates.ts`, `apps/client/src/main/updates.ts`, both on
`packages/protocol/src/githubReleases.ts`), so a release's notes are what hosts and players read there: the subjects of
its `feat`, `fix`, `perf` and `revert` commits and its breaking changes, as semantic-release writes them. The game
client shows only the notes scoped to the game (`client`, `game`, `web`, `content`, `protocol`, `theme`, `maps`, or
none), and skips a release that has none. Renaming a release on GitHub gives it a headline there. The site and its services aren't versioned yet. A manual CI run with
**desktop** ticked builds the apps and the game client from any branch without releasing them.

## The server list

Nostalgia's server list is a Cloudflare Worker (`apps/registry`) with a D1 database; its routes and payloads are in
`packages/protocol/src/registry.ts`.

1. A listed server (General > Who can join > **Internet, listed publicly**, or the Docker image unless
   `NOSTALGIA_LISTED=0`) shares a TCP listener on port 27023 that answers
   `GET /servers/<gamePort>/nostalgia/status?nonce=…` with its name, map, players, game mode and the nonce. Then it sends
   `POST /api/servers` with its game and services ports and WebTransport fingerprints. Workers can't send UDP, so this TCP reply stands in for the game's own query.
   The mode ids (`GAME_MODES`: `classic`, `zombie`, `war3`, `csdm`, `gungame`, `td`) are what released servers send, so
   they're never renamed and a new one is appended; a missing or unknown mode is listed as `unknown` rather than
   refused.
2. The Worker takes the address from `CF-Connecting-IP` (IPv4 only, no private ranges, at most 8 servers per
   address), checks the status reply, and answers `201` with an id and a token, or `422` with what to fix, which the
   app shows under its address. The app registers again every 30 minutes and on each start.
3. A cron trigger checks every server once every 3 minutes, 40 per run, 5 at a time. After two failed checks a
   server drops off `GET /api/servers` (cached for 30 seconds); after an hour without an answer it's forgotten.
4. When the server stops, the app sends `DELETE /api/servers/{id}` with its token.

`NOSTALGIA_REGISTRY` points the app at another list (`0` turns it off); tests always set it to `0`. To try it locally,
run the Worker in workerd and let it check private addresses:

```sh
cd apps/registry
npx wrangler d1 migrations apply nostalgia --local
npm run dev -- --var ALLOW_PRIVATE:1                     # builds the site, then http://127.0.0.1:8787
curl "http://127.0.0.1:8787/__scheduled?cron=*+*+*+*+*"   # runs the checks once
```

Then start the server app with `NOSTALGIA_REGISTRY=http://127.0.0.1:8787/api/servers`.

CI deploys it: each run on main, after the release if there is one, applies new migrations to the D1 database, then builds the
site and deploys it with the Worker (the `site` job in `.github/workflows/ci.yml`). The old Worker serves until the
deploy, so a migration may only add tables and columns. The job needs two repository settings:

- the secret `CLOUDFLARE_API_TOKEN`: a Cloudflare API token from the "Edit Cloudflare Workers" template, with
  Account > D1 > Edit added, limited to the account and the zones of nostalgia-games-server.download and
  the six games' sites and frag16.com (a domain added to `gameSites.ts` needs its zone added to the token first);
- the variable `CLOUDFLARE_ACCOUNT_ID`: that account's id.

To deploy by hand, log in with `npx wrangler login` to the Cloudflare account that holds nostalgia-games-server.download; its database id
and route are in `apps/registry/wrangler.jsonc`. Run `npm run migrate -w @nostalgia/registry` when there's a new
migration, then `npm run deploy -w @nostalgia/registry`, which builds the site first. It all fits Cloudflare's free plan, up to
about 100 listed servers: each check writes two rows (the row and its index) against D1's 100,000 a day, and a run
checks 40 servers a minute.

## The games' own sites

browser-cstrike.win, browser-quake.win, browser-halflife.win, browser-dayofdefeat.win, browser-enemy-territory.win and
browser-openarena.win (`apps/game-sites`, `design/browser-sites.html`, `design/day-of-defeat-site.html`,
`design/enemy-territory-site.html` and `design/openarena-site.html`) each list one game's servers in that game's own kind of menu, and open them on the main site's play page. One Astro build makes a
folder for each, and one Worker, `nostalgia-game-sites`, serves the folder of the domain it's asked at with the servers
written in. It reads the list from the main site's Worker over a service binding, so it has no database, and shows only
servers a browser can join. The sites are named once, in `packages/protocol/src/gameSites.ts`. The links they make end in
`&from=<site>`.

Enemy Territory's is a field radio and no menu, so it has a page (`src/pages/enemyterritory`), styles (`styles/radio.scss`)
and a script (`scripts/radio.ts`) of its own. So has OpenArena's (`src/pages/openarena`, `styles/fighter.scss`,
`scripts/fighter.ts`): a character of the game's beside the list, and a colour, for the mode of the chosen server
(`lib/fighter.ts`). Its pictures are the play page's (`apps/play/src/openarena/art`). What all six share is the page's frame (`components/Page.astro`), the list's
logic (`lib/view.ts`) and the script that runs it (`scripts/list.ts`). Where a server stands on the radio's scale, and which
names have room there, is worked out in `lib/scale.ts`. That site shows no picture of the game, only our own.

The play page wears that site's costume (`apps/browser-client/src/costume`; OpenArena's is its screen's own select screen,
`apps/web/components/openarena/_costume.scss`): its windows, lettering and mark, always
dark, with every way out leading back to the site. The match and its HUD look the same for everyone. A costume only sets
custom properties, which the windows read through `packages/theme/scss/glass/_shape.scss`, so without one they look as
they always did. The invite link keeps `from`, so an invited friend sees the same page.

Each site's name, icons, manifest, link picture and structured data come from `src/lib/identity.ts`, and the build makes the
files (`src/build.ts`), named after the site: `/quake.webmanifest`, `/quake-512.png`. The Worker answers `/favicon.ico` and
`/apple-touch-icon.png` with the domain's own. The sites install as apps from the browser, with no service worker; joining
a server leaves the app for the main site's play page.

### frag16.com

frag16.com is one page with every game's servers and nothing else (`design/frag16-servers.html`, C), from the same build
and Worker. It is no game's site: `gameSites.ts` has it apart, as `LIST_SITE`. Its page is `src/pages/frag16`, its logic and
rows `src/lib/frag16`, its script `scripts/frag16.ts` and its styles `styles/frag16`. It lists every server on the main site's
list; one without browser play has its address to copy in place of Play. One row of markup is the table's row, the card and
the phone's row: only the styles differ. Favourites (by address) and the choice of table or cards stay in the visitor's
browser (`lib/frag16/saved.ts`). Its links end in `&from=frag16`: the play page then wears its own look, and every way out
leads back to frag16.com.

The domain belonged to the Worker `frag16`, the site's before it moved to nostalgia-games-server.download. A deploy from CI
takes it over by itself; by hand, wrangler asks first.

For search engines it has a few words about each game under the list (`lib/frag16/about.ts`), which link to the games' own
sites. The old site's addresses still work: `/servers/` leads to the front page, and the guides, games, downloads, play page
and `install.sh` to the same addresses on the main site (`lib/route.ts`). The picture of a link to it is
`src/assets/frag16-share.webp`, a screenshot of `design/frag16-share.html` at 1200 × 630.

### Running and deploying them

CI deploys it after the main site. `npm run dev -w @nostalgia/game-sites` serves frag16.com at `/frag16/` and the other six at `/cstrike/`, `/quake/`,
`/halflife/`, `/dayofdefeat/`, `/enemyterritory/` and `/openarena/` on localhost. The headings' fonts are in `packages/theme/fonts`, under the SIL
Open Font Licence; these sites and the main one each serve them at `/fonts/`.

## The site

The site's pages are an Astro site (`apps/site`) in Nostalgia Server's glass look (`design/site-glass.html`, option A):
Home, Servers, Host a server, Games, Downloads and Docs. The guides are Markdown files in `apps/site/src/content/docs`,
and the page of each game mode one in `apps/site/src/content/games`; `src/lib/games.ts` lists the tiles that lead to them.
The pictures are the server app's own (`apps/server/src/assets/art`), and the build makes their smaller sizes.

The site installs as an app (`public/site.webmanifest`; its install window's pictures are `src/pages/install`). Every page
lets Google show a large picture (`max-image-preview:large`) and names it in its structured data (`src/lib/search.ts`) and
link preview (`src/lib/share.ts`); the sitemap lists the game pages' pictures.

It builds to static files that the registry Worker serves as assets. Most cost nothing. The Worker runs for `/api/*`, and
for the pages that show servers (`/`, `/servers/` and `/games/*/`), which it writes the servers into, so that visitors and
search engines get them with the page (`apps/registry/src/pages.ts`). It keeps each filled page for 30 seconds. Those
visits count towards the free plan's 100,000 Worker requests a day. The rows are written by `src/lib/rows.ts` for the
Worker and the browser alike, through a template that escapes every field, since each comes from a host.

The servers page then loads `/api/servers` in the browser. It filters by mode and sorts in the page (`design/server-list-modes.html`, option A), from the one cached
list, and keeps the mode and the sort in its address (`?mode=zombie&sort=map&dir=desc`, defaults left out). Each row
has a 76 × 46 map thumbnail: a picture listed in the manifest in `packages/protocol/src/maps.ts` (served from
`public/maps/`, loaded lazily), or the map's name tile for any other map, or when a picture fails to load. The game's
loading screen reads the same manifest for its framed picture, so each map's entry names a file at both sizes,
`thumb` (96 × 60) and `backdrop` (1280 × 800), and each app passes the folder it serves them from: the site its
`public/maps/`, the play page the `maps/` folder its build copies them into.

`npm run dev -w @nostalgia/site` serves it at http://localhost:4321 with live reload, and passes `/api` to the Worker on
port 8787 when that runs (above). The list's logic is in `src/lib/servers.ts`, tested with the rest. The type check
covers the site's TypeScript but not its `.astro` files (`astro check` can't load its compiler in this workspace), so
CI builds the site too. The build puts the web play page in `dist/play` as well (`apps/browser-client`). See the
[web play setup](../apps/browser-client/README.md) for the Worker migration and certificate flow. The first build fetches the client’s
pinned files into `.cache/vendor`.

## Map pictures

The 25 stock maps' pictures in `apps/site/public/maps` are our own renders of the stock maps, made by
`tools/map-pictures` from the host's licensed game data. The owner decided to publish them. The tool needs only Node:
it reads each map's BSP and textures (from the map itself and the WADs it names) and draws it on the CPU from above,
at 35° and turned in 15° steps to fill the 16:10 frame best, with the map's own lightmaps, leaving out triggers,
tool textures and the mapper credits. It writes each map's `thumb` (96 × 60, the whole map) and `backdrop`
(1280 × 800, filled to the edges) as baseline JPEGs with its own encoder. It reads game data in place and never copies
it.

```sh
npm run map-pictures -- "/path/to/Half-Life"                  # the folder holding valve/ and cstrike/; writes all 25
npm run map-pictures -- "/path/to/Half-Life" --map de_dust2   # one map (repeat --map for more)
npm run map-pictures -- "/path/to/Half-Life" --out /tmp/maps  # somewhere else
```

The maps it draws are `STOCK_MAPS` in `packages/protocol/src/maps.ts`; the look (angle, sizes, JPEG quality) is
`LOOK` in `tools/map-pictures/src/pictures.ts`. All 25 take about a minute and come to about 2.5 MB. Commit the
pictures it writes on their own, apart from code. Browsers keep the files, so pictures that change need new file names
in the manifest. The play page's build copies the same files into its `maps/`
folder, so Nostalgia Server's Docker image serves them too.

### The other games' maps, for frag16.com

frag16.com's list shows each server's map. Counter-Strike's come from the pictures above, Enemy Territory's are our own
engravings (its licence doesn't let its pictures be shown), and the same tool draws the rest into
`apps/game-sites/src/assets/maps/<game>`, 640 × 400, brightened so that they still tell apart as thumbnails
(`src/cards`). It reads Quake III Arena's and OpenArena's maps out of their `.pk3` packs (`src/quake3/picture.ts`).

```sh
npm run map-cards -- hldm "/path/to/Half-Life" --map crossfire   # valve/maps; repeat --map, as the folder has the story's maps too
npm run map-cards -- dod "/path/to/Half-Life"                    # every map in dod/maps
npm run map-cards -- quake3 "/path/to/demoq3"                    # the folder with the .pk3 files in it
npm run map-cards -- openarena "/path/to/baseoa"
```

Then add the maps' names to `DRAWN` in `apps/game-sites/src/lib/frag16/maps.ts`. Quake III Arena has only the demo's four
so far: its other maps need a copy of the full game. A map without a picture shows a folded map in the table, and
nothing over the mode's picture on its card. OpenArena's pictures show maps that are under the GPL, version 2 or later (oa_thor: version
2), by the authors its packs name.

### Radar pictures

The HUD's radar shows each map seen straight down with north up (`design/hud-radar-map.html`), from the same tool:
the stock maps and Nostalgia's map pack, at 3 map units a pixel, drawn at twice that detail and averaged down, toned
down so the radar's marks lead. Each map gets an AVIF of its colours (`<map>.radar.avif`) and a PNG of where the map is
(`<map>.radar-mask.png`), beside the other pictures, and its place in the map goes into
`packages/protocol/src/radarPlacements.ts`, which the tool writes (keeping the maps it didn't draw).

```sh
npm run map-radar -- "/path/to/Half-Life" --pack /path/to/nostalgia-maps     # every stock map and every map in the pack
npm run map-radar -- "/path/to/Half-Life" --pack /path/to/nostalgia-maps --map de_dust2   # one map (repeat --map)
```

`--pack` is the folder holding the pack's `cstrike/`. The look is `RADAR_LOOK` in
`tools/map-pictures/src/radar.ts`; `RADAR_TWEAKS` there leaves out what would hide a map's play area from above
(a roof, a sheet over it, a texture on tops no player sees). The 65 maps come to about 7 MB. Look at every picture
before committing it, and commit them on their own, apart from code.

### Day of Defeat's field maps

Day of Defeat's radar, its whole map (M) and its side menu show each map drawn as an army map on paper: the ground players
walk pale, rooms brown and hatched, walls inked, lines of height every 48 units, and water blue. The same tool draws them
from the map files' shapes alone, with none of the game's pictures in them. It finds where players can go from the starts
(`src/adverts/reach.ts`), fills that in every 8 units and draws it four by three at 4 units a pixel (`src/field`). Each map
gets a JPEG (`<map>.field.jpg`) beside the other pictures, and its place on the map goes into
`packages/protocol/src/fieldPlacements.ts`, told as the game tells its own pictures' places.

```sh
npm run map-field -- "/path/to/Half-Life"                  # every map in dod/maps: about three minutes, 4.5 MB
npm run map-field -- "/path/to/Half-Life" --map dod_anzio  # one map (repeat --map)
npm run map-field -- "/path/to/Half-Life" --out /tmp/maps  # a trial elsewhere, which leaves the places alone
```

## Tower Defence

The mode's numbers are in one place, `packages/protocol/src/towerDefence`: turrets, creatures, waves, money, puddles and
supply crates. The page and the simulator read them from there, and `npm run td-rules` writes them for the server's plugin
(`apps/server/native/plugins/td_rules.inc`). A test fails when the two differ.

```sh
npm run td-rules                                          # after any change to the numbers
npm run td-balance -- --map td_dust,td_xen --matches 12   # how far beginners, regulars and experts get, without the game
npm run td-maps -- td_dust --tools <SDHLT> --game <game>  # a map from its plan: --draft compiles it roughly and quickly
npm run td-play -- td_dust                                # plays it here: a game server and the page to join it
npm run td-music -- --out <folder> --walk <song.wav> --boss <song.wav>   # loops of the two songs; needs ffmpeg
npm run build:td-models --prefix apps/server              # the turrets' and the crate's models
```

- **Maps** are drawn in text (`tools/td-maps/plans`), a character for each 64-unit square; `plan.ts` and `drawing.ts` say
  what each one is. Each map has a look of its own in `src/looks`. The compile prints the heaviest view and holds the map to
  a budget of faces, and the compiled maps go into [nostalgia-maps](https://github.com/NostalgiaHQ/nostalgia-maps), not here.
  The compilers are [SDHLT](https://github.com/seedee/SDHLT)'s, and the textures are read from a licensed game folder.
- **Balance**: the simulator's shots always land, so it tells how waves compare and what a change does, not how hard the
  game feels. Play it as well.
- **td-play** needs a compiled map and plugin in the main checkout's `.cache/tower-defence`.
- **To test a match**, a server's console takes `td_wave <n>`, `td_clear`, `td_lives <n>`, `td_crate [column row]`,
  `td_place <turret> <column> <row> <level>` and `td_status`.

How the page shows it is in [game-client.md](game-client.md#tower-defences-hud), and the plugin in
[the plugins' README](../apps/server/native/README.md#tower-defence).

## The README's pictures

The README shows the site's own screenshots (`apps/site/src/assets/shots`), so both show the same screens.
`tools/readme-art` makes everything else from them with sharp: a slideshow for each section (Docker's control page,
the server app and the game client) as an animated WebP, in which a pip fills under each picture and the next one wipes
in; a thumbnail of each picture, which the README links to the screenshot itself; the
cards; and the download buttons of `docs/server-app.md` and `docs/client-app.md`. It writes them to `docs/assets/readme/` and the tables and card rows between the `readme-art` markers in
`README.md`, sized to fill GitHub's 810-pixel column with each slideshow as tall as its thumbnails.

```sh
npm run readme-art                  # everything: a little over a minute
npm run readme-art -- client cards  # only these (docker, server-app, client, cards, buttons)
```

What each section shows and says is `SECTIONS` in `tools/readme-art/src/sections.ts`, and the cards are `CARDS` there.
After the site's screenshots change, run it and commit the images with `README.md`. Its tests check that every link
and picture in the README and `docs/` is there, sections included.

## The logo

The mark is option J of `design/nostalgia-logo.html`: a rainbow arch that is also a lowercase n, with a joystick in it.
Its shapes and colours are in `packages/theme/src/mark.ts`, which the site's header and the game's windows draw from.
The tab icons and both app icons are SVG files, and `mark.test.ts` fails when one differs. After changing one, run
`npm run icons --prefix apps/server`, which renders every PNG made from them. The name beside the mark is plain bold text.

## The festive logo

On festive days the mark in Nostalgia Server's title bar and the site's header dresses up for the day, and so do the
tab icons (the arch takes the day's colours, and the joystick in it becomes the day's own thing). The 23
days and their rules are in `packages/theme/src/festive/days.ts`: a holiday beats a minor day, then the shorter span
wins, and Easter, the equinoxes and solstices are worked out while the lunar days come from tables that run to 2030
at least. Each day's name and words are in `about.ts`, its drawing in `marks.ts`, and `dress.ts` swaps the drawing in at
the plain mark's drawn size, adds the card (on hover, keyboard focus, or a press and hold on a touch screen), sets the
tab icon and checks again after midnight. The card's look, April Fools' turn and the flames' flicker are in
`packages/theme/scss/_festive.scss`; motion stops under reduced motion.

The day is the reader's own, so it is worked out in the browser. To dress the mark before the first paint, both run a
small classic script right after it: Nostalgia Server's `src/renderer/festive.ts` is built to `festive.js`, and the
site's `src/scripts/festive.ts` is bundled into an inline script when it builds (`src/build/inline-scripts.ts`).
Before a lunar table runs out, add the next years from the same sources.

## Updating the Xash3D engine

Nostalgia Server installs the engine and Counter-Strike server module it was tested with, never whatever FWGS published last.
FWGS keeps only its latest build, so ours are on an `engine-<date>` pre-release of this repository, with their source
code, and `apps/server/src/main/engine-pin.ts` names their sizes and SHA-256. Nothing changes until someone moves the pin.
Do that from time to time, about once a month, as upstream fixes security problems too:

1. Read [what changed upstream](https://github.com/FWGS/xash3d-fwgs/commits/master) since the commit in `engine-pin.ts`.
2. On a new branch, run `npm run pin:engine --prefix apps/server -- <yyyy-mm-dd>` with today's date. It needs `git`, and
   `gh` and Wrangler signed in. It publishes the new builds, rewrites the pin and copies the builds to
   [the backup](#the-backup-of-our-downloads). Add `--dry-run` to try it without any of these.
3. If it says FWGS lacks a system's file, find an earlier run of
   [cs16-client's CI](https://github.com/FWGS/cs16-client/actions) that has all of them, and add `--client-run <run id>`.
4. Open a pull request with the new pin. CI runs real servers with the new builds on Linux and Windows; try macOS
   yourself. If anything breaks, fix it there or drop the branch: installs stay on the old pin.

Keep the older `engine-` releases: versions of Nostalgia Server already installed download from them. A new pin reaches
new installs, Docker servers when their image is updated, and desktop servers when their host updates the app and then
presses **Update engine** in Settings. The engine folder's `.nostalgia-engine-release` says which release it came from.

## The skies

`packages/content/skies` holds our own skies for Counter-Strike's maps, six WebP pictures each, in a folder named after
the sky maps ask for (`skyname` in the map). Where they come from is in the README there. `packages/content/src/skies.ts`
turns them into the 256-colour TGAs the engine reads, when the server app, the game client and the dev content server
are built or started. The content hosts read them above the map pack and Valve's files, so ours is sent in place of the
sky of the same name; a server's own sky still wins. Players on Steam's game keep Valve's skies.

To change a sky, replace its pictures (`ft`, `rt`, `bk`, `lf`, `up` and `dn`; square, up to 1024 px, `dn` can be
small). To give a map its old sky back, delete the folder.

## Half-Life's game library

Half-Life servers run on Counter-Strike's engine build with the `hl` library in place of ReGameDLL. Two copies of it,
from two places:

- **The server's**, native: `npm run build:amxx --prefix apps/server` builds it from the hlsdk-portable archive
  `apps/server/native/sources.json` pins, kept in a `plugin-sources-<date>` release.
- **The players'**, WebAssembly: `packages/content/src/client.ts` pins the server library from the `hlsdk-portable` npm
  package and our build of the client, each by its SHA-256. Valve's SDK licence (`packages/content/data/halflife-sdk-license.txt`) ships beside it.

`packages/content/data/base-files-valve.txt` lists what the engine opens on any Half-Life map, as `base-files.txt` does for
Counter-Strike. `packages/content/scripts/base-list.ts` makes both; give it `valve` for this one.

### Building the clients

`tools/goldsrc-client` builds two games' clients, each from sources at a pinned commit and a folder of our own files in
`native/`. It needs [emsdk](https://github.com/emscripten-core/emsdk) in
`.cache/emsdk`, at the version the engine was built with:

```sh
git clone --depth 1 --branch 4.0.17 https://github.com/emscripten-core/emsdk .cache/emsdk
.cache/emsdk/emsdk install 4.0.17 && .cache/emsdk/emsdk activate 4.0.17
npm run client -w @nostalgia/goldsrc-client -- halflife
npm run client -w @nostalgia/goldsrc-client -- dayofdefeat
```

- **Half-Life's** comes from [hlsdk-portable](https://github.com/FWGS/hlsdk-portable), with three functions of ours: one
  tells it to leave the HUD to the page, one says what the HUD can't learn from the server's messages
  (`nostalgia.cpp`), and one how long until the tau cannon can fire (`cannon.cpp`).
- **Day of Defeat's** comes from [dod13-client](https://github.com/whamemer/dod13-client), without the VGUI library it
  draws its windows with: `novgui.h`, `viewport.cpp` and `saytext.cpp` stand in for what needs it. `nostalgia.cpp` leaves
  the HUD and the menus to the page, and says what they show. `fixes` in `src/dayofdefeat.ts` puts right a mistake in its
  sources: a new snowflake's clock started at whatever its memory held, which froze the page on the maps with snow.

Building again gives the same bytes (checked on macOS). A build that is the pinned one is put where the pages' builds look for it
(`.cache/vendor`), so they work without its release. To change the client:

1. Build it, and put the size and SHA-256 it prints in `HALFLIFE_CLIENT` or `DOD_CLIENT` (`packages/content/src/client.ts`),
   with a new tag in `HALFLIFE_CLIENT_RELEASE` or `DOD_CLIENT_RELEASE`: `halflife-client-<date>` or `dod-client-<date>`
   (`.2` after it for a second one that day), and in `apps/server/scripts/backup.ts`. Build once more.
2. Publish the `client_emscripten_wasm32.wasm` it made in `.cache/halflife-client` or `.cache/dayofdefeat-client` as a release with that tag on this repository, with
   `packages/content/data/halflife-sdk-license.txt` beside it. CI, and everyone else's builds, download it from there.
3. Run `npm run backup --prefix apps/server`, and keep the older releases: old checkouts build with them.

## Updating the ioquake3 engine

Quake III Arena's servers run ioquake3, built from [our fork of it](https://github.com/NostalgiaHQ/Nostalgia-ioquake3):
upstream plus a few changes for the browser client, listed in the fork's `NOSTALGIA.md`. The fork's CI builds the server
for each system and the browser client, and a tag there that starts with `engine-` publishes them as a release.
`apps/server/src/games/quake3/engine-pin.ts` names that release and each file's size and SHA-256. To move to newer code:

1. In the fork, merge `ioquake/ioq3`'s `main` into `feat/nostalgia` and wait for its **Engine** workflow to pass.
2. Tag that commit `engine-<yyyy-mm-dd>` (`engine-<yyyy-mm-dd>.2` for a second release that day) and push the tag. The
   workflow publishes the release.
3. Here, on a new branch, run `npm run pin:quake3-engine --prefix apps/server -- engine-<yyyy-mm-dd>`. It needs `gh`
   signed in, and Wrangler for [the backup](#the-backup-of-our-downloads); `--no-backup` writes the pin alone.
4. Run a Quake III Arena server on the new build, and open a pull request with the pin.

Never change or delete a release a version of Nostalgia Server names. The Docker image carries the pinned build and copies
it into each Quake III Arena server's engine folder; the desktop app downloads it. `NOSTALGIA_QUAKE3_ENGINE` names a build
folder on this computer (`ioq3ded` and `baseq3/vm/*.qvm`) to install from instead, for work on the engine itself.
The play page's build (`apps/play/scripts/webEngine.ts`) takes the browser client from the same release and stops when it
lacks something the page needs; `NOSTALGIA_QUAKE3_WEB_ENGINE` names a folder with a build of it to use instead.

## Updating the Enemy Territory engine

Enemy Territory's servers run ET: Legacy, built from [our fork of it](https://github.com/NostalgiaHQ/Nostalgia-etlegacy):
upstream plus our bots and a few changes, listed in the fork's `NOSTALGIA.md`. It works as ioquake3's does: the
fork's CI builds each system's server, a tag there that starts with `engine-` publishes them as a release, and
`apps/server/src/games/et/engine-pin.ts` names that release and each file's size and SHA-256. To move to newer code:

1. In the fork, merge the changes, wait for its workflow to pass, then tag that commit `engine-<yyyy-mm-dd>` and push the tag.
2. Here, on a new branch, run `npm run pin:et-engine --prefix apps/server -- engine-<yyyy-mm-dd>`. It needs `gh` signed
   in, and Wrangler for [the backup](#the-backup-of-our-downloads); `--no-backup` writes the pin alone.
3. Run an Enemy Territory server on the new build, and open a pull request with the pin.

The Docker image carries the pinned build in `et-engine-v1` and copies it into each Enemy Territory server's engine folder;
the desktop app downloads it. `NOSTALGIA_ET_ENGINE` names a build folder on this computer to install from instead, and
`NOSTALGIA_ET_WEB_ENGINE` one with the browser client (`etjs.js` and `etjs.wasm`) for the play page's build.

## Updating the plugins' source code

`apps/server/native/build.py` builds AMX Mod X, Metamod-P and War3FT from our own copies of their source code, so nothing
breaks when an author deletes, renames or rewrites a repository. The copies are `plugin-sources-<date>` releases of
[nostalgia-other-assets](https://github.com/NostalgiaHQ/nostalgia-other-assets/releases), and
`apps/server/native/sources.json` names each one's repository, revision and SHA-256. To move to newer code:

1. On a new branch, change the `revision` in `sources.json`.
2. Run `npm run pin:sources --prefix apps/server -- <yyyy-mm-dd>` with today's date. It needs `git`, and
   `gh` and Wrangler signed in. It publishes copies of every source, writes their SHA-256 to `sources.json` and copies
   them to [the backup](#the-backup-of-our-downloads). Add `--dry-run` to try it without any of these.
3. Run `npm run build:amxx --prefix apps/server`, fix the patches in `native/` that no longer apply, and open a pull
   request.

Keep the older `plugin-sources-` releases: older commits build from them.

## The backup of our downloads

The engine builds, the map pack, the plugins' source code and Zombie Plague's archives are on GitHub releases, with a
second copy at `downloads.nostalgia-games-server.download`, the Cloudflare R2 bucket `nostalgia-downloads`. When GitHub gives an error, can't be
reached or has another file than the pinned one, the app's engine install and update, the map pack's build step and
`native/build.py` take the file from there. The pinned size and SHA-256 apply to both. **Re-fetch maps** in Settings
uses GitHub only, since only GitHub says which map pack is the latest.

Files are at `<folder>/<file>`: the folder is the release's tag (`engine-<date>`, `plugin-sources-<date>`,
`zombie-plague-<version>`), or `map-pack-<version>`, or `ioquake3-engine-<date>` and `etlegacy-engine-<date>` for a release of the ioquake3 and ET: Legacy forks. The bucket is locked with no end date, so files can't be changed or
deleted, and released versions can count on them.

`npm run backup --prefix apps/server` copies what the current pins need and the bucket lacks, and `-- --dry-run` only
lists it. The pin scripts copy their own release. Run it by hand after pinning a new map pack in `pack-archive.ts`, or
when an upload failed. It needs `gh` signed in, and `npx wrangler login` (in `apps/registry`) to the account that holds
nostalgia-games-server.download. CI never uploads, so it has no key for the bucket.
