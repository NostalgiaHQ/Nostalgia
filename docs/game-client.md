# Game client: loading and caching

How the browser client gets the engine and game files onto a player's device, and keeps them
there. Decided on 2026-12-12: **Nostalgia Server hosts serve the game files; the web serves only our own
engine build and a list of file fingerprints.** The game screen is option C (full screen with a
side panel) from `design/game-screen.html`.

## Who serves what

| Files | Served by | Why |
| --- | --- | --- |
| Site pages, engine and client WebAssembly (about 2 MB compressed) | Web, behind a CDN | Our own GPL build; needed before any server is chosen |
| Fingerprint list for the standard game files | Web | Lets the browser check what a host sends |
| Standard game files (core packs, map packs) | The Nostalgia Server host you join, over WebTransport streams | Every host already has them; the web stores no Valve content |
| Server custom content (AMXX models, sounds, custom maps) | The same host, same channel | Only that server has them |
| Shop items (skins) | Web | Our own files |

The loader asks for a file by fingerprint and tries, in order: the device cache, the host being
joined, and an optional central mirror (off unless we turn it on).

## Nostalgia Server's play page (`apps/play`)

Nostalgia Server's Docker image also serves the game itself at `/play/`, so whoever runs it can play on their own server from
a browser, without the site. **Play** in the image's page header opens it while the server is online.

- **Page:** the web app's game screen (`components/game`, `lib/game`) bundled with esbuild, with `next/link` as a
  plain link. It reads the server's name and map from `/play/server.json` and leaves to Nostalgia Server's page.
- **Content:** the same protocol as the dev content server (`manifest.json`, `engine/`, `files/`, `custom/`), from
  `@nostalgia/content/node`'s content host, which `tools/dev-content` uses too: game files from the image's game data,
  custom files from the server's own `cstrike` folder, and the engine and client builds that ship in the image.
- **Gameplay** uses WebTransport datagrams on the shared services port (UDP 27023 by default). After the files load,
  the browser posts to `/servers/<number>/play/connect` for certificate pins and a 60-second ticket bound to its
  origin and the running game. The ticket expires independently of the session. The page hostname must route
  that UDP port to the container. Each session has a separate loopback UDP socket to the selected game.
- **Browser requirements** include WebTransport and a secure context. Use HTTPS or localhost. The control panel
  remains available on plain HTTP over the LAN.
- **Map pictures:** the build copies the stock maps' pictures from `apps/site/public/maps` into the page's `maps/`
  folder (`scripts/pictures.ts`, every file the manifest lists, or the build fails), and the page passes that folder to
  the game screen as `pictures`. They ship in the image, so the loading screen needs no internet.
- **Quake III Arena, Enemy Territory and OpenArena** have pages of their own (`src/quake3`, `src/et`, `src/openarena`), each built into a folder beside
  Counter-Strike's: `play.js` and `play.css`, the browser build of its engine with the licence, and the picture of each mode
  (`scripts/quake3.ts`, `scripts/et.ts`, `scripts/openarena.ts`). `scripts/webEngine.ts` takes that engine from the release the server pins and checks
  that it has all the page calls, or is called by. The game's own files come from the server (`files.json`, `files/<pack>`).

### The loading screen (`components/game/LoadingView.tsx`, `lib/game/loadingArt.ts`)

One screen for every game mode (`design/play-glass-loading.html`, option 1): the mode's wallpaper and title, the map in
a frame beside its name, and the progress in a strip along the bottom. `loadingArt` names each mode's files; a server
that reports no mode gets Classic's wallpaper under Counter-Strike's name. The wallpaper alone stands behind the setup
window, and with the title behind the window a join ends in. Nothing on this screen blurs, since the engine starts
under it.

The framed picture is the map's `backdrop` (1280 × 800) from the manifest in `@nostalgia/protocol/maps`: our own renders
of the 25 stock maps (`tools/map-pictures`, see docs/DEVELOPMENT.md), the same files as Nostalgia's server list. It
fades in over 0.4 s once it has loaded, only where `prefers-reduced-motion` allows it; one the page has shown already
appears at once (`mapArt.ts`). A map without a picture, or one that fails to load, has no frame. Beside the server's
name stands what kind of map its prefix says it is (`@nostalgia/protocol/mapKind`: "Bomb defusal" for `de_`).

The settings, the loading screen, the Esc menu and the end windows have the glass look (`design/play-glass.html`, option
B), and the HUD over the match keeps the Retro Panel. Both looks name their tokens alike, so everything in glass sits in
a `.glass` element, where `@nostalgia/theme/scss/glass/windows` sets the glass values and controls (`app/globals.scss`).
The game client's launcher is glass throughout and includes the same controls. `/dev/screens` shows each of these
screens without a game running (`?screen=loading&mode=zombie&map=de_nuke`); the dev pages serve the pictures from
`apps/site/public/maps` (`app/dev/maps`, `lib/game/devMaps.ts`).

The image ships the engine and client WebAssembly, so the GPL source offer for our build applies to it as it does to
the site.

### Play setup (`lib/game/setup`, `components/game/setup`)

Before joining, the play page opens **Before you play** over the mode's wallpaper (design/play-glass.html, option B).
The profile switcher sits above six sections in the sidebar. On phones the sections sit above the active panel.
**Profile** has the name, scoreboard flag, optional admin password and shortcuts to **Spray** and **Crosshair**.
**Controls** includes mouse sensitivity, hand settings, the FPS counter, luck roulette and the chat's emoticons.
**Display** holds the graphics presets, resolution, filtering, anti-aliasing, frame rate and brightness. **Effects** shows the current
preset and its individual effects. The server and **Play** stay visible while the active panel scrolls.
Nothing downloads or connects until **Play**, which starts the join with what was chosen. The browser keeps the choices
in the player profile, read back with Zod part by part.

- **Player profiles** (design/play-profiles.html, option B with password P2): several people on one browser, each
  with a nickname, an avatar (a Nostalgia spray or their initials on a colour, shown in this browser only), their own
  setup and an optional admin password (`setup/profiles.ts`). With two or more profiles, a tab that hasn't chosen
  yet opens on **Who's playing?** (`ProfilePicker.tsx`). **Switch profile** goes back to it. **Edit avatar** only
  changes the avatar. The pencil in the picker opens the full editor (`ProfileEditor.tsx`). `PlayStart.tsx` runs the flow over `setup/profileBook.ts`.
- **Keeping them:** each profile has its own keys (`nostalgia.play.profile.<id>`, with its picture spray and admin
  secrets under `nostalgia.play.profile.<id>.`), and a save changes only the parts it names, read afresh, so tabs
  playing as different profiles never overwrite each other; a tab hears another's changes through `storage` events.
  The profile a tab plays as is kept in its `sessionStorage` (`setup/profileStore.ts`), so a reload keeps it and
  other tabs don't change. The play page's first visit since profiles turns the single kept setup
  (`nostalgia.play.setup`, `nostalgia.play.name`, `nostalgia.play.spray`) into the first profile
  (`apps/play/src/page/profiles.ts`); where the browser keeps nothing, the profile lives in memory for that visit.
- **Admin:** each profile has its own `_oa` secret (`adminKey.ts`), and the first profile takes over the browser's,
  so the owner stays the server's admin. A profile's password goes with its name as `setinfo _pw`, for the admin
  plugin's name and password admins (Nostalgia Server › Settings › Admins). The join field defaults to one use.
  **Remember on this device** saves the password in plain text for every server joined with this profile.
  Clearing the field or unchecking the box removes the saved password on Play or Switch profile.
  Anyone using this browser can play as any profile.
- **Presets:** Recommended, where a new profile starts (Performance's effects off at 1080p, anti-aliased, 16× texture filtering, every
  player in their own model), Performance (720p, no anti-aliasing or texture filtering, every effect that grows with a
  fight off, Day of Defeat's Turbo FPS on) and Best graphics (native resolution, every effect on, anti-aliasing on: see Frame rate). Changing any
  setting makes the settings Custom, which is kept for the next time Custom is picked. A new profile also starts at
  the brightest brightness with an unlimited frame rate, which the presets leave alone.
- **Resolution:** set by answering the engine's `emscripten_get_device_pixel_ratio` import (`engine/display.ts`),
  which sizes its canvas; the browser stretches the picture to the window. `vid_scale` doesn't work with the WebGL
  renderer, and `r_scene_scale` is newer than our build. Anti-aliasing is the WebGL context's `antialias`.
- **Effects:** console commands before connecting: `gl_msaa`, `gl_anisotropy`, `r_dynamic` (shots re-light the
  lightmaps near them), `cl_shadows` (traces the ground under every player each frame), `cl_weapon_sparks`,
  `cl_weapon_wallpuff`, `cl_gunsmoke`, `cl_weather`, `r_decals`, `cl_corpsestay` and `cl_minmodels` (One model per
  team: on in Performance, off in Best). `r_decals 0` keeps no decals at all, the map's own included. Bodies can't go
  sooner: cs16-client keeps one about 9 s past `cl_corpsestay`. `cl_minmodels` isn't Counter-Strike's HD models
  switch: cs16-client draws each team in one stock model, chosen by team, whatever model the server gave a player.
  Each game gets only its own client's (`gameClients.ts`, `effects`). Half-Life's has none of these. Day of Defeat's has
  `cl_numshotrubble` (up to five pieces of rubble from a bullet's mark), `cl_corpsestay` and `cl_particlefx`, where 1
  leaves out the rain, the snow and the smoke a map sends up. We never set that one to 0: it takes the smoke of blasts too,
  and a player would see through it. `cl_fog` stays as the server's players have it, for the same reason.
- **Turbo FPS** (Display, Day of Defeat alone): the engine's `gl_vbo`, off unless the player picks it or the Performance
  preset. It costs some of the picture: see [Frame rate](#frame-rate), Day of Defeat's maps.
- **What a mode needs** (`match/modeSettings.ts`): once the client sees the server's mode, it overrides the player's
  settings that would break it. Zombie Plague turns on `r_dynamic`, which its flares and flashlights light the dark
  maps with, and both Zombie Plague and War3FT turn off `cl_minmodels`: it would draw zombies as plain terrorists,
  and show through War3FT's Chameleon and Mole, which dress a player as the enemy.
- **Blood:** the server's choice, On or Off, sent as the userinfo `_blood` (`setinfo _blood 0`, `1`, or `""` for the
  server's). Nostalgia Server's blood plugin (`apps/server/native/README.md`, Blood) sends blood only to the players who
  want it, so with Off the engine gets none to draw. Setting `violence_hblood` on the client would do nothing: the game
  reads it on the server.
- **Network:** every join sets `rate 100000`; the default 25000 chokes in a crowded fight, which looks like stutter.
- **Spray:** the page writes a PNG to `cstrike/logos/remapped.png` and sets `cl_logoext png`; the engine sends it to
  the server as the player's decal and keeps its detail up to `cl_logomaxdim` (96 units across). Nostalgia's own sprays
  (`setup/sprays.ts`, and the pack in the logo's colours in `setup/nostalgiaPack.ts`) are flat-colour paths with a dark
  outline, painted with `Path2D` at 128 by 128. The Half-Life
  logos come from the content host (`files/valve/logos/*.bmp`): their palette greys are how much of the colour shows.
  A picture of the player's own is drawn whole into the same 128 by 128 square. The engine sends only sprays of
  512 bytes to 256 KB (`HPAK_ENTRY_MIN_SIZE`, `HPAK_ENTRY_MAX_SIZE`); the join leaves out one outside them.
- **Crosshair:** cs16-client's `cl_crosshair_color`, `cl_crosshair_size`, `cl_crosshair_translucent` and
  `cl_dynamiccrosshair`. Half-Life's is ours (`setup/suitCrosshair.ts`; see [Half-Life's HUD](#half-lifes-hud)), and the
  game client's launcher, whose profiles play every game, shows both.
- **Mouse, brightness and frame rate** (`setup/picture.ts`): cs16-client's `sensitivity` (0.5 to 10, Half-Life's 3 to
  start), the engine's `gamma` (1.8 to 3, 3 to start; higher is brighter, and it lifts the dark and middle tones) and `brightness` (0 to 1, 1 to start; by Half-Life's formula a value above 1 gives the same light as 1, so older saved values above 1 read back as 1; the engine's source wasn't checked; it rebuilds the lightmaps once, so it lights the world's
  shadows and not the HUD, and costs nothing per frame), and the frame rate: with the screen (`gl_vsync 1`) or unlimited (see Frame
  rate). They are taste, so a preset leaves them as they are. Colours and sharpness aren't offered: see Frame rate.
- **Weapon** (`setup/hands.ts`): the engine's `r_drawviewmodel` (Show weapons in hands), cs16-client's
  `cl_righthand` (Right hand mode) and `cl_bob` (Hand bob while running, 0 to 200% of its 0.01). The bob's amount is
  `cl_bob`; `cl_bobcycle` is only how long one bob takes, and cs16-client divides by it. Taste, so a preset leaves
  them as they are.
- **FPS counter in Quake III Arena, OpenArena and Enemy Territory:** the setup's `fps`, kept in the browser (and with the
  profile in the desktop client) like the rest of it; a switch in the settings and F8 (`lib/shared/keys.ts`) turn it on
  or off. On from the start beside the ping in the first two, which always showed it; off in Enemy Territory, where it
  stands beside the round map (`components/et/hud/Fps.tsx`).
- **FPS counter in the games Xash3D runs:** ours, a tag under the radar (`overlay/FpsCounter.tsx`; `design/hud-fps.html`, option A), not the
  engine's `cl_showfps` text, which sat over the kill feed: every join sets `cl_showfps 0`, in every game. Shift+F or F8 turns it on or
  off in game, kept in the player profile. It counts the ticks of the engine's main loop (`Module.postMainLoop`) in
  which the engine drew, which its WebGL context's `clear` tells (`engine/display.ts`, `engine/frames.ts`): with an
  unlimited frame rate (`gl_vsync 0`), a tick that comes sooner than `fps_max` allows draws nothing (see Frame rate).

## Nostalgia's game client (`apps/client`)

A desktop app for playing on Nostalgia's servers, decided on 2026-12-14: **Electron with our WebAssembly engine**, not
native Xash3D, so every Nostalgia overlay (HUD, scoreboard, menus, radar) comes along unchanged. What follows is
Counter-Strike's part unless it says otherwise. `apps/client/README.md`
has how it's built and run.

- **Page:** the web app's game screen, bundled as the play page's is, on a page of its own per join (`game.html`): the
  engine starts once a page. The launcher (`index.html`) gets a join ready and leaves a ticket for the game page in the
  window's `sessionStorage` (`src/renderer/join.ts`); leaving goes back to it, with why the match ended.
- **Audio.** The desktop client uses the same playback-only setup as the browser clients (`engine/audio.ts`).
  Electron also denies microphone permission in the main process (`src/main/main.ts`).
- **Full screen:** the window, not the page, goes full screen as the game page opens and back as the launcher returns
  (`did-navigate` in `src/main/main.ts`, `isGamePage` in `src/main/scheme.ts`), and goes straight back if anything ends
  it during a game. The page never asks for full screen, so Esc always reaches the game and holding it does nothing.
  The Esc menu there has no full screen item and no corner buttons, and adds Quit Nostalgia (`app:quit`).
- **Network:** the game screen's transport (`BridgeTarget` `link`) hands each datagram to the main process, which sends
  it over a UDP socket connected to the server (`src/main/udp.ts`, `links.ts`): a native client's path, with no
  WebSocket and no bridge. A link may open only to a server the player got ready to join. A datagram crosses to the
  preload and the main process as a copy of its own bytes: the engine's is a view into its whole memory, and the
  context bridge and Electron's IPC copy a view's entire buffer. Sending the view held a match to 4 to 6 frames a second
  on an M1 MacBook Air; the copy, 145 to 159 (2026-12-14).
- **GPU and screen.** The desktop client asks Chromium to prefer the faster GPU on machines with two
  (`force_high_performance_gpu`, `src/main/chromium.ts`). Electron's `powerSaveBlocker` keeps the display awake
  while the game page is open (`src/main/awake.ts`), including when the player is watching a round.
- **Content:** the same protocol as the play page, answered by the main process under `app://nostalgia/content/<server>/`
  from this computer: Valve's game data, then Nostalgia's map pack, then the server's own files above both, as that
  server's engine reads them (`src/main/content.ts`). Two more paths make it the join's store: `hashes.json` and
  `by-hash/<sha256>`, so the loading screen loads everything from this device.
- **Server files:** a Nostalgia Server lists its own client files on its game port (`GET /nostalgia/files`,
  `apps/server/src/main/client-files.ts`); the client fetches what changed before each join, checked by size and
  SHA-256, and drops what the server no longer has. A server without the list leaves the engine's own downloads to
  fill the gaps.
- **Server list:** the site's `GET /api/servers?games=all`, at most every 30 seconds (Cloudflare counts each fetch against the
  Worker's daily requests), with Refresh no sooner than 10 seconds after the last fetch. Ping and players come from
  the servers themselves over UDP (A2S_INFO and A2S_PLAYER, or Quake III Arena's getstatus), which a browser can't send.
- **Links:** `nostalgia://<address>:<port>` opens the client on that server, which joins only when the player presses
  Join. The link is read strictly (an IPv4 address or a host name, and a port) and never reaches the engine as text.
- **Game files:** Steam's Half-Life where it's installed, read only, or SteamCMD's app 90 downloaded into the app's
  folder, then the map pack Nostalgia Server pins (`src/main/game-files.ts`).
- **Half-Life** plays on Counter-Strike's page (`game.html`, `GameScreen`), over the same UDP link. The mode says which
  game folder the engine runs (`modOf` in `packages/protocol`), and with it the client build, the base file list and the
  search order: `valve/` alone, without the map pack. Its HUD is
  ours too (see [Half-Life's HUD](#half-lifes-hud)). No plugin announces a
  map change there, so at the engine's "reconnecting" the session leaves, asks the server for its map, loads that map's
  files and joins again (`apps/web/lib/game/session.ts`).
- **Quake III Arena** has its own page (`quake3.html`, `src/renderer/quake3`): the browser's screen for the game
  (`apps/web/components/quake3`), joining over WebTransport from the page to the server's host, which also sends the
  game's packs. Electron's Cache Storage takes no `app://` addresses, so the packs are kept under a made-up `https://`
  one. The page's policy lets it reach only the hosts a join got ready (`src/main/scheme.ts`).
- **Launcher** (`design/desktop-games.html`, Stage; `src/renderer/launcher`), in the glass look the server's page and the
  site have. **Who's playing?** shows the profiles as tiles: pick one and press Next (or Enter). The pencil opens the play
  page's setup window for that profile's settings outside a join, with a part for Quake III Arena. **Servers** fills the
  window with the picked server's map, or its mode's picture, with **Join**. One list has every game's servers, pinned
  ones first (kept in `localStorage`, `nostalgia.client.pinned`, at most 50, and still asked for their ping when the list
  no longer has them), then by ping, and the dock has every mode. **Game files** opens at the first join that needs
  Counter-Strike's, and goes on with the join once the game and the map pack are here. A nostalgia:// link opened
  mid-match asks before it leaves the match.
- **Updates** (`design/client-updates.html`, option A): the version in the launcher's top right turns amber when a
  newer version is out and opens an Updates drawer: the installer for this computer, how to install it over this one,
  and What's new. The main process asks GitHub's releases when it starts and every 6 hours, never during a match's
  page, and keeps the answer in `updates.json` (`src/main/updates.ts`). Only releases that change the game count: a
  release whose notes are all Nostalgia Server's or the site's builds a new client too, but isn't shown
  (`src/shared/updates.ts`, `GAME_SCOPES`). Download opens the installer in the browser; updating in place would need
  a Developer ID signature on macOS. The release code (versions, GitHub's answer, what was seen) is Nostalgia Server's,
  shared in `packages/protocol` (`releases.ts`, `githubReleases.ts`, `changelog.ts`).

## Web play on the site (`apps/browser-client`)

The page at `nostalgia-games-server.download/play/?server=<ip>:<port>` gets the services port and certificate fingerprints from
the site's server list. The game screen, engine builds and extra packs come from the site. Status, game data
and gameplay travel directly to the host over WebTransport. Each browser gets its own loopback UDP socket.
See [web play](../apps/browser-client/README.md) for rollout, limits and certificate rotation.

## Targets

| Moment | Target | How |
| --- | --- | --- |
| First visit, Play → in game | 20–60 s, limited by the host's upload | about 50 MB from the host, engine starting in parallel |
| Return visit, any server | 2–3 s | nothing downloaded; files come from the device cache |
| Map change | no wait | the next map (2–3 MB) comes over the open connection before the change |
| Game update | only what changed | fingerprint-addressed packs |

A player downloads the standard files once, from whichever server they join first. Every host
builds identical packs, so the fingerprints match everywhere and hosts mostly serve newcomers.

## Measured sizes

From the local install in `apps/server/server-data` and the published WASM builds (December 2026).

| What | Raw | Compressed |
| --- | --- | --- |
| Both game folders (`valve` + `cstrike`) | 781 MB | 408 MB (gzip, server binaries removed) |
| Engine WASM (`xash.wasm`, WebGL2 renderer, filesystem) | 4.2 MB | 1.34 MB (Brotli) |
| CS client and menu WASM (`cs16-client` 0.1.2) | 1.0 MB | about 0.35 MB |
| Core candidates: `cstrike` models, sounds, sprites, UI, `decals.wad` | about 72 MB | 40.3 MB (gzip) |
| `valve/halflife.wad` (textures many CS maps use) | 36 MB | 25.6 MB |
| `cstrike/gfx/env` (all skyboxes) | 25 MB | 10.9 MB |
| `de_dust2.bsp` | 2.0 MB | 0.9 MB |

The usual approach (one zip of everything, unzipped into memory on every visit, as
`webxash3d-proxy` does) costs about 400 MB per visit once its one-hour cache expires, plus a second
full copy in memory from the unzip.

## Packaging (`packages/content`)

Built so far: the per-file manifest with SHA-256 per file, and texture WADs trimmed to what each map uses
(`wad.ts`, `bsp.ts`, `select.ts`). The packs below are still the plan for the core files. A shared package,
run in two places:

- **Nostalgia Server** runs it on the host's own game folder, once per change of that folder, and keeps
  the packs in user data. The bridge serves them.
- **Our CI** runs it on a reference install to produce the fingerprint list. CI publishes the list
  only, never the files.

Output must be byte-identical everywhere: entries sorted, fixed timestamps, fixed compression
settings, no host-specific paths.

- **Strip.** Drop everything a CS client never opens: Half-Life single-player maps, media and voice
  lines, native `dlls/` and `cl_dlls/`, training maps and sounds, bot data. Which `valve/` files CS
  needs is measured, not guessed: the engine spike logs every file the client opens on each stock
  map (see "Spike" below), and the union becomes the include list.
- **Core packs.** Files needed on every map, split by kind (models, sounds, interface and sprites)
  so they download in parallel and an update touches fewer bytes. Zip with deflate; the engine reads
  `.pk3` natively.
- **Map packs.** One per map: `.bsp`, `.res`, overview, its sky, and the textures the map uses
  from external WADs. The BSP stays byte-identical, because the client compares a map checksum with
  the server. Textures go into a per-map WAD; the open question for the spike is whether the engine
  re-reads WADs on each map load, which decides whether the client swaps in each map's WAD under the
  original name or assembles one from all loaded maps.
- **Fingerprint list.** `{ version, packs: [{ id, kind, sha256, size, files }], maps: { de_dust2: packId } }`.

## Game file transfers

The public site requests files over WebTransport streams on the same session as the game datagrams.
Docker and development pages fetch files over HTTP from their content servers and use WebTransport
for datagrams alone. The engine's emulated HTTP downloader reads from the same content source.

## Client loader (`apps/web/lib/game`, built)

The content protocol is `ContentManifest` in `packages/protocol` (`content.ts`): per-file SHA-256 rather than
packs, so a file shared by many maps and servers is stored once. `tools/dev-content` serves it for the dev
server. Nostalgia Server serves the same manifest for both browser clients.

1. `session.ts` fetches `manifest.json?map=…`: engine modules, the map's game files (texture WADs trimmed to
   what the map uses, by `@nostalgia/content`) and the server's own files (`custom`).
2. `content/plan.ts` orders the work: engine modules first, then shared files, then the map and custom files,
   biggest first, skipping hashes already in Cache Storage (`content/store.ts`, `nostalgia-content-v1`).
3. `content/download.ts` streams each file and checks size and SHA-256 before storing and using it.
   **Bundles** (`packages/content` `bundles.ts`, `content/bundles.ts` in the page): the manifest also lists its files
   as gzip downloads of about 4 MB, small files together and large ones alone. The page takes a bundle when at least
   half of its bytes are missing on the device, unpacks it as it arrives, never past the sizes the manifest gave, and
   checks every file as before. Whatever a bundle doesn't bring is fetched file by file, so pages and hosts of before
   2027 work with newer ones. A first join on de_dust2: 76.9 → 41.1 MB of game files, 789 → 26 requests (2 January
   2027). A host makes each bundle when it is first asked for (3 s for all of de_dust2's on an M1) and keeps up to
   256 MB of them in `web-bundles` in its data folder, for all its servers; deleting that folder is harmless. The
   game client reads its files from the same computer and has none.
4. The engine boots from the module bytes once they are in and the join's `setup` promise has resolved
   (`engine/boot.ts`), while game files keep downloading; each file is written into the engine's file system as it
   arrives, or as soon as the engine is up for those that came first. The boot waits for Emscripten's run
   dependencies to reach none, since the engine keeps loading its libraries after `init()` resolves: `main()` run
   before then corrupts its memory ("memory access out of bounds", then "table index is out of bounds"). With every
   file already on the device, `main()` follows the boot at once.
5. `connect` goes through the transport (`transport/`, WebTransport on both the site and Docker).
   `engine/console.ts` reads the engine's log for the loading screen: `BUILD … SERVER` (connected),
   `Setting up renderer` (map loading), `client connected at` (in the match), and files it fetched itself. It also
   reads a server turning the join down (`Server was reject the connection: …`, Xash3D FWGS's wording) as `full`,
   `busy` (too many joins still loading from one address: `sv_connect_max_per_ip`, which Nostalgia Server turns off, as
   every web player comes from one address) or `other`. A full or busy server leaves the engine up (below); any other refusal ends the join at
   once with what the server said.
6. The join gives up after 30 s without progress, not after a fixed time, so a slow but moving join finishes.

The game can play sound and incoming voice chat, but players cannot transmit voice. Xash opens the microphone
when it sets up voice chat, even before push-to-talk. This can switch Bluetooth headphones into call mode for
every app. At boot, `engine/audio.ts` tells SDL that microphone capture is unavailable. The check depends on the
engine build, so `engine/audio.test.ts` opens the packaged audio driver and checks playback and capture on upgrades.

Still to build: `navigator.storage.persist()` after the first game, a storage estimate before large downloads,
and the Account page's view of stored files.

### Waiting out a full server (design/join-full-server.html, option A)

A join the server turns down as full or busy ends on the Couldn't join window with **Keep trying**
(`components/game/FullServerWindow.tsx`). The engine can start only once per page, so it isn't stopped: it stays up,
not connected, and every later try is another `connect` in it (`ServerFull.keepTrying` in `session.ts`). Pressing Keep
trying turns the window into the wait: the slots as a row of cells, the time waited, the tries, and Stop waiting (Esc),
which brings the window back with the engine still up.

- **When to try** (`lib/game/slotWait.ts`): the play page reads `server.json` every 4 s (Nostalgia Server refreshes it
  from its own A2S query every 2 s, so this asks the game server nothing) and tries only once a slot shows free. A
  try the server turns down again holds the next one back 5 s, then 7.5 s, 11 s and so on up to 30 s, each moved by up
  to 20% so players waiting together don't all try at once. Without a count to read (the dev page), the backoff alone
  decides. It never gives up on its own.
- **Bots** never fill a server against people: Nostalgia Server leaves YaPB's `yb_autovacate` on, so bots keep one slot
  free for a person, and one leaves as soon as a person connects. Full means full of people.
- **A new map:** if the server changed map during the wait, the try first puts in the new map's files the engine
  doesn't hold yet (`missingFiles` in `content/plan.ts`, by path and SHA-256, since a map's trimmed WADs keep their
  names).
- **Getting in:** a short chime (Web Audio, opened by the Keep trying click, as browsers ask) and the tab's title, "In
  game · …", until the player looks at the tab; while waiting, it reads "Waiting for a slot · …"
  (`lib/game/chime.ts`, `lib/game/waitView.ts`). A background tab's timers run slower, so a hidden tab may look less
  often than every 4 s.
- **Busy:** Xash3D FWGS turns away a join from an address that already has `sv_connect_max_per_ip` joins loading (3 by
  default). Every browser player comes through the host's bridge from 127.0.0.1, so Nostalgia Server turns the limit off (`JOINS_PER_ADDRESS` in `apps/server/src/games/cs16/launch.ts`).
  Other Xash3D servers may still be busy.
- **Unfinished joins:** Xash3D FWGS drops a join that is still loading after 60 s, then by default bans its address for 2
  minutes and drops everyone playing from it (`sv_connect_timeout_ban`). Nostalgia Server turns that off too, or one
  closed tab would throw out every browser player.

### When a match ends

The engine runs in developer mode (the join needs its `BUILD … SERVER` line), and in that mode it leaves a server by
opening its console over the game. The player sees ours instead, and goes back to the page they came from.

- **Knowing it ended** (`session.ts`): a kick's line (`You were kicked from the game with message: "…"`, read in
  `engine/console.ts`, with ReGameDLL's "Player idle" put in words), a server that stops answering
  (`Server connection timed out.`), the bridge closing, or the engine failing. Every other way out is silent, so
  `engine/leaving.ts` watches the engine's packets for the `disconnect` string command it sends the server as it
  leaves, at any bit of a packet. A map change sends it too: there the engine prints `reconnecting...` in the same
  call and asks for a challenge in its next frame, and the watch waits 80 ms of the page's frames for either before
  it calls the match over. The first reason heard is the one reported, once.
- **Going back** (`components/game/GameScreen.tsx`): the Left window covers the game at once, over the map's picture
  rather than a shade, so the engine's last picture never shows, and the page goes to the exit's address. Leave
  server in the Esc menu goes there too. Nostalgia Server's list of servers opens the play page with `?from=list`, and
  it goes back to the list; from a server's own page, back to that page (`apps/play/src/page/back.ts`). It leaves why
  in the tab's session storage (`nostalgia.play.left`), and the page there shows it in its toast for 9 s
  (`apps/server/src/renderer/left-note.ts`).
- **Admins** are never kicked for idling: the game's idle kick (`mp_autokick`, the same switch as kicking team
  killers) passes over anyone with a role, as Nostalgia Server's admin plugin keeps their last movement current.

### Classic warmup

On Classic servers with AMX Mod X, `nostalgia_warmup` sends the remaining seconds in `StatusValue` slot 138.
The HUD and Esc menu use that countdown even if the game sends a different round time at respawn. A value of
-1 restores the regular clock at the first live freeze time. A map deadline during warmup waits for that round.

### When the server changes map

On automatic rotation, the server's `nostalgia_mapchange` plugin sends console `TextMsg` notices to every client,
including late arrivals. The HUD shows the next map under the clock for five seconds, then keeps a single line.
A round that could reach the time limit gets a preview at freeze time. Only the round still running at the deadline
gets the last-round announcement. CSDM and GunGame get a timed warning because their rounds never end.

The last round ends as any other. The next one starts frozen, for longer than the 5 seconds until the map changes: the
plugin raises `mp_freezetime` for that round alone. In CSDM and GunGame it freezes the players itself for the last 5
seconds on the clock. The freeze repeats the `soon` notice, so the HUD shows the next map again. An edited map pool or
an admin's new game still withdraws the change then. If no round follows the last one, the map changes without a freeze.

One second before the end of the freeze the plugin sends the target map, for the clients to disconnect before
`changelevel`. From then on the change can't be withdrawn.
The session keeps the transport and engine open. It waits at least seven seconds, installs the target manifest's
files and checks the live server map where a probe is available. The file check compares each path and hash even
on a return visit because maps can share a WAD name while using different sets of textures. Leave cancels the wait.

For a manual change or an older server the engine handles the reconnect. Both paths show the loading view.

- **Steps** (`session.ts`, `onMapChange`): `started` on a scheduled disconnect or the engine's `reconnecting...` line, `connected` on the next
  map's `BUILD … SERVER` line, `loaded` on its `client connected at` line. The next map's load is reported as a
  join's, from the connect stage on. A change that makes no progress for 30 s (90 s while the engine downloads files
  from the server; `engine/joinWatch.ts`), is turned down, even for a full server, or drops ends the match as above.
- **The screen** (`components/game/GameScreen.tsx`): the loading view, with Playing as and Leave server in place of
  Cancel. Our in-game screens go while it shows, and come back fresh on the next map. Key presses reach neither the
  engine, where Esc would open its own menu and ~ its console, nor us; key ups still reach the engine, so a key held
  as the map changed is let go (`lib/game/mapChange.ts`, `holdKey`).
- **The next map's name and picture** on a manual change come from the server. The engine never prints the map's name, so the page reads it from the
  server's state every second, as for a full server's wait (the play page's `server.json`, which Nostalgia Server
  refreshes every 2 s). It takes a map other than the last at once, and the same map (a restart) from 2.5 s after the
  engine reached the server, when the state can no longer be the old one (`nextMap`). Until then the view shows
  "Changing map" without a name. Pages without the state show none.

## In-game screens (`apps/web/lib/game/match`, `components/game/overlay`)

Picked from `design/ingame-ui.html`: scoreboard, team picker (with a skin step), buy screen and plugin menus in
style B (glass), the HUD in style C (broadcast), with a redrawn bomb icon. They are HTML over the game and work on
any server, because they read what the server already sends every client:

- **HUD messages.** The engine keeps the client's message handlers in a fixed table (`cl_user_message_t`:
  `char name[32]; int number, size, func`). `engine/userMessages.ts` finds it by name in the engine's static data,
  and puts a small WebAssembly trampoline in each handler's function-table slot: our code reads the message, then
  the game's own handler runs as before. A listener can also keep a message from the game (its own menus, the bomb
  and buy-zone icons) or change it (HideWeapon, below). The engine's memory, table and exports come from Emscripten's
  `instantiateWasm` hook in `engine/boot.ts`.
- **Names and pings** come from the client's `g_PlayerInfoList`, refreshed by calling its own
  `CHudScoreboard::GetAllPlayersInfo` (found with the engine's exported `dlsym`).
- **Scoreboard icons** (`design/hud-scoreboard.html`, B) use the engine's `*bot` and public `f16cc` userinfo keys.
  A robot takes the place of a flag. The searchable country picker filters by name, code, capital and region.
  Automatic country lookup (`GET /api/country` on the site at join) is the default; Hidden skips lookup and shows a
  neutral striped placeholder. A manually chosen country also skips lookup. Only the two-letter code goes into userinfo.
  The admin plugin sends
  shields for admins and owners as two 16-bit masks in StatusValue slots 62 and 63. Slot 44 remains the local role.
- **War3FT scoreboard** (Frozen Keep in `design/war3-scoreboard.html`, preview at
  `/dev/hud?moment=war3Scoreboard`). TAB adds each player's portrait, race and level to the team tables.
  Nostalgia Server sends only the public race and level in StatusValue slots 65–96, indexed by player number.
  Older servers supply the local player's status line. Other rows show a dash because a spectator note may
  describe a previous occupant of the slot.
- **The game's HUD steps aside**: the parts ours replaces (health, armour, the clock, money and the scenario icon
  beside the clock) are switched off by their Draws (`engine/hudElements.ts`, as the spectator screen is).
  cs16-client hides all of them with one HideWeapon bit, the health one, which also hides its radar, and that stays
  when ours can't run (below); its own bits for the clock and money do nothing. A client without those Draws gets the
  health bit instead, on every HideWeapon the server sends and after each spawn, and no radar. A death's Health 0
  never reaches the game: cs16-client 0.1.2 opens its scoreboard whenever its health is 0, with no setting to stop it.
- **Stripes** (`overlay/Vitals.tsx`) shows HP, armour and the active gun's clip and reserve on 30% glass.
  Only CHudAmmo's draw sees the temporary hide flag. It draws the crosshair first, then the wrapper restores
  the flags and draws the weapon list. Input keeps working. Without the required symbols or messages the native
  counter stays. The War3FT skill menu (`match/war3Skills.ts`) shows each numbered choice and its effect
  on a separate translucent row. Preview it at `/dev/hud?moment=war3Skills`.
- **Inventory** (`overlay/Inventory.tsx`, `match/inventory.ts`) shows what the player carries above the money.
  The client supplies the weapon bits through `engine/weapons.ts`, so dropping a gun removes it even when its ammo
  stays. WeaponList and AmmoX supply the reserves and grenade counts, CurWeapon lights the selected slot, and
  ItemStatus and NVGToggle control the night vision icon. When the client exposes the weapon bits, the HUD turns off
  the fading pickup history with `hud_drawhistory_time 0`. Switch
  between `inventory` and `swap` at `/dev/hud` to preview a change of guns.
- **Radar** (`match/radar.ts`, `overlay/Radar.tsx`; `design/hud-radar-map.html`, B for size, look and marks): ours in
  place of the game's, whose Draw is switched off. A square in the top left, 140 HUD pixels (never more than 30% of the
  picture's height, for phones), turns with the camera, which it reads each frame from the client's exported `v_origin`
  and `v_angles` (`engine/view.ts`). Under its marks lies the map seen from above (`@nostalgia/protocol/radar`): our own
  render, toned down so the marks lead, with its mask letting the radar's dark glass show where there's no map; the game
  screen passes it from its `pictures` folder (`mapArt.ts`). A map without one gets a survey grid fixed to the map,
  lines every 256 units and brighter every 1,024, with north marked on the rim and the map's name at the foot
  (`design/radar-extras.html`, 1A). It shows what the game's does: teammates from the server's Radar message, as a
  5-pixel dot in a white ring with a dark edge, an arrow up or down for one more than 128 units above or below, and for
  terrorists the bomb, dropped or planted (BombDrop; the game shows even the plant to terrorists alone), plus a red ring
  on whoever carries it. The server sends a teammate's position once a second while they move, so a dot glides from one
  to the next. It reaches 1,230 units each way, at the scale B chose (1,500 over 168 pixels) on the smaller square
  players asked for; anyone further sits dimmed on its edge. Free-for-all servers send every
  position as 0,0,0, which is ignored. The marks and the picture are moved by transform alone, so nothing repaints per
  frame: the picture is one layer the compositor turns. A client without those exports keeps the game's radar. Its
  extras (`design/radar-extras.html`): carrying the bomb in a bomb zone, when the HUD's PLANT HERE flag shows (the c4
  StatusIcon flashing), its rim glows red with a PLANT tag, pulsing with the flag (2A); and when a round ends with the
  bomb blown or defused, a heat bloom with embers (or a cool blue glow) plays where it was planted, which everyone hears
  (BombDrop), and the radar jolts; the map stays warm round a scorch until the next life (3C). Without motion only the
  warmth and the scorch show.
  Its size and shape are the player's (`setup/radarStyle.ts`; `design/radar-size-shape.html`): Large, Medium
  at 80% (the default) or Small at 60%, all reaching as far (2A, 3A), and square (`rectangular` in what is kept) or round (the default), with a
  dark compass ring whose ticks turn with the map and north always on it (1B); what is out of a round one's reach sits
  on the circle inside the ring. They are picked in the settings window's Radar section (4A) or, live, in the Esc menu's
  Radar panel, and kept in the player's profile. The size goes on the overlay as `--radar-scale` (`useRadarScale.ts`),
  and everything placed by the radar takes `$radar-side` or `$radar-freed` from `_kit.scss`, so it follows: the FPS
  counter, the TV, plugin menus, War3FT's skill menu and the next map's notice. Preview them at
  `/dev/hud?size=small&shape=round`.
  On Zombie Plague (`design/radar-zombie.html`, `radarLook`), whose maps are dark, the daylight picture would glare:
  humans, the survivor, the dead and spectators see it dark, lit round them and further ahead like a flashlight, which
  flickers faintly (1B). A zombie (the first one too) sees it through its green night vision: scan lines rolling down,
  a green rim, glitter twinkling and motes rising; the nemesis through its red one, in blood: splatter in two corners,
  drips oozing from the top edge, red glitter and a rim beating like a heart (2D). They follow the bridge's role slot,
  so the look changes as the player is infected and goes back to the torch on death. The marks stay as they are. Each
  spark, mote and drip moves by transform and opacity alone; without motion they stand still, at half strength.
- **The radar's TV** (`match/radarTv.ts`, `overlay/RadarTv.tsx`; `design/radar-extras.html`, 4A): between rounds of
  the classic game the radar turns into a small TV, for the dead too. 2.2 s after a round ends (once the bomb's bloom
  has played) it shows the result, then the next round's number (from the score: CS 1.6 sends none, so a draw leaves
  it a round behind) and the score, then three reels spin to the round's luck: lucky, even or unlucky. The forecast
  is chance, seeded with the server's name, the map, the round and the team, so teammates see the same one with
  nothing sent between them; the next round's end stamps whether it came true. The server's name and the map run
  along its foot. It switches off when the next round goes live: ReGameDLL sends the round clock again as freeze time
  ends, and a clock of more than 30 seconds after a round's end is a round's, not a freeze time's (`RoundEnd.live`).
  The game waits 5 seconds after a round, then freezes the next for `mp_freezetime` (6 by default); the reels land 7
  seconds after the round's end, so with no freeze time they never spin. The play setup's *Luck roulette between
  rounds* turns the reels off, leaving the result and the next round.
- **One size for the picture** (`lib/game/hudSize.ts`, `overlay/useHudSize.ts`; `design/hud-scale-alive.html`): the
  screens are laid out for a 1280 by 720 picture and grow with it, as much as that fits into the game's picture, by
  hundredths, from 1 (a phone or a small window keeps it) to 3 (4K). Every length in their stylesheets is `hud(n)`
  (`overlay/_kit.scss`), n times `--hud-px`, which `useHudSize` sets on the overlay from its own size; code that sets a
  size uses `hudLength`. A style test keeps plain pixels out, but for the queries on the picture's own size. The
  game's own HUD grows by the same number: every join sets `hud_scale` to the pixel ratio times it
  (`engine/startup.ts`), and a resize sets it again (`session.ts`).
- **Players alive** (`match/alive.ts`; `design/hud-scale-alive.html`, look B): beside each team's score, a pip a player,
  lit while alive and an outline once dead, the living nearest the clock; past 8 players the count shows too, and past
  10 the pips draw thinner. They come from the scoreboard's teams and dead flags (TeamInfo, ScoreAttrib), which the
  server keeps up to date for everyone: a player who joins mid-round arrives dead. Zombie Plague keeps its own meter.
- **State** is a pure reducer (`match/state.ts`) behind a small store; each screen subscribes to its own part with
  `useSyncExternalStore`, so a money change re-renders the money and nothing else. No screen runs per frame.
- **Keys** are routed in one place (`match/keys.ts`), ahead of the engine's own handler: Tab, M, B plus two digits
  (codes numbered per team, so B 4 3 is the AK-47 or M4A1), F3/F4, 1–0 in menus, Esc, and 4 for grenades
  (`match/grenades.ts`): the game's fast switch shows its weapon list when slot 4 holds more than one grenade, so
  4 brings out the first grenade carried and each further press the next. Y and U open our chat box (below), and
  never reach the game. Shift+F and F8 turn the FPS counter on or off. The game's console never opens: its key (`, ~) never reaches the game. Every join also binds C to crouch and V to the report radio
  menu (`engine/startup.ts`). Ctrl+W would close the tab. When the game files omit `cstrike/config.cfg`, as on
  the site, the client sets movement, action, number and scroll wheel bindings before applying player settings.
  The public host keeps its local configuration files private.
- **Esc in full screen** (`lib/game/fullscreen.ts`): a browser leaves full screen on Esc before the page hears it, so
  Esc closing the admin bar or a menu, or opening the Esc menu, dropped the player out of full screen. Entering full
  screen from the corner's Full screen chip, Alt+Enter or the Esc menu now keeps Esc for the page with the Keyboard Lock API
  (Chrome, Edge and Opera on a computer): a press reaches our key handler like any other key, and holding it down for
  two seconds leaves full screen, as the browser says on the way in. The Esc menu frees the mouse as it opens, which
  Esc no longer does there, and its tile reads Exit full screen while full screen. Where Esc can't be kept (Firefox,
  Safari), full screen ending any way but our own button or Alt+Enter opens the Esc menu, with a line saying the
  browser did it (`menuNote` in `lib/game/gameMenu.ts`).
- **Esc menu** (`components/game/GameMenu.tsx`, `lib/game/gameMenu.ts`; `design/play-glass.html`, option B): the whole
  game, HUD included, goes under darkened, blurred glass, with a live line (the round's clock, the score, your health:
  the match goes on), the server and map, a big Resume, and the rest as tiles: Full screen (Exit full screen while in
  it), Admin menu for admins, Copy invite link, Leave server, and Quit Nostalgia in the desktop app. Each client passes
  its own extras through `GameScreen`'s `menu` prop: the invite link (the site's `/play/?server=…` from web play and
  the app, the play page's own address from Nostalgia Server) and, in the app, Quit. Focus starts on Resume and stays
  in the menu, arrows and Tab move it, and keys other than Esc and F2 don't reach the game while it's open. Full
  screen puts the game back in full screen and takes the mouse in one click, as browsers won't enter full screen on
  an Esc press. Players who ask for less transparency get the glass without blur, and nothing moves for reduced
  motion.
- **Corner chips** (`components/game/CornerButtons.tsx`; `design/pause-menu.html`, corner option 1): while the page
  isn't full screen, however it got there, the top right corner shows Menu (opens the Esc menu) and Full screen (back
  into full screen and the game, Alt+Enter), each with its key. Menu stays where the browser has no full screen (an
  iPhone), and shows only in the match. They hide while the menu is open, dim while the game has the mouse, shrink to
  their icons in a narrow game, and the HUD's kill feed starts under them. The desktop app shows neither.
- **Under the clock** one band shows, in our style, what the game and plugins would print over the middle of the
  screen: Ultimate Sounds' announcements (`match/announce.ts`), the game's "bomb planted", and a round's end, its
  result from the game's centre message with StatsX's awards and team numbers from its HUD text (`match/roundEnd.ts`).
  The announcements draw at twice the HUD's size while the widest of them (a 1 vs 1 between two cut names) clears the
  kill feed's widest row on either side; a narrower picture draws them smaller, down to the HUD's own size, and a long
  line wraps. Names in the feed and the 1 vs 1 are cut at 110 of the HUD's pixels.
- **Vote kick** (`match/voteKick.ts`): Nostalgia Server's plugin sends each player whether they may start one as StatusValue
  slots 42 and 43. While dead, a button above the spectator bar runs `votekick` (or K) once the server says it's
  ready, and otherwise says why not: kills still needed, a wait counting down, a vote already on, a team too small.
  The vote itself is the plugin's menu, 1 yes or 2 no.
- **Admin command bar** (`match/admin.ts`, `lib/shared/adminBar.ts`, `overlay/CommandBar.tsx`; `design/admin-menu.html`,
  option C): on servers with Nostalgia Server's admin plugin, F2 opens one search box at the top of the screen, and so does the
  console key (`, ~) for admins (for anyone else it does nothing); the Esc menu's
  Admin menu tile opens it too. While a moderator, admin or owner is dead or spectating, a card bottom right names
  both keys (`match/adminHint.ts`, `overlay/AdminHint.tsx`; `design/admin-hint.html`, option C); it stays until they
  play again, hides while the bar is open, and opens it when clicked with the mouse free. With nothing typed it lists what the admin may
  do: commands (restart the round, a map vote, bots), players, then maps, each map with when it last ran. Typing
  finds any of them; Enter or → opens a player or a map, whose actions sit on letter keys (S slap, Y slay, T/C/P
  move, K kick, B ban, A make a moderator), with a ban's length or a role on digits one level further. V puts maps
  on the next vote, which fills up with the maps played least lately. Esc clears the search, then goes up a level,
  then closes; F2 or ~ closes from anywhere; Tab jumps between groups. While it's open it has the keyboard: key ups still
  reach the game, so a key held as it opened is let go. The plugin sends each player's role as StatusValue slot 44,
  and the bar asks for its lists with `oa_list`, whose answer comes back as console lines starting `[oa] ` (each
  under AMX Mod X's 125-byte console limit) that never reach the console. The bar offers only what the role allows,
  by the rules in `packages/protocol/src/admins.ts` (the plugin's are in `nostalgia_admin.inc`), and the plugin still decides. A player without a role gets a box for an
  invite code instead (`admin CODE`). The server knows an admin again by a secret this browser keeps per server
  (`lib/game/adminKey.ts`) and sends as userinfo `_oa` when joining; the plugin keeps only its hash.
- **War3FT's XP** (`match/war3.ts` parseWar3Award, xpScenes; `overlay/War3Hud.tsx` XpCut; `design/hud-feed-notices.html`,
  option C): its chat lines about XP gained or lost ("You have been awarded 25 XP for killing the enemy") and its "You
  gained a Level" show in the War3FT panel for 3.2 seconds, parts that come within 1.5 seconds added up: the ring
  glows, the XP count runs up with it, and the face cuts to a small TV like the radar's: static, "+35 XP", static,
  "Kill / Headshot", static, and the face again (red for XP lost; gold, with the level badge popping, for a level).
  Nothing beside the ring moves; a screen reader hears "+35 XP, Kill, Headshot". Nostalgia Server turns on War3FT's kill XP lines (`wc3_show_kill_obj`). While dead the panel shows the
  player watched, so the lines stay in the chat then.
- **War3FT's race info** (`match/war3.ts` isWar3RaceInfo): the race, "Level 0" and a line per skill, which War3FT
  shows in the middle of the screen for 8 seconds at every spawn and for `/level`, never reaches the game's HUD. The
  panel shows the race and level, and War3FT's skills menu the skills.
- **War3FT's keys** (`match/keys.ts` routeMouse, `match/war3Races.ts` RACE_ACTIONS; `design/war3-shop-races.html`):
  on a War3FT server, and only there, the overlay sends War3FT's own commands, so the player's binds stay as they were.
  The middle mouse button is `ultimate` for every race (Undead's Suicide Bomber is pressed too: once to arm it, again to
  go off). H is the race's action: `ability` (Serpent Ward) for the Shadow Hunter and `levitation` for the Undead,
  following the race as it changes; E stays the game's Use key. `-` and `=` open the two shops.
- **War3FT's action slots** (`overlay/War3Hud.tsx`, option 1C): two Warcraft-style slots beside the War3FT panel, the
  ultimate (locked until level 6, lit when ready, with its mouse key) and the H action for races that have one. The
  panel's ring holds the race's face (`match/war3Art.ts`, the war3ft.net "Choose Your Race" pictures, served from the
  pictures folder as `war3-race.<race>.webp`), with the race emblem if the picture doesn't load.
- **War3FT's shops** (`match/war3Shop.ts`, `overlay/War3Shop.tsx`, option 2A): the buy screen (B) gets two more
  categories, War3 shop 1 on 9 and shop 2 on 0, which send `shopmenu` or `shopmenu2` and show the shop as tiles with
  each item's icon, what it does, its price, and whether it is owned or too dear; a digit buys with `menuselect`.
  Prices are read from the menu War3FT sends (they rise with the level, 70% of full at level 0), so a server's own
  prices show. A shop opened with `-`, `=` or `/shopmenu` shows the same tiles on their own.
- **War3FT's race picker** (`match/war3Races.ts` war3RaceMenu, `overlay/RacePicker.tsx`, option 3C): War3FT's race
  menu becomes a film strip of portraits, heroes after races; the chosen one opens wide with its skills, passive,
  ultimate and XP. Arrow keys move, Enter or a digit picks, and the strip marks "Your race" and "Next round".
- **Chat box** (`match/chatBox.ts`, `overlay/Chat.tsx`): Y says to everyone and U to the team, in a box under our
  chat lines in the bottom-left stack, in place of the game's own "say:" line, which it drew small and faint at the
  top of the screen. It opens over any screen. While it's open it has the keyboard (key ups still reach the game, so a
  key held as it opened is let go), every line kept stays up, and Tab switches between everyone and the team. Enter
  runs `say "…"` or `say_team "…"`, with double quotes made single and control characters dropped so the line
  stays one argument, cut to the game's 127 bytes; Esc drops it.
- **Emoticons** (`packages/theme/src/emotes`, which Nostalgia Server's page shares, and `components/game/emotes`;
  `design/chat-emotes.html`, B with the row), in every game's chat: `:)` or `:bomb:` in what a player says shows as
  a picture. Each of the fourteen modes has its own character for the ten moods and four named pictures; a name of
  another mode stays text. The line itself is sent as typed, so other clients read `:)`. Only whole words turn into
  pictures, never part of an address, a path, a time or a score, and never the game's, a plugin's or a radio line. What
  the host writes from Nostalgia Server's page has them too (`isWritten`). A `:` in the chat box opens a row of the mode's
  pictures: letters narrow it, the arrow keys move the marker, Tab puts the marked one in (in place of
  switching who hears it), and Enter still sends. The pictures are paths in the page (`heads.ts`, `moods.ts`,
  `named.ts`), all our own, with no files to load. *Emoticons in chat* in each game's settings turns them and the row
  off. `/dev/hud?moment=chatEmotes`, `/dev/suit` and `/dev/arena` show them.
- **Kill feed** (`match/killFeed.ts`, `overlay/KillFeed.tsx`; `design/hud-feed-notices.html`, option A): ours on
  every server, so the game never draws its own. A glass row per death: the killer, the game's own weapon picture
  drawn white from its HUD sprites (`model/sprite.ts` reads `sprites/hud.txt` and the `.spr` sheets; the skull for
  anything without one), a bloody head for a headshot, and the victim, in team colours. Our kills are edged gold, our
  death red, a team killer's name is red; five rows at most, six seconds each. Zombie Plague's infections show the
  virus in place of a weapon.
- **Centre notices** (`match/notices.ts`, `overlay/Notices.tsx`; `design/hud-feed-notices.html`, option B): the
  game's centre text that comes as one of its tokens ("#Not_Enough_Money", "#Switch_To_BurstFire") shows in our words
  for 2.5 seconds as a pill by the crosshair. Buying's refusals and a fire mode (shown as pips) go just above it, where
  the player is looking: option B put them in the bottom right, over the money and the ammunition, and players missed
  them there mid-fight. The money still flashes red and shakes for "Not enough money", and "Buy time is over" still
  strikes through the BUY flag until the next round's clock. The rest (where to plant, a teammate dropping the bomb,
  defusing) goes just under the crosshair, by the keypad. Other tokens, and plugins' own centre text, stay the
  game's. The game's hints (HudTextPro) are still its own.
- **Corner notices** (`match/chat.ts` textMsgLine): the notices the game draws in a corner (TextMsg to
  `HUD_PRINTNOTIFY`), such as "Moss is joining the Counter-Terrorist force", show in our chat as server lines, a
  player joining a team named in that team's colour. A token we have no words for stays the game's.
- **Picks** go back as console commands: `jointeam`/`joinclass` for the game's VGUI menus, `menuselect` for text
  menus, the game's buy commands (`ak47`, `vesthelm`…) for the buy screen.
- **Pictures** of guns and skins are the game's own `gfx/vgui/*.tga`, listed in the manifest
  (`screenImages` in `packages/protocol`) and decoded in the page (`match/tga.ts`).
- **Portraits** of players and classes are drawn from the game's own models (`lib/game/model`): a reader for studio
  models (`.mdl` version 10, every offset bounds-checked since servers send them), a pose from one frame of a
  sequence, and a small CPU rasterizer with a depth buffer. A held weapon (`p_m249.mdl`) follows its holder's bones
  by name, as in the engine. It needs no second WebGL context beside the engine's, and is tested in Node on models
  built in the test. A portrait takes a few milliseconds and is drawn once per look. The model a player wears comes
  from `g_PlayerInfoList` too.
- **Zombie Plague** (`match/zombie.ts`, `match/zombieShop.ts`): the HUD from `design/zombie-hud.html`; the nemesis
  red and survivor gold with their own icons and a portrait in their banner (`design/zombie-menus.html`, R1); and
  ZP's English menus as a shop board (option B). The board's cards show the buy screen's pictures, prices in ammo
  packs, and each zombie class's model in a pose of its own, since all six share one model. Other plugin menus,
  and ZP in other languages, stay the glass list. While dead, the player watched gets the same role card as our own
  (role, real health, armour, the bar), from the bridge's slots 57 to 61, in place of ZP's "Spectating" text, which
  `zp508.patch` leaves out for the web client.

### Tower Defence's HUD

`components/game/td` and `lib/game/td`, from `design/tower-defence.html` (W2, A1, X2, B3, T2, H1 and M1) and
`design/tower-defence-turrets.html`. Health, ammunition, chat, the radar and the buy screen stay Counter-Strike's.

- **Where it reads from:** the server's plugin tells the page the match, the turrets, the creatures, the plan, the puddles
  and the crate in lines of the game's status text that no game uses (`TD_LINES`, read by `feed.ts`). The rules are
  `packages/protocol/src/towerDefence`, which the plugin plays by too, so the page can say before the server does whether a
  turret fits and what it costs (`build.ts`). The server decides.
- **The road ahead** (`TdHud.tsx`) takes the score's place: the crystal's lives, this wave and the four after it, each with
  its creature's face, and the time left to build. A banner names a wave as it comes.
- **Building** (`TdBuilder.tsx`, `keys.ts`): N takes the tablet in hand, 1 to 6 or the wheel pick a turret, a click builds
  it, E upgrades and X sells the one looked at, R is ready, and Tab brings up the map from above. The square and its reach
  are drawn over the game (`TdGround.tsx`).
- **The tablet** is a model the server makes from the host's own copy of the game. The page asks the engine for the corners
  of its glass each frame and lays the live map on them (`tablet.ts`, `TdTablet.tsx`).
- **The supply crate** (`TdCrate.tsx`, `crate.ts`) has a notice as it comes down, a mark with how far it is, at the side of
  the screen while it is out of sight, and a place on the radar.
- **Stuck:** F gets a player out, offered only when the server says they are stuck. Never Esc, which leaves full screen.
- **Music** (`music.ts`): a song while creatures walk and another for a boss, played by the page so it can fade them. Its
  volume is in the Esc menu.

### Half-Life's HUD

`components/game/halflife` and `lib/game/halflife`, from `design/half-life-hud.html` (C, the suit). It shares what the two
games have in common with Counter-Strike's screens: the store, the chat box and its emoticons, the kill feed, the admin
bar, vote kick and the map change card. Its state is its own (`state.ts`), as is what it says about the standing (`standing.ts`).

- **Where it reads from:** the server's messages (`messages.ts`), and nine numbers our build of the client gives each time
  the page looks (`client.ts`, `tools/goldsrc-client/native/halflife/nostalgia.cpp`): the weapon the wheel is on, the weapons
  carried, what the server hides, the time left. A client without our functions keeps Half-Life's own HUD.
- **The clock and the frags to win** need the server to put `mp_timelimit` and `mp_fraglimit` in its info. Xash3D doesn't do
  that itself, so Nostalgia Server does (`ruleCvars`); on other servers the HUD shows neither.
- **The crosshair** (`crosshair.ts`, `SuitAim.tsx`; `design/half-life-crosshair.html`, option C) is drawn by the page. The
  game's own are pictures 24 pixels wide, mostly loose dots, with no settings, and the crowbar and what is thrown have none.
  Ours has each weapon's shape in solid lines, or one shape for all, with a colour, a size, a dark edge and see-through. It
  follows the weapon in hand (CurWeapon) and its zoom (SetFOV), and shows while the player is alive. The HUD turns the
  game's off (`crosshair 0`) as it starts; every join turns it back on first, for a client without our functions. The Esc
  menu's **Crosshair** changes it in the running game.
- **Instagib's ring** round the crosshair (`cannon.ts`, `SuitCannon.tsx`) closes as the tau cannon gets ready. The mode's
  plugin sends how long that takes (StatusValue slot 139), and the client says what is left (`native/cannon.cpp`). A shot
  shows at once, from the player's own prediction; the server's answer corrects it.
- **Last Man Standing's rounds** (`round.ts`, `SuitRound.tsx`): a row of lamps under the clock, one a player, the round's own
  time in the clock, and the countdown, the leak and the winner in words. The mode's plugin sends the phase, the time and
  who is in the round and alive, as bits (StatusValue slots 140 to 147). Its wins come as the game's frags.
- **Capture the Flag** (`flags.ts`, `SuitFlags.tsx`): both flags on a line between the bases, what just happened to them in
  words, and for a carrier the edges and the line that names the key. The mode's plugin sends both scores and, for each flag, its
  state, its carrier, the seconds it still lies there and how far it is from the blue home to the red one (StatusValue slots
  148 to 157). What happened is read from how those change. A team's score is its captures; players' frags are points.
  Half-Life has no player model called blue or red, the names the game looks for, so its `helmet` suit goes in their place
  (`suits.ts`), where the team's colour shows. Any other client draws the plain suit, which takes no colour.
- **Weapon pictures** are the game's own sprites in the suit's amber (`amber.ts`).
- **Without a server:** `/dev/suit?moment=…` in development shows each moment of a match over a still picture.

### Day of Defeat's HUD

`components/game/dod` and `lib/game/dod`, from `design/day-of-defeat.html` (C, Clean). It shares with Counter-Strike's screens
what Half-Life's does. The allies are the shared screens' T and the axis their CT, in colours of this game's own. Its state is
its own (`state.ts`): the flags, who takes them, the round, the classes.

- **Where it reads from:** the server's messages (`messages.ts`), and what our build of the client gives each time the page
  looks (`client.ts`, `tools/goldsrc-client/native/dayofdefeat`): 22 numbers no message carries, what our side's map shows,
  the map's entities and the lines of the chat. A client without our functions keeps the game's own HUD.
- **The client can't have `cl_lw` or `r_drawentities` off:** it quits. It also turns the engine's crosshair off, so the page
  draws one as wide as the weapon scatters.
- **The flags' names** are only in the map's entities. They are matched to the server's points by where they stand
  (`flags.ts`): the server numbers points from 0, and in an order of its own where a map repeats a number.
- **Who takes a flag** shows as a ring round it at the top for everyone. The bar under the crosshair is for those at the
  flag, and for one we are losing.
- **The radar** (`radar.ts`, `FrontRadar.tsx`) turns with you, round or square in Counter-Strike's three sizes: one setting
  for both games. A flag too far to be on it keeps its sign on the rim, in its owner's colour, with a tip towards it; signs
  in the same direction make room for each other. L sets how far it reaches: 1,500 units, 3,000 or 750. It is drawn as
  Counter-Strike's is: React has the marks and a frame loop moves them, from the client's own numbers.
- **The maps from above** (`FrontMap.tsx`, `@nostalgia/protocol/fieldMaps`) are our own field maps, drawn from the map files
  (`tools/map-pictures`): under the radar, on M with every flag's name, and beside the sides to choose from. A map without
  one has the game's picture (`overview.ts`), without the ground around it.
- **The killer's distance and health** come from our plugin (`nostalgia_killer.sma`, slots 160 and 161 of `NosStatus`), which
  tells only the player who died. Elsewhere the line has the killer's name and weapon.
- **Weapons in death messages** have numbers of their own from 32 up (`weapons.ts`).
- **The menus** of sides and classes open when the server asks (`VGUIMenu`), which also says which classes are full. X, V and
  B open the three menus of calls.
- **The modes** differ by what their plugins say (`NosStatus` slots 162 and 163). A kill limit puts "first to N" where the
  flags stand. Realism leaves out the crosshair and the radar (`design/day-of-defeat-realism.html`, B), and who one
  watches, since the server keeps the fallen in the dark.
- **Without a server:** `/dev/front?moment=…` in development shows each moment of a match, at dusk or on snow.

### Quake III Arena's HUD

`components/quake3/hud` and `lib/quake3/hud`, from `design/quake3-hud.html` (B, Arena; kills as icons; the frag message
under the crosshair). Free for All has it, and Tournament, Team Deathmatch and Capture the Flag have versions of their own.
It shares the store, the chat box, its emoticons and the HUD's size with the other games' screens (`lib/shared`), and nothing of their
match state.

- **Where it reads from:** our build of ioquake3 calls the page with each snapshot, kill, config string and server command
  (`code/client/cl_web.c` in the fork, described in its `NOSTALGIA.md`). `snap.ts` and `servertext.ts` read them, `match.ts`
  keeps the match's state, and `link.ts` joins them to the running game. An engine without those calls keeps Quake's own HUD.
- **Quake's HUD goes away** with `cg_draw2D 0` and `con_notifytime -1`. The player can have it back in the settings.
- **The leader's name:** the server sends the two best scores without names, so the page asks for the scores
  (`cmd score`) when it can't tell whose the best is, and while the scoreboard is open. The server ignores a command
  sent within a second of the last, so the chat waits its turn.
- **Faces** come from the game's own files on the player's device (`portraits.ts`). Without one, the name stands alone.
- **Tournament** (`design/quake3-duel-hud.html`, B2 On the edge; `duel.ts`, `DuelHud.tsx`, `DuelBoard.tsx`): the match as a
  line along the top edge of the picture, a mark for every frag where it happened, and the scores and the clock under it.
  It starts at the player's join, as the server doesn't tell what came before. There is no kill feed.
  - **Item timers** count down armour (25 s) and mega health (35 s) that the player took, never what the opponent took. A map
    that sets its own time for an item isn't known to the page.
  - **The line of those who wait** is the order of the `scores` list, so the page asks for it when someone joins, leaves or
    changes sides. Wins and losses are in each player's config string.
- **Team Deathmatch** (`design/quake3-team-hud.html`, B Faces by the score; `team.ts`, `TeamHud.tsx`, `TeamBoard.tsx`): both
  teams' faces beside the score, the player's own team on the left with everyone's health and weapon.
  - **How the team is doing** comes once a second (`tinfo`), only while `cg_drawTeamOverlay` is 1, so our HUD turns it on.
    It never tells how long a teammate's power-up lasts. The names of the map's places are config strings; on a map
    that has none, one in trouble has only their name.
  - **A fragged player's face is grey for two seconds**, as the server doesn't say when they are back.
  - **Sides:** a server that puts nobody on a team leaves them watching, so the page asks for the smaller team
    (`cmd team auto`) at the join, again until they play, as the server passes over what comes right after the game's own
    commands. This and "Change side" in the Esc menu (`Sides.tsx`) are for Capture the Flag too.
- **Capture the Flag** (`design/quake3-ctf-hud.html`, B In words; `flags.ts`, `FlagHud.tsx`): Team Deathmatch's HUD with a line
  under the score for each flag that is away, and the flag over the weapon of a player who has it.
  - **Where the flags are** is config string 23. **Who has one** is only in the line the server prints when it is taken, and in
    the `scores` list, which the page asks for when a flag was taken before the player joined.
  - **A dropped flag counts down 30 seconds** from when the page heard of it. One dropped before the join has no count.
- **Admins** (`lib/quake3/hud/admin.ts`, `components/quake3/AdminMenu.tsx`): Counter-Strike's command bar and keys. ~ opens it
  for admins and does nothing for anyone else; F2 opens it too, or the box for an invite code. While Quake's own vote is on,
  F2 votes no, as in the game. The key never reaches the engine and neither does Shift+Esc, so Quake's console stays closed.
  - **Nostalgia Server decides**, not the game (`apps/server/src/games/idtech3/desk.ts`): the roles, invite codes and bans are
    in its `admins.ini`. Our build of the game's code only passes things on (`code/game/g_relay.c` in the fork): who
    joins and what they ask goes to the server's console on lines that begin with a secret made at each start, and the answers come
    back as `oa "[oa] …"`, the same lines the plugin sends in Counter-Strike.
  - **A map vote** is Quake's own yes or no, on one map.
  - **A player who is dropped while loading** never hears why, so the server waits until a second after they are in.
- **Without a server:** `/dev/arena?moment=…` in development shows each moment of a match, `?mode=duel` those of a duel,
  `?mode=team` those of a team match and `?mode=flags` those of a Capture the Flag.

### Wolfenstein: Enemy Territory's start and keys

`lib/et`. What it has in common with Quake III Arena's page is in `lib/shared` and `components/shared`: the packs and their
place on the device, the packets and commands an id Tech 3 engine asks for each frame, the kept setup, the settings' rows
and the card shown while joining.

- **The engine** (`engine.ts`) is our build of ET: Legacy. It has no `callMain`: the packs go into its file system in
  `preRun`, and it starts by itself with the program's arguments. Those end at a plus sign and take 96 commands and 1,023
  letters, so what a player typed goes in as console commands after the start (`commands.ts`). It keeps nothing between two
  visits, so every setting and key goes in each time.
- **The download gives the browser its turns** (`lib/shared/turns.ts`, also for Quake III Arena's packs). From a host nearby
  the pieces come faster than the page checks them. Without a turn between them the page stood still, and React, told of
  each piece, took it for an endless loop: the game ended with its error 185 before it began.
- **A download that breaks off goes on** from the byte it reached (`lib/shared/packDownload.ts`, also for Quake III Arena's
  packs): the page asks for the rest with `at`, waiting longer each time, and gives up after a minute in which nothing came.
  After 20 seconds without a byte it asks again too. Over a direct connection, as the site's page plays, it can't: the game
  plays over the same one.
- **The keyboard and the mouse** are the page's (`input.ts`, `keys.ts`). The page tells the game's own number for a key by
  its place on the keyboard. The page's menus, chat and admin bar listen as an event comes down, the game as it goes up,
  so they take their keys first. A key that would open a screen of the game's own is never given to it.
- **The page's own keys go by their place too** (`PAGE_KEYS`). By what is printed on them, the key that walks forward on a
  French keyboard would open the fireteam's list. Only the letters in front of an open list's rows go by what is printed.
  Where the page names a key it asks the browser what is on it (`keyNames.ts`); only Chrome and Edge tell, and elsewhere it
  has its English name.
- **All keys are listed** in a window behind "Keys", before the game and in the Esc menu (`keyList.ts`). The list is made
  from what is bound, and a test fails for a key that it leaves out.
- **A wounded player's jump key** means giving up, in the game at once. The page holds the key back while they lie there
  and tells the screen instead (`givingUp`), which asks and then calls `giveUp()`.
- **A tab that closes** gets no more frames, so the page runs one itself on `pagehide`, in which the engine says goodbye. It
  does the same as the player leaves by the menu: on a slow computer the next frame may come after the page has gone. In a
  hidden tab it runs one a second, in silence: a server lets go of a player it hears nothing from for a minute.
- **For the goodbye to arrive**, a page never closes its connection inside `pagehide` itself. The host drops what came just
  before a close, and Chrome calls the listeners of `pagehide` in the order they came, also those that capture.
  `hostConnection().close()` therefore closes in a timer, and what a page leaves open the browser closes. The browser also
  has to take each packet at once (`outgoingHighWaterMark`), as a page that goes hears nothing of the ones before.
- **Why a game ended** comes with the engine's state. Only "the server is full" and a short ban come as lines in its console
  (`connection.ts`). A server that stops says so just before the connection drops, so the engine gets `LAST_WORDS_MS` to read
  it. For a player the host bans, the game has the same word as for one they kick, so the page's text covers both.

### Enemy Territory's HUD

`components/et/hud` over the match state in `lib/et/hud` (`design/enemy-territory.html`, B Corners in brass): the round map at
the top left, the match's clock at the top middle, the player with their fireteam at the lower left and the weapon at the lower
right. It shows all that the game's own HUD shows, and nothing that one doesn't.

- **What moves with every picture** (the round map, the marks in the world, health, stamina and charge) is drawn by `useLive.ts`
  straight on a canvas or an element. Everything else is a `Source` that stays the same object until something in it changes,
  so React draws only that part again.
- **Its size** is the design's at 1440×900, scaled as a whole (`size.ts`): smaller down to about three quarters, larger on a
  large screen. A low window shows fewer lines of news and chat.
- **Marks in the world** stay out of the HUD's corners (`clearOf.ts`), and go while the player lies wounded or works on
  something.
- **The map's picture** is read from the game's own files on the player's device and toned to brass in the browser
  (`mapPicture.ts`). A map without one keeps its marks on a plain ground.
- **A map's own texts** (its name, the objectives) come from the engine as UTF-8, and the game's files are older than that:
  "Würzburg" loses its ü. `mapTexts.ts` finds such words again in the map's files in the player's packs.
- **What to do at a place** ("Blow up", "Escort", `known.ts`) comes from the game's marks nearby, from what the side has
  spotted, and else from whose the place is and which side holds the map. A vehicle without an owner is the attackers': the
  game's mark names an owner all the same, and on Rail Gun it is the wrong one. The words were read for sense on all six maps.
- **Names** in the fireteam and in the lines of who died (`killLine.ts`) get smaller letters first, then two lines, and dots
  only when neither is enough (`fit.ts`).
- **The line under the crosshair** (`prompt.ts`) calls something work only while its value rises with the right tool in the
  hand: then a ring takes the crosshair's place. The server also sends a value when nobody works, which is a small bar.
- **Its keys** (`useHudKeys.ts`) are the original's: T, Y and U to say something to all, the side or the fireteam, with Tab to
  change that while typing, F1 and F2 for a question, comma and full stop for the round map.
- **Classes, faces, signs and weapons** (`Faces.tsx`, `Signs.tsx`, `Weapons.tsx`) are our own drawings.
- **Without a server:** `/dev/et` in development lists every moment of a match and every menu.

### Enemy Territory's menus

`components/et/menus`, with their arithmetic in `lib/et/menus`. Each menu is a component that takes what it shows and what to
call; a container beside it (`JoinMenu`, `WaitMenu`, `ChartMenu`, `ScoresMenu`, `VoiceMenu`, `TeamMenu`, `EndMenu`) reads the
HUD and sends the orders.

- **Joining** asks one question at a time: the side, the class, the weapon, the starting place. A digit picks and leads on,
  Backspace goes back, and the bar at the bottom shows what is chosen and takes one to any of the four. A choice that is
  locked says why. It shuts when the server has done it, and shows the server's own words when it refuses
  (`useWish.ts`).
- **While waiting** for the reinforcements the same choices stand in a small list at the side, each sent as it is picked.
- **The large map** (G held) moves its signs by shares of the board, so nobody's walk makes the page lay anything out. Names
  keep clear of signs and of each other, in smaller letters where they must, and a teammate's goes where there is no room
  (`labels.ts`). The objectives' texts are all open where they fit, else a digit opens one.
- **The scores** (Tab held) fit two sides of 16. **The end of the match** shows everything on a large window, and three parts in
  turn on a small one.
- **The voice menu and the fireteam's** (V, Z) take only their own keys: one walks on with a key that was held before.
- **A vote** is called from the Esc menu, in a list like the voice menu's (`lib/et/hud/votes.ts`). It offers what the server
  allows now by its rule `voteFlags`, and never to send somebody away. The maps are those in the player's own packs.
- **Admins** (`lib/et/hud/admin.ts`, `components/et/AdminMenu.tsx`): Counter-Strike's command bar in brass, with what every
  id Tech 3 page does around it (`components/shared/useAdminMenu.ts`). ~ opens it for admins, and F2 for anyone, unless the
  game asks something F2 says no to. It lies over the game's own menus, which hear no key while it is open. The server's
  answers come as the command `oa`, which only a browser that sent its `_oa` secret gets, and the game's code only passes
  things on (`admins/relay.c` in the fork).
- **The keys** come to the menu that was opened last (`useMenuKeys.ts`), before the HUD and the game. A menu that covers the
  game keeps the focus inside (`useFocusInside.ts`).
- **Sizes** are the design's at 1440×900, scaled as a whole; `size.ts` picks one of three layouts by the window.

### Enemy Territory's letters

`components/et/letters.scss`. The design's fonts are Gill Sans for words and Optima for figures, which are on every Mac and
hardly anywhere else. Cabin (`packages/theme/fonts`, SIL Open Font License) takes the place of both: 500, 600 and 700, in
Latin and Latin Extended, 9 to 18 KB each. A browser asks for such a file only when it needs a letter from it, so a Mac asks
for none.

- **Widths differ**, so whatever fits text to its place measures with the letters that show. The HUD's measuring
  (`hud/measure.ts`) fetches the font first where it is missing, and measures again when it is there (`letters.ts`).
- **Figures that change** have a place each (`Digits.tsx`), or a clock would shake: Cabin's 1 is half as wide as its 0, and it
  has no figures of one width, as Optima has. A screen reader hears the whole number.
- **The digits in the menus' words** are Optima's, or Cabin's, too: Gill Sans draws its 1 as a bare stroke. The family
  "ET digits" covers them alone.

### Enemy Territory's page

`components/et/EtScreen.tsx`, over the same `useGameScreen.ts` as Quake III Arena's page: the setup, the wait, the game with
its HUD and menus (`EtMatch.tsx`) and the Esc menu. What stands around the game is one page for both, in `components/shared`:
the scene with its card (`GameScene.tsx`, `SetupForm.tsx`, `JoinCard.tsx`), the Esc menu (`EscMenu.tsx`) and their styles
(`Page.module.scss`). A game gives them its own rows. `apps/play/src/et/main.tsx` puts it on a server's own page.

- **A device without a mouse** hears so first (`hasMouse` in `lib/et/tab.ts`), before the page asks the server for anything: the
  game's packs are 247 MB, and a phone has no keys to play it with. Then comes what the browser lacks, then the server.
- **A full server** says so on the card before anything loads: the page looks once more as Play is pressed, and every five
  seconds while it is full. One may start all the same, and gets in if a place is free by then.
- **What is open over the game** is one state (`lib/et/layers.ts`): the questions of joining, one of the lists, the large map
  or the scores. It says which key opens what, and who has the keys and the mouse. The questions of joining and the end of a
  match take both (`busy` of `useGameScreen.ts`); beside the others one plays on. The Esc menu stands over all of it, and the
  menus under a `<dialog>` hear no key (`useMenuKeys.ts`).
- **Joining opens by itself** for a player without a side, with what they joined as the last time picked already. It waits
  only for the scores, when they were opened from the Esc menu. One who chooses to watch isn't asked again, also not on the
  next map.
- **Giving up** as a wounded player is the jump key, as the HUD's line says: a press, or 1.2 seconds of it where lives are
  counted.
- **The page's cards and the Esc menu** stand in one element with the class `et-window`, for a site that dresses them in its
  own colours. The HUD and the game's menus are outside it.

### OpenArena's page

`components/openarena` and `lib/openarena`, from `design/openarena-play.html` (B, Select screen) and `design/openarena-hud.html`
(A, Dials). The game runs on Quake III Arena's engine build, so its session (`openGameSession`), its commands and its reading
of a match are Quake's, with what differs passed in (`lib/openarena/game.ts`, `hud/match.ts`).

- **What every such page does around the game** is in `components/shared/useGameScreen.ts`: starting the session, who has the
  keyboard and the mouse, the Esc menu, full screen and the password. A screen adds how it looks. Quake's uses it too.
- **One markup, two looks.** The page is glass. When its root has `data-costume="openarena"` it wears the select screen, whose
  rules are all inside the `worn` mixin (`_costume.scss`); that is for players from OpenArena's own site.
- **A character** (`characters.ts`) is the engine's `model`, set for both kinds of modes, and may change during a match. The
  pictures are beside the page (`apps/play/src/openarena/art`, with whose they are).
- **Packs by map** (`lib/shared/mapPacks.ts`). The server lists every pack; the page gets the shared ones and the current
  map's, about 82 MB. While a map plays it brings the pack of the rotation's next map (`server.json`, `next`) and of a map
  that is voted on. For any other change the engine leaves with "Couldn't load maps/…": the page fetches that pack, restarts
  the renderer, as only then does the engine look for packs again on the same map, and joins again.

## Frame rate

What a frame costs, checked against the engine's source (FWGS `f1fde32`, `ref/gl`) and the browser:

- **The frame rate follows the player's setting** (`setup/picture.ts`). With Screen,
  every join sets `gl_vsync 1`, so SDL runs Emscripten's main loop on `requestAnimationFrame` and the engine ignores
  `fps_max` (`Host_CalcFPS`): every tick draws, and a rate under the screen's means frames take longer than a refresh.
  Unlimited, the default, sets `gl_vsync 0` and `fps_max 0` for up to 200 frames a second online. Chained browser
  timers add about 4 ms between ticks, so `engine/loop.ts` uses Emscripten's immediate mode with a MessageChannel.
  A tick that drew posts the next one immediately. If it was too early to draw, `sleeptime 0` lets the engine
  return and the page waits 1 ms before trying again, keeping the main thread free.
- **Hidden tabs** (`engine/background.ts`). [SDL's web driver](https://github.com/libsdl-org/SDL/blob/SDL2/src/video/emscripten/SDL_emscriptenevents.c)
  sends HIDDEN when switching tabs. Xash skips rendering on MINIMIZED. Send that event and run the same loop
  at up to ten ticks per second so the client can exchange packets without drawing. On return, send RESTORED
  and restore the requested frame rate. A browser can still suspend the page entirely and the server can time out.
- **WebGL state cache** (`engine/glState.ts`). The renderer cycles through 4,096 vertex array objects. The page
  tracks each one's attributes and index buffer, skips repeated attribute setup and delays binding until a call
  needs it. It also reuses storage for small vertex uploads when at least four frames have passed since the last
  upload. Reusing it sooner can make Metal wait for the GPU. In three alternating timedemo runs on an M1 MacBook
  Air at 1080p (desktop client, 2026-12-14), Zombie Plague on zm_dust2 went from 139 to 162 frames per second
  (156 without storage reuse). With `gl_vbo 0`, de_dust2_extra was GPU-bound and went from 34.6 to 35.3.
- **No pass over the finished frame.** Colours (richer, filmic) and sharpness would need one: the engine has no
  setting for either. Drawing each frame through a small shader of ours (copy the canvas into a texture, draw it back
  with colours and sharpening) took the fight below at native resolution on a Retina screen with Best from 98–104 to
  77 frames a second, two runs each, and frames slower than a 60 Hz refresh from 14–71 to 297–324. So the setup
  doesn't offer them (design/picture-settings.html). Brightness is the engine's own and costs nothing per frame.
- **The game's HUD that's left costs nothing measurable.** With our HUD hooked in as in a game (the game's health,
  armour, radar, money, clock, kill feed, chat and status line off), the fight below at native resolution on a Retina
  screen with Best ran at 118 and 119 frames a second; with the whole engine HUD off as well (`hud_draw 0`), at 116 and
  114. The engine's full HUD took the same fight to 104: the parts ours replaces were most of its cost. Replacing the
  ammunition counter or the crosshair would be for looks, not speed.
- **No GPU error checks** (`gl_check_errors 0`, at every join): the renderer calls `glGetError` around each pass of
  every scene, ten times a frame, and in Chrome each call waits for the GPU process to finish all it was given. A
  fight gives it more, so the waits grew with the fight.
- **An opaque canvas** (`engine/display.ts`): the renderer asks for an alpha channel it never reads, which made the
  canvas one the browser blends with the page in every frame. The context also asks for the faster GPU.
- **No blur over the game while it's played:** a `backdrop-filter` over the canvas is worked out again with every
  frame the game draws. The HUD (kill feed, notices, banners, awards, radar, FPS counter) and the corner's chips
  use a darker glass instead; the menus keep their blur.
- **New storage for model indices** (`engine/display.ts`): the renderer draws studio models (players, weapons) from
  index arrays in its own memory, and Emscripten copies each into one reused buffer before the draw (`bufferSubData`).
  The GPU was usually still drawing the model before from that buffer, so Chrome's Metal backend waited for the GPU to
  finish all it was given (`waitUntilCompleted`, seen with macOS `sample` on the GPU process): a third of the GPU
  process's time in a fight, with more waits the more players are on screen. Each copy now gets new storage
  (`bufferData`). On the fight below at native resolution on a Retina screen with Best, measured back to back: 78 to 97
  frames a second, frames slower than a 60 Hz refresh from 476 to 25, its slowest 1% from 25 to 16 ms.
- **What a fight costs** (measured 2026-12-14, a demo of 20 bots fighting on de_dust2, an M1 MacBook Air, Chrome):
  the native client played it at 563 frames a second, ours at about 134, so the server, its plugins and the bots
  aren't what slows a frame. A frame is about 10,700 WebGL calls: the renderer emulates OpenGL's `glBegin`/`glEnd`
  (FWGS `gl2_shim`), and WebGL has no `glMapBufferRange`, so each small primitive re-uploads its vertices and re-binds
  its attributes, about 16 calls each. Chrome's trace shows the page waiting most of a frame for its GPU process,
  which runs the calls, but their number isn't what holds it up: merging the primitives into a seventh of the draws
  (a test, not shipped) left the GPU process as busy and made the page slower. At native resolution on a Retina
  screen, multisampling took a fight from 116 to 80 frames a second (its slowest 1% from 20 to 29 ms), so Best, the quality preset, turns it on anyway, while Recommended's 1080p draws about 2.2× fewer pixels; the effects switches cost 3% or less. `gl_vbo 1` cut the calls to about a seventh but was slower: see the
  next point.
- **Vertex buffers on selected maps** (`mapSettings.ts`, measured 2026-12-14 on
  an M1 MacBook Air, Chrome, at 1280 × 800). de_dust2_extra is built inside one big sky box, so its visibility data
  leaves about 7,500 of its 11,081 world surfaces in view from the average place (de_dust2 590 of 5,130; the pack's
  other maps 400–1,200, csgo_mirage the most at 2,100). The renderer draws each surface twice, its texture and then
  its lightmap, each as a `glBegin`/`glEnd` primitive: about 58,000 WebGL calls a frame there, and 44 frames a second
  on the intro cameras where de_dust2 ran at 156. `gl_vbo 1` builds the world into vertex buffers as the map loads and
  draws it with a call per texture and lightmap page in view: 11,000 calls, and 156 frames a second (145 from 40 at
  native resolution on a Retina screen). On de_dust2 it costs: 156 to 125 on the cameras, and the fight from 80 and 79
  to 67 and 71, two runs each. And with it the renderer leaves out bullet holes on walls: it draws them from arrays in
  its own memory (`DECAL_VERTS_CUT`), which `gl2_shim` skips. So only the maps in `VBO_MAPS` turn it on. The join sets
  it before connecting, and `engine/mapLoads.ts` sees the engine open each map's BSP as it loads it, so a map change
  sets it for the next map (the engine also opens every map it holds to list them, which the session ignores in the
  match). Changed in the console, it takes effect at the next frame with the same brightness (`gl_overbright` is 0
  here). Compare both settings from the player's view as well as the intro cameras.
- **More map tests** (2026-12-17–18, Chrome on Apple M1, Recommended, Unlimited). Two samples per setting,
  alternating off, on, on, off with time for the buffers to build. With the original timer and 1280 × 800
  intro cameras, csgo_mirage went from 107–109 to 151–154 FPS and de_aztec_go from 54–69 to 137–150.
  On de_overpass the intro results overlapped. Turning at CT spawn at 1920 × 1080 went from 80–99 to 146 FPS,
  and the 99th percentile frame time fell from 24–25 to 11 ms. With vertex buffers and the new timer scheduling,
  that turn reached 167–168 FPS and 7.5–7.6 ms. These are short local samples without bots.
- **Spawn turns with the WebGL cache and new timer together** (1080p, same off/on sequence, four seconds per
  turn). On de_overpass, vertex buffers raised the frame rate from 75–79 to 169 FPS and cut the 99th percentile
  frame time from 29.6–30.2 to 7.5 ms. On csgo_mirage the change was 99–103 to 142–145 FPS. On de_aztec_go
  the ranges overlapped (160–168 and 165–166 FPS), so the benefit there depends on the view. The last two
  maps shared the machine with a type check.
- **de_aztec's ledges** (2026-12-30, Chrome on Apple M1, 1280 × 800 on a Retina screen, Recommended, off, on, on, off).
  Its average view is as light as de_dust2's, so it was missed at first, but from the ledges over the river the
  visibility data shows the whole canyon, most of it behind walls. Standing at `232 -1560 -168` looking north-west (yaw
  135), a frame took 17,100 WebGL calls and 2,689 draws. `gl_vbo 1` took it to 6,500 and 895, from 89–94 to 167–173 FPS,
  and its slowest 1% from 18–21 to 7.5 ms. The intro cameras ran at 92–147 without and 171–176 with it, though they
  changed view between samples. No fight was measured. What is left is mostly what vertex buffers don't hold: the
  river, which the renderer draws in 64-unit squares with a `glBegin`/`glEnd` each (about 490 of them), and 72 grass
  sprites and 25 plants and skeletons. It is also the only stock map with rain (`cl_weather`, on in Best). So look for
  a map's worst views, not its average.
- **Six more maps** (2026-12-30, same setup). Each was measured at the worst view its visibility data shows among the
  places a player can walk, jump, climb or swim to, and at a typical one; the ranges are the two samples per setting.

  | Map | Worst view, off → on (FPS) | Typical view, off → on (FPS) | Vertex buffers |
  |---|---|---|---|
  | de_alexandra | 60 → 173–174 | 95–102 → 166–169 | on |
  | de_westwood | 78–83 → 174–175 | 166–169 → 166–170 | on |
  | ffa_mongs | 83 → 167–174 | 88–91 → 168–169 | on |
  | gg_adrenalin | 88–113 → 173–174 | 92–107 → 167–169 | on |
  | cs_italy | 123–131 → 172–175 | 167–169 → 166–169 | off |
  | de_inferno | 152–159 → 171–175 | 166–169 → 167–171 | off |

  cs_italy and de_inferno keep their bullet holes, as they stay above 120 without it. gg_adrenalin's two columns are the same view,
  since GunGame picks its own spawns. No fight was measured. Check that a spot can be reached:
  rooftops outside a player's reach made de_inferno look twice as heavy as it is.
- **Day of Defeat's maps** (2026-12-31, Chrome on Apple M1, 1280 × 800 on a Retina screen, Recommended, Unlimited, two
  samples per setting). The same worst and typical views, without bots; the setting is the player's here (Turbo FPS), not
  the map's.

  | Map | Worst view, off → on (FPS) | Typical view, off → on (FPS) |
  |---|---|---|
  | dod_anzio | 48–61 → 166–167 | 73–80 → 116 |
  | dod_caen | 44–60 → 164–165 | 71–92 → 166–168 |
  | dod_charlie | 51–57 → 161–167 | 67–91 → 167–169 |
  | dod_chemille | 45–58 → 166–167 | 57–88 → 168 |
  | dod_donner | 47–67 → 163–165 | 107–116 → 168 |
  | dod_escape | 48 → 149–161 | 63–80 → 167–169 |
  | dod_jagd | 50–68 → 163–165 | 115–140 → 168 |
  | dod_sturm | 63–77 → 158–161 | 128–135 → 166–168 |
  | dod_avalanche | 127–140 → 166–167 | 131–142 → 168–169 |

  These maps have a fine texture over their walls and ground (`r_detailtextures`), which the renderer leaves out with
  `gl_vbo 1`, beside the bullet holes; fog, water, trees and what is further away look the same. `gl_vbo_detail` is no way
  round it: 1 draws the walls far too dark and halves the gain, and 2 crashes the page. So the player chooses.
  The other 13 weren't timed. Ten of them were counted in software: their worst views take 2,258 to 3,190 draws a frame,
  like the slow maps above (dod_sturm's 2,382) and not like dod_avalanche (1,700). The three with snow (dod_kalt,
  dod_northbound, dod_zalec) were neither timed nor counted.
- **Developer mode stays on** (`-dev 1`): the loading screen waits for lines only that mode prints
  (`client connected at`, `SKY:`), at every map change too. `scr_drawversion 0` hides the build printed in the
  bottom corner on focus and restore.

## Learned the hard way (2026-12-12)

- **Never hide the engine's canvas** (`visibility: hidden`, `opacity: 0`, `display: none`). While the engine
  drew into a hidden WebGL canvas behind the loading view, Chrome's GPU process grew to 5–7 GB in under a minute
  and froze an 8 GB M1 Mac into kernel panics, three times. Visible under the opaque loading view, the same
  minute stays at about 200 MB. `GameScreen.styles.test.ts` fails if a rule hides the canvas.
- **The network layer goes in before `init()`.** The wrapper hands `net` to the engine only while it starts;
  set afterwards, no packet ever leaves (the bridge saw 0 packets up).
- **Engine module URLs live as long as the page.** The engine still loads libraries after `init()` resolves;
  revoking the blob URLs then failed with "table index is out of bounds".
- **Keep `cl_allowdownload 1`.** If the server precaches a file the client lacks and may not download, the
  engine repeats "Verifying and downloading resources…" in one synchronous loop, about 835 times in 38 s, leaking
  memory until it aborts (OOM). Throwing from its print hook or re-entering it doesn't stop the loop, so it must
  never start: the downloader fills gaps (slowly, about 2 s per file, and uncached), and the manifest should list
  every precached file. `engine/resourceCheck.ts` names the missing files if it happens anyway.
- **Test the engine in headless Chrome with software WebGL** (`--use-angle=swiftshader
  --enable-unsafe-swiftshader`): GPU memory becomes ordinary memory that `ps` sees and macOS can swap.

## Prefetch

- **Servers page, when idle:** the engine (1.7 MB) from the web. Skipped when
  `navigator.connection.saveData` is on or the connection is 2G.
- **Play pressed:** downloads start at once. The guest notice and Log in sit on the loading strip,
  so logging in costs no waiting.
- **In game:** Nostalgia Server adds `nextMap` to its `state` message. The client fetches
  that map pack over the open connection before the change.
- Game files are not prefetched while browsing the list: that would mean connecting to hosts the
  player may never join.

## Spike results (2026-12-12)

The dev-only page `/dev/engine` boots the engine in our Next.js app. With `?connect=1` it joins a real
dedicated server through the development bridge (`tools/dev-bridge`). The browser client loaded
de_dust2, rendered it, and reached the team menu, 2.7 s after connecting.

- **Versions.** `xash3d-fwgs` 1.2.1 pairs with `cs16-client` 0.1.2 (both published 2025-10-22).
  Engine 1.2.2 asks for the game module as `.wasm` rather than `.so` and has no matching client release.
- **Engine messages are `alert()` dialogs.** A blocked dialog looked like a hang. Our page must
  replace `window.alert` before boot and route the text to our own error UI.
- **Every WAD in the game folders is mounted at start and again on connect** (`FS_Rescan`). Per-map
  WADs written into the file system before connecting are picked up, so trimmed per-map WADs work.
  A map asks for WADs by name (de_dust2: `halflife.wad; cs_dust.wad`), so a trimmed copy keeps the name.
- **Measured for one online join of de_dust2** (first 25 s, no gameplay yet): 618 files, 124.7 MB
  opened: WADs 47.6, models 35.9, `cstrike/extras.pk3` 25.4, sprites 6.6, sound 4.1, map 2.0.
  Trimmed WADs and a trimmed client pack bring this towards the 50–55 MB target. Sounds will grow
  during play, so the include list needs a longer recorded session.
- **The engine package's `valve/extras.pk3`** (1.5 MB, menu images) is part of our engine build and
  is served by the web with the engine.
- **A local map (listen server) crashes** inside the CS game module during game-rules setup
  ("null function"). Players always join real servers, so this only matters for an offline practice
  mode. When connecting, the in-browser game module is unused and could be left out (1.3 MB).
- **The upstream network layer** reports "no packet waiting" with an errno the engine prints as an
  error on every frame. Fixed in `apps/web/lib/game/engine/net.ts`, which returns the engine's EAGAIN.
- **AMX Mod X works in the browser client.** Against a dev server with War3FT
  (`AMXX_PLUGINS=war3ft npm run dev:server`), the race menu opened on spawn, `say /war3menu`
  opened the options menu, picking a race worked and the War3FT XP line showed on the HUD.
- **The engine's own download of server custom content is too slow to rely on.** It fetches one
  file at a time, about 3 s each, and stalled every time on the 93 KB `ludacrisskill.wav`
  (Ultimate Sounds) with one file left. The player stays in "connecting" until it finishes. With
  `cl_allowdownload 0` the client joins straight away. Our loader puts the server's custom files in
  place before `connect` (see Client loader above). It still leaves the downloader on, for files the
  manifest misses: see "Learned the hard way" for why turning it off is worse.

## Later

- Load models and sounds per file as the server precaches them (engine filesystem patch with
  Asyncify or JSPI), to shrink the first visit further.
- Run the engine in a Worker with OffscreenCanvas to keep the page responsive while loading.
- Benchmark store-only packs against deflate packs.
- Give each Zombie Plague zombie class, the nemesis and the survivor its own original player model,
  so they look distinct in play and in the shop and banner portraits. Today every zombie and the
  nemesis wear `zombie_source`, and the survivor wears stock `sas`/`leet`.

## Browser engine options (2026-12-18)

The browser already runs the WebAssembly port from `webxash3d-fwgs`. Emscripten compiles the engine to
WebAssembly and supplies browser APIs at runtime. The [restored source mirror](https://github.com/x8BitRain/webxash3d-fwgs)
has tags for [our engine](https://github.com/x8BitRain/webxash3d-fwgs/tree/xash3d-fwgs%401.2.1)
and [our client](https://github.com/x8BitRain/webxash3d-fwgs/tree/cs16-client%400.1.2).
The [newer engine recipe](https://github.com/x8BitRain/webxash3d-fwgs/blob/d05890150456f14e09eb41db06e52b117b8ee267/packages/xash3d-fwgs/Dockerfile)
uses Emscripten 6.0.0 on ARM64. Its [CS client recipe](https://github.com/x8BitRain/webxash3d-fwgs/blob/d05890150456f14e09eb41db06e52b117b8ee267/packages/cs16-client/Dockerfile)
still uses 4.0.17. The engine still contains [the GL2 shim](https://github.com/x8BitRain/xash3d-fwgs/tree/592e3e60d/ref/gl/gl2_shim).
Changing compilers alone has no demonstrated effect on the cost of drawing the world.

Keep the pinned build while evaluating a reproducible build of the engine, renderer, menu and CS libraries
with one SDK. Check deferred startup, library filenames, the SDL microphone hook, the loop imports, HUD
symbols and WebTransport on a real join and map change. Then compare the same camera turns and recorded
fights on the same hardware, including the slowest 1% of frames and wall decals. If the renderer is still
the bottleneck, profile its WebGL uploads and draw calls before considering a new rendering backend.

## Risks

- **Host upload speed** sets the first-visit time. The central mirror stays possible as a fallback.
- **Upstream.** The `yohimik/webxash3d-fwgs` repository returns 404, and `cs16-client` was
  unpublished from npm on 2026-09-08. `xash3d-fwgs` 1.2.2 is still on npm, and `cs16-client` 0.1.2
  files are still on jsDelivr. We vendor known-good builds and should own a reproducible build from
  the Xash3D FWGS and cs16-client sources. Both are GPL, so the site must offer the matching source.
- **Game data licensing.** Hosts sending standard files moves who distributes them; it doesn't
  settle whether Valve permits it.
- **Phone memory.** Core plus the current map is about 80–100 MB in memory. Fine on desktop and
  recent phones; older iPhones need testing.
