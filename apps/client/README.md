# Nostalgia game client

A desktop app (Electron) for playing on the servers in Nostalgia's server list, Counter-Strike 1.6, Quake III Arena,
Half-Life Deathmatch, Day of Defeat, Wolfenstein: Enemy Territory and OpenArena. Counter-Strike, Half-Life and Day of Defeat share an
engine and a page; Quake III Arena, Enemy Territory and OpenArena have their own. Each page has the web app's screen for its game
(`apps/web`: `components/game`, `components/quake3`, `components/et` and `components/openarena`). The shared page's datagrams go straight to the server over UDP from the main
process, so it joins any server in the list across the internet. The other three games' go over WebTransport from the page to
the server's host, as in the browser.

## Download

From the [latest release](https://github.com/NostalgiaHQ/Nostalgia/releases/latest), with Nostalgia Server:

| System | Installer |
|---|---|
| Windows (x64) | [nostalgia-client-windows-x64.exe](https://github.com/NostalgiaHQ/Nostalgia/releases/latest/download/nostalgia-client-windows-x64.exe) |
| macOS (Apple Silicon) | [nostalgia-client-macos-arm64.dmg](https://github.com/NostalgiaHQ/Nostalgia/releases/latest/download/nostalgia-client-macos-arm64.dmg) |
| Linux (x64) | [nostalgia-client-linux-x64.AppImage](https://github.com/NostalgiaHQ/Nostalgia/releases/latest/download/nostalgia-client-linux-x64.AppImage) |

The installers aren't signed: on macOS right-click the app and choose **Open** the first time, on Windows choose
**More info › Run anyway** if SmartScreen stops the installer, and on Linux make the AppImage executable. CI builds
them for every release of Nostalgia Server, under the same version (`.github/workflows/ci.yml`, the `client` job).

## What it does

- **Counter-Strike's and Half-Life's files.** One set holds both. The first join that needs them opens Game files, and goes on once they're here; the top
  bar opens it too. It uses Half-Life from Steam where it's installed: Steam's own folders and every
  library they list, read where they are. A folder the player chose comes first. Without either, it downloads
  SteamCMD from Valve, and with it the Half-Life dedicated server's files (app 90 with Counter-Strike, signed in
  anonymously), into its own folder, about 600 MB. Then it fetches Nostalgia's map pack, the release Nostalgia Server pins.
  See `src/main/game-files.ts`.
- **Day of Defeat's files.** A second set, `valve/` and `dod/`, found, downloaded (app 90 with `dod`, about 1 GB) or
  chosen in the same way and kept beside the first. Joining its servers needs this set alone (`GameSet`
  in the same file).
- **Quake III Arena's files.** Nothing to install: the server's host sends the packs its maps need over the connection
  the game then plays on, and Chromium's Cache Storage keeps them (`src/renderer/quake3/main.tsx`). A host that may not
  send the full game asks for the player's own `pak0.pk3`.
- **Enemy Territory's files.** Nothing to install either: the server's host sends the whole game, about 247 MB, on the
  first join, and Cache Storage keeps it (`src/renderer/et/main.tsx`).
- **OpenArena's files.** Nothing to install: the host sends the packs every map needs, about 80 MB, and the map's own pack, and
  Cache Storage keeps them (`src/renderer/openarena/main.tsx`).
- **Servers.** Nostalgia's server list of every game (`GET /api/servers?games=all`), fetched at most every 30 seconds, with
  each server's ping and players asked over UDP in its game's own words (`src/main/a2s.ts`, `src/main/idtech3.ts`), as a
  game's server browser does.
- **Joining Counter-Strike, Half-Life and Day of Defeat.** Before a join it fetches the server's own files (sounds, models, maps of its plugins) from a Nostalgia
  Server's game port (`GET /nostalgia/files`), checked by SHA-256. The game then reads every file from this computer
  through `app://nostalgia/content/<server>/`, so nothing downloads while it loads. What the engine still asks the server
  for as it joins (Valve's own sounds and models a plugin precaches, mostly) the game page answers from this computer
  too (`apps/web/lib/game/engine/downloads.ts`). The game opens in full screen, Esc kept for the game; leaving it brings the
  launcher back in its window. The client keeps the display awake during a match (`src/main/awake.ts`) and asks
  Chromium to use the faster GPU on machines with two (`src/main/chromium.ts`).
- **Joining Quake III Arena, Enemy Territory and OpenArena.** The list has the fingerprints of the certificate the host serves WebTransport with, and
  the join asks for the list again so they're current. Only `quake3.html`, `et.html` and `openarena.html` may connect anywhere, and only to
  hosts a join got ready (`src/main/scheme.ts`, `pagePolicy`). A Nostalgia Server takes the app's origin, `app://nostalgia`, beside the
  site's (`packages/protocol/src/webPlay.ts`).
- **nostalgia:// links.** The site's **Play on downloaded client** opens `nostalgia://<address>:<port>`. The link opens the app on
  that server; the player still presses Join.
- **Profiles.** The player profiles the play page has, kept in the app: each holds its name, spray, crosshair, mouse,
  graphics and admin password, and its settings for Quake III Arena, Enemy Territory and OpenArena (`src/renderer/<game>/settings.ts`). **Who's playing?** shows them as tiles: pick yours, then Next. A new profile opens in
  its settings, to set it up before it plays.
- **Pins.** A server's pin keeps it at the top of the list, even when it leaves the list.

## Layout

| Path | What |
|---|---|
| `src/main` | The main process: game files, the server list and probes, a join's files and content, UDP links, `app://`, the update check |
| `src/preload` | The sandboxed preload: `window.nostalgia` (`src/shared/api.ts`) |
| `src/renderer` | The pages: the launcher (`index.html`), Counter-Strike, Half-Life and Day of Defeat (`game.html`), Quake III Arena (`quake3.html`), Enemy Territory (`et.html`) and OpenArena (`openarena.html`) |
| `scripts/build.ts` | Bundles everything into `dist/`, with the engines, the client build and the maps' and modes' pictures |

The main process reads some of Nostalgia Server's own modules directly (SteamCMD, the map pack, A2S parsing), as
`apps/play` does.

## Working on it

Install the repo's packages first (`npm ci` at the root), then this app's own (it has its own lockfile):

```sh
npm ci --prefix apps/client
npm start --prefix apps/client     # builds dist/ and opens the app
npm run typecheck --prefix apps/client
npx vitest run apps/client          # its tests, from the root
npm run dist --prefix apps/client   # an installer for this system, in release/
```

In a checkout the app doesn't register itself for nostalgia:// links, which would open Electron itself. Set
`NOSTALGIA_LINKS=1` while working on links.

Its files go in Electron's userData folder (on macOS `~/Library/Application Support/Nostalgia`): `game/` and
`steamcmd/` (when Steam's Half-Life isn't used), `map-pack/`, `servers/<ip>_<port>/` and `client.json`.

The app's icon, `build/icon.png`, is `build/icon.svg` rendered at 1024 pixels: the Nostalgia mark on a cream tile, where
Nostalgia Server's is night blue. `npm run icons --prefix apps/server` renders it.
