<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/logo-dark.png">
  <img src="docs/assets/readme/logo-light.png" alt="Nostalgia" width="360">
</picture>

<h3>Your own Counter-Strike 1.6, Quake III Arena, Half-Life, Day of Defeat, Enemy Territory and OpenArena servers.</h3>

<p>Self-hosted. Free. No account. The classics are back.</p>

<p>
  <a href="https://nostalgia-games-server.download/"><img src="https://img.shields.io/badge/Website-f0b35a" alt="Nostalgia's website"></a>
  <a href="https://nostalgia-games-server.download/servers/"><img src="https://img.shields.io/badge/Servers-27272a" alt="Servers"></a>
  <a href="https://nostalgia-games-server.download/downloads/"><img src="https://img.shields.io/badge/Downloads-27272a" alt="Downloads"></a>
  <a href="https://nostalgia-games-server.download/docs/"><img src="https://img.shields.io/badge/Docs-27272a" alt="Docs"></a>
  <a href="docs/FEATURES.md"><img src="https://img.shields.io/badge/Features-27272a" alt="Features"></a>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chip-divider-dark.svg"><img src="docs/assets/readme/chip-divider-light.svg" width="13" height="20" alt=""></picture>
  <a href="https://github.com/NostalgiaHQ/Nostalgia/releases/latest"><img src="https://img.shields.io/github/v/release/NostalgiaHQ/Nostalgia?label=Release&color=f0b35a" alt="Latest release"></a>
  <a href="https://github.com/NostalgiaHQ/Nostalgia/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/NostalgiaHQ/Nostalgia/ci.yml?branch=main&label=CI" alt="CI on main"></a>
  <a href="https://github.com/NostalgiaHQ/Nostalgia/pkgs/container/nostalgia-game-server"><img src="https://img.shields.io/badge/Docker-nostalgia--game--server-27272a?logo=docker&logoColor=white" alt="Docker image: nostalgia-game-server"></a>
  <a href="https://nostalgia-games-server.download/downloads/"><img src="https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-27272a" alt="Windows, macOS and Linux"></a>
  <a href="https://github.com/sponsors/TautvydasDerzinskas"><img src="https://img.shields.io/badge/Sponsor-27272a?logo=githubsponsors&logoColor=white" alt="Sponsor"></a>
</p>

<p>
  <a href="https://nostalgia-games-server.download/servers/"><img src="https://img.shields.io/badge/%E2%96%B6%20Play%20in%20your%20browser-f0b35a" alt="Play in your browser, on the site"></a>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chip-divider-dark.svg"><img src="docs/assets/readme/chip-divider-light.svg" width="13" height="20" alt=""></picture>
  Nothing to install: pick a server on the list and press <b>Play</b>
</p>

</div>

## About

Some of the best shooters ever made are over twenty years old, and hosting them used to mean dedicated server tools,
config files and a plugin manager. Nostalgia does that part for you, for six of them:

| | Game modes | Game files |
|---|---|---|
| **Counter-Strike 1.6** | Classic, Zombie Plague, Warcraft 3, Deathmatch, GunGame, Tower Defence | From Steam, with no account |
| **Quake III Arena** | Free for All, Team Deathmatch, Tournament, Capture the Flag | id Software's free demo, or the full game if you own it |
| **Half-Life Deathmatch** | Deathmatch, Team Deathmatch, Instagib, Last Man Standing, Capture the Flag | The ones Counter-Strike already has |
| **Day of Defeat** | Objectives, Team Deathmatch, Snipers Only, Realism | From Steam, with no account |
| **Wolfenstein: Enemy Territory** | Objective | The whole game, free from Splash Damage |
| **OpenArena** | Free for All, Tournament, Team Deathmatch, Capture the Flag, Elimination | The whole game: it's free software |

**Nostalgia Game Server** runs them in one Docker container on a home server or a small VPS, or as a desktop app on
your own computer: up to 8 servers side by side, of any of the six. You pick the game, the map and the rules on a
clean control page, and press Start. Then press **Play**: the game opens in a browser tab and joins your server, with
nothing to install. Friends on your network can join from their browsers too. Once you open the game port, your
server is listed on [nostalgia-games-server.download](https://nostalgia-games-server.download/servers/), where anyone can play it in the browser or in
[Nostalgia's game client](docs/client-app.md).

Nostalgia is free, needs no account, and keeps working offline.

## Screenshots

Each slideshow goes through the pictures beside it. Click a picture to open it full size.

### Docker: the control page

<!-- readme-art:docker -->
<table>
  <tr>
    <td><img src="docs/assets/readme/slides/docker.webp" width="487" alt="The control page, a screen at a time: Server, Add a server, Console, Players, Maps, Plugins, Rules and Play"></td>
    <td align="center">
      <a href="apps/site/src/assets/shots/control/server.webp"><img src="docs/assets/readme/thumbs/docker-server.webp" width="132" alt="Server: Who's playing, the map, what's next and every other server in the dock"></a>
      <a href="apps/site/src/assets/shots/control/add-server.webp"><img src="docs/assets/readme/thumbs/docker-add-server.webp" width="132" alt="Add a server: Pick a game and a mode, and start from its defaults or a server you have"></a><br>
      <a href="apps/site/src/assets/shots/control/console.webp"><img src="docs/assets/readme/thumbs/docker-console.webp" width="132" alt="Console: The live console, and any server command"></a>
      <a href="apps/site/src/assets/shots/control/players.webp"><img src="docs/assets/readme/thumbs/docker-players.webp" width="132" alt="Players: Who's on, their role and score; kick, ban or make someone an admin"></a><br>
      <a href="apps/site/src/assets/shots/control/maps.webp"><img src="docs/assets/readme/thumbs/docker-maps.webp" width="132" alt="Maps: The map rotation, in order, with minutes for each map"></a>
      <a href="apps/site/src/assets/shots/control/plugins.webp"><img src="docs/assets/readme/thumbs/docker-plugins.webp" width="132" alt="Plugins: Ultimate Sounds, StatsX, vote kick and the game modes, one switch each"></a><br>
      <a href="apps/site/src/assets/shots/control/rules.webp"><img src="docs/assets/readme/thumbs/docker-rules.webp" width="132" alt="Rules: Friendly fire, warmup, team balance, round and buy time, and when each applies"></a>
      <a href="apps/site/src/assets/shots/control/play.webp"><img src="docs/assets/readme/thumbs/docker-play.webp" width="132" alt="Play: Play it in a browser tab, after choosing a name, spray, crosshair and graphics"></a>
    </td>
  </tr>
</table>
<!-- /readme-art:docker -->

### Server app

<!-- readme-art:server-app -->
<table>
  <tr>
    <td><img src="docs/assets/readme/slides/server-app.webp" width="554" alt="Nostalgia Server's desktop app on Windows, macOS and Linux: a Counter-Strike server's players, a Quake III Arena server's maps and a Half-Life server's rules"></td>
    <td align="center">
      <a href="apps/site/src/assets/shots/apps/server-windows.webp"><img src="docs/assets/readme/thumbs/server-app-server.webp" width="201" alt="Counter-Strike 1.6 (Windows): de_dust2 with 12 bots, who's playing, and a server of each game on the left"></a><br>
      <a href="apps/site/src/assets/shots/apps/server-macos.webp"><img src="docs/assets/readme/thumbs/server-app-quake3.webp" width="201" alt="Quake III Arena (macOS): The map rotation, in order, with minutes for each map"></a><br>
      <a href="apps/site/src/assets/shots/apps/server-linux.webp"><img src="docs/assets/readme/thumbs/server-app-half-life.webp" width="201" alt="Half-Life Deathmatch (Linux): Frag and time limits, friendly fire, fall damage and the other rules"></a>
    </td>
  </tr>
</table>
<!-- /readme-art:server-app -->

### Game client

<!-- readme-art:client -->
<table>
  <tr>
    <td><img src="docs/assets/readme/slides/client.webp" width="557" alt="Nostalgia's game client: profiles, a profile's settings and Nostalgia's servers, then Counter-Strike's modes, Quake III Arena, Half-Life Deathmatch and Day of Defeat"></td>
    <td align="center">
      <a href="apps/site/src/assets/shots/apps/client-macos.webp"><img src="docs/assets/readme/thumbs/client-profiles.webp" width="97" alt="Who's playing? (macOS): Each player on the computer has a profile: pick yours, then Next"></a>
      <a href="apps/site/src/assets/shots/apps/client-linux.webp"><img src="docs/assets/readme/thumbs/client-profile-settings.webp" width="97" alt="Profile settings (Linux): A profile's name, flag, spray and crosshair, with each game's controls and graphics a click away"></a><br>
      <a href="apps/site/src/assets/shots/apps/client-windows.webp"><img src="docs/assets/readme/thumbs/client-servers.webp" width="97" alt="Servers (Windows): Counter-Strike, Quake III Arena and Half-Life servers in one list, with their ping"></a>
      <a href="apps/site/src/assets/shots/game/classic-mega-kill.webp"><img src="docs/assets/readme/thumbs/client-classic-mega-kill.webp" width="97" alt="Classic (de_dust2): Ultimate Sounds calls a mega kill as a teammate fires an M4A1"></a><br>
      <a href="apps/site/src/assets/shots/game/classic-bomb-planted.webp"><img src="docs/assets/readme/thumbs/client-classic-bomb-planted.webp" width="97" alt="Classic (de_dust2): The bomb is planted at A, dual Elites drawn"></a>
      <a href="apps/site/src/assets/shots/game/zombie-infected.webp"><img src="docs/assets/readme/thumbs/client-zombie-infected.webp" width="97" alt="Zombie Plague: You're infected: choose a zombie class"></a><br>
      <a href="apps/site/src/assets/shots/game/zombie-night-vision.webp"><img src="docs/assets/readme/thumbs/client-zombie-night-vision.webp" width="97" alt="Zombie Plague: Zombies charge the last human, seen through night vision"></a>
      <a href="apps/site/src/assets/shots/game/war3-killing-spree.webp"><img src="docs/assets/readme/thumbs/client-war3-killing-spree.webp" width="97" alt="Warcraft 3: A killing spree wins the round, and the Orcish Horde earns 20 XP"></a><br>
      <a href="apps/site/src/assets/shots/game/quake3-ready.webp"><img src="docs/assets/readme/thumbs/client-quake3-ready.webp" width="97" alt="Quake III Arena (q3dm17): A name, the picture size and the mouse, then straight into the arena"></a>
      <a href="apps/site/src/assets/shots/game/halflife-crossfire.webp"><img src="docs/assets/readme/thumbs/client-halflife-crossfire.webp" width="97" alt="Half-Life Deathmatch (crossfire): Over the yard with a pistol, with Half-Life's own HUD"></a><br>
      <a href="apps/site/src/assets/shots/game/dayofdefeat-anzio.webp"><img src="docs/assets/readme/thumbs/client-dayofdefeat-anzio.webp" width="97" alt="Day of Defeat (dod_anzio): The plaza is held, and the radar's rim points to the other flags"></a>
    </td>
  </tr>
</table>
<!-- /readme-art:client -->

## Features

**Every game**

- **[One control page](docs/FEATURES.md#the-control-page)**: up to 8 servers, the map live, the console and the
  players, on a phone too
- **[Play anywhere](docs/FEATURES.md#play-in-the-browser)**: in a browser tab, or in
  [Nostalgia's game client](docs/FEATURES.md#nostalgias-game-client)
- **[Private, local or listed](docs/FEATURES.md#private-local-or-listed)**: your computer, your network, or
  Nostalgia's server list

**[Counter-Strike 1.6](docs/FEATURES.md#a-real-counter-strike-16-server)**, on Xash3D FWGS with ReGameDLL, Metamod-P and
AMX Mod X

- **[Game modes](docs/FEATURES.md#game-modes)**: Zombie Plague, Warcraft 3, CSDM, GunGame and Tower Defence, one switch
  each
- **[Plugins built in](docs/FEATURES.md#plugins)**: Ultimate Sounds, StatsX, vote kick, grenade drops and more
- **[Bots that make room](docs/FEATURES.md#bots-and-game-rules)**: they fill the server and leave as people join
- **[Admins without Steam](docs/FEATURES.md#admins-without-steam)**: invite codes, and a menu in the game

**[Quake III Arena](docs/FEATURES.md#quake-iii-arena)**, on ioquake3

- **Four modes**: Free for All, Team Deathmatch, Tournament and Capture the Flag
- **The free demo in one press**, or the full game from Steam or your own copy

**[Half-Life Deathmatch](docs/FEATURES.md#half-life-deathmatch)**, on Xash3D FWGS

- **Deathmatch, Team Deathmatch, Instagib, Last Man Standing and Capture the Flag** on nineteen maps, with our HUD in the suit's amber
- **Nothing more to download** beside a Counter-Strike server

**[Day of Defeat](docs/FEATURES.md#day-of-defeat)**, on Xash3D FWGS

- **Objectives, Team Deathmatch, Snipers Only and Realism** on the game's 22 maps, with bots that take flags
- **Our own HUD and maps**: a radar over an army map of each map, with a sign on its rim for every flag

**[Wolfenstein: Enemy Territory](docs/FEATURES.md#wolfenstein-enemy-territory)**, on ET: Legacy

- **Objective** on the game's six maps: one team attacks, the other holds
- **Bots of our own** in the game library, and **the free game in one press**
- **Our own HUD and menus** in the browser: a round map, your fireteam's faces, and joining in four steps

**[OpenArena](docs/FEATURES.md#openarena)**, on ioquake3

- **Free for All, Tournament, Team Deathmatch, Capture the Flag and Elimination** on 52 maps, with the game's own bots
- **The free game in one press**, and players download only the maps they play
- **14 characters to choose from** and our own HUD in the browser

**[More features…](docs/FEATURES.md)**

## Installation

<!-- readme-art:cards-install -->
<p align="center">
  <a href="#host-with-docker"><img src="docs/assets/readme/cards/docker.webp" width="263" alt="Host with Docker: recommended. One container: up to 8 servers, the control page and browser play. The steps are below"></a>
  <a href="docs/server-app.md"><img src="docs/assets/readme/cards/server-app.webp" width="263" alt="Nostalgia Server app for Windows, macOS and Linux: host from your own computer. Downloads and guide"></a>
  <a href="docs/client-app.md"><img src="docs/assets/readme/cards/client.webp" width="263" alt="Nostalgia's game client for Windows, macOS and Linux: play any server on Nostalgia's server list. Downloads and guide"></a>
</p>
<!-- /readme-art:cards-install -->

Docker is the way to host: one container runs up to 8 servers, the control page and browser play. The
[server app](docs/server-app.md) hosts up to 8 from your own computer, and the [game client](docs/client-app.md)
plays any server on Nostalgia's server list. Every download is also on [nostalgia-games-server.download](https://nostalgia-games-server.download/downloads/) and the
[releases page](https://github.com/NostalgiaHQ/Nostalgia/releases).

### Host with Docker

Everything runs in **one container**: up to 8 game servers (Counter-Strike 1.6, Quake III Arena, Half-Life
Deathmatch, Day of Defeat, Enemy Territory and OpenArena), the control page and the browser play page. There's no database or
second service to set up.

**You need** an x64 (amd64) machine with Docker and about 2 GB of free disk. Linux is the supported host: a home
server or a small VPS is plenty. Docker Desktop on Windows and Intel Macs runs it too; Apple Silicon Macs can only
emulate it, so use the [server app](docs/server-app.md) there.

1. **Start it.** Run the install script on the machine: it checks for Docker and its Compose plugin, writes the
   `compose.yaml` below into `./nostalgia` and starts it ([read it](apps/site/public/install.sh)).

   ```sh
   curl -fsSL https://nostalgia-games-server.download/install.sh | sh
   ```

   Or by hand: save this as `compose.yaml` and run `docker compose up -d`:

   ```yaml
   services:
     nostalgia-game-server:
       image: ghcr.io/nostalgiahq/nostalgia-game-server:latest
       container_name: nostalgia-game-server
       restart: unless-stopped
       ports:
         - "8080:8080"                   # the control page: keep it private (see below)
         - "27015-27022:27015-27022/udp" # the game servers, a port each
         - "27023:27023/udp" # browser play
         - "27023:27023/tcp" # status and downloads
       volumes:
         - nostalgia-game-server:/data
   volumes:
     nostalgia-game-server:
   ```

   <details>
   <summary>Or with <code>docker run</code></summary>

   ```sh
   docker run -d --name nostalgia-game-server --restart unless-stopped \
     -p 8080:8080 -p 27015-27022:27015-27022/udp -p 27023:27023/udp -p 27023:27023/tcp -v nostalgia-game-server:/data \
     ghcr.io/nostalgiahq/nostalgia-game-server:latest
   ```

   </details>

2. **Open the page** at `http://<the machine's address>:8080/`. It lists the container's servers: one to start
   with. On the first run it offers to download the game data from Steam (anonymously, about 800 MB) into the
   volume. If you already have the game files, mount the folder holding `valve/` and `cstrike/` at `/data/game`
   instead (`/path/to/Half-Life:/data/game:ro`).
3. **Start the server**: **Open** it from the list, pick a map, a game mode, plugins and bots, then press
   **Start**. Players on your own network can join straight away.
4. **Play from the browser.** While a server is online, **Play** on its row, or in its page's header, opens the
   game in a new tab (`/servers/1/play/` for the first) and joins that server. The first join downloads about
   150 MB of game files from the container. The browser keeps them for next time when the page is on `localhost` or
   HTTPS; over plain HTTP on another address it downloads them again on each join.

#### Run several servers

One container runs up to 8 servers, say one of each game, all on the same page.
**Add a server** on the list: choose its mode, name, port and players, and whether its rules, bots and maps start
from the mode's defaults or from a server you already have. Each server needs a port of its own; the page checks as
you type that no other server (and not the page) has it, and offers the next free one.

The setup above publishes 27015 to 27022, a port for each of the 8. Docker passes on only the ports it published
when the container started, so a server on any other port needs that port published too: the list's **Ports to
publish** gives the lines for every server you have, then `docker compose up -d` recreates the container. The
servers share the game data and the version check; each keeps its own settings, maps, plugins, admins and console,
the first where it always was in the volume and the others under `/data/servers/<number>/`.

#### Host Quake III Arena

**Add a server** and pick a Quake III Arena mode, then **Download the demo**: id Software's free demo, 47 MB, with four
maps. If you own the full game, **Game files** in the container's settings brings it from Steam, by scanning a QR code
with the Steam app, or takes your own `pak0.pk3`. The [Quake III Arena guide](https://nostalgia-games-server.download/docs/quake3/) has the
steps and what your players need.

#### Host Half-Life Deathmatch

**Add a server** and pick Deathmatch, Team Deathmatch, Instagib or Last Man Standing. It needs no download of its own: Half-Life's files come with
Counter-Strike's.

#### Host Day of Defeat

**Add a server** and pick Objectives, Team Deathmatch, Snipers Only or Realism, then **Download**: the game's files from
Steam (anonymously, about 1 GB), in a folder of their own. If you already have them, mount the folder holding `valve/` and `dod/` at `/data/dod` instead.
**Play** opens it in a browser tab, as for the other games. Players with the game installed join with
[dod13-client](https://github.com/whamemer/dod13-client) on Xash3D FWGS; Steam's Day of Defeat can't.

#### Host Enemy Territory

**Add a server** and pick Objective, then **Download the game** and accept its licence: the whole game is free, about
276 MB, and comes straight from Splash Damage. If you already have it, mount the folder holding `etmain/` at `/data/et`
instead. **Play** opens it in a browser tab, as for the other games. Players with
[ET: Legacy](https://www.etlegacy.com/) can join its address too, as the [server app's guide](docs/server-app.md#who-can-join) says.

#### Host OpenArena

**Add a server** and pick a mode, then **Download OpenArena**: the whole game with 52 maps, about 308 MB. It's free software, so
there is no licence to accept. **Play** opens it in a browser tab, as for the other games. OpenArena's own program can't join:
the servers run a changed version of the game. The [OpenArena guide](https://nostalgia-games-server.download/docs/openarena/) has the steps.

#### Make it public

Forward **UDP 27015–27022** (or just the game ports in use) for native players. All games share **UDP 27023**
for browser play and **TCP 27023** for status checks and downloads. Keep the control page private. Its host port
and reverse proxy can stay as they are.

1. **Publish the ports** using the Compose example above. Keep the game and services port numbers the same on both sides.
2. **Allow them through the firewall.** On Ubuntu, use `sudo ufw allow 27015:27023/udp` and `sudo ufw allow 27023/tcp`.
3. **Forward those ports at your router** to the host's address on your network. On a VPS, check your provider's firewall.
4. **Get listed.** Each server shows up on [Nostalgia's server list](https://nostalgia-games-server.download/servers/) and in Xash3D's
   internet server list (its master servers) unless you set `NOSTALGIA_LISTED=0`. The list shows one only once it
   answers from the internet, checks it again every few minutes, and drops it when it stops; the list and the
   server's page say whether it's listed, or why not. Unlisted, friends still join by address.
5. **Join from anywhere**: **Play** on your server on Nostalgia's server list plays it in the browser or in
   [Nostalgia's game client](docs/client-app.md). Or use a
   [Xash3D FWGS client with CS16Client](https://github.com/FWGS/cs16-client#installation):
   `connect <your public IP>:27015` in its console, with the server's own port. Steam's Counter-Strike 1.6 can't
   join Xash3D servers.

Never forward port 8080: that's the control page. If your router's WAN address differs from your public IP, your
provider uses carrier-grade NAT and port forwarding can't reach you; a small VPS works instead. A server on a port
outside 27015 to 27022 needs that port published, allowed and forwarded too, on UDP. Reserve 27023 for shared services or set `NOSTALGIA_SERVICES_PORT` and publish its new number on TCP and UDP.

#### Security and updates

The control page starts unlocked. Keep port 8080 private. On the server list, choose **Admin lock → Set password**
to protect all server controls. [Set up the lock and remote access](docs/control-page-private.md) before sharing links.

<!-- readme-art:cards-docker -->
<p align="center">
  <a href="docs/control-page-private.md"><img src="docs/assets/readme/cards/private.webp" width="400" alt="Keep the control page private with the admin lock, an SSH tunnel or an HTTPS reverse proxy"></a>
  <a href="docs/updating-and-settings.md"><img src="docs/assets/readme/cards/updates.webp" width="400" alt="Updating and settings: how Nostalgia Server tells you about a new release, how to update, and the container's variables"></a>
</p>
<!-- /readme-art:cards-docker -->

More detail is in [apps/server/README.md](apps/server/README.md#docker).

## Contributing

Bug reports, ideas and pull requests are welcome. For anything big, open an
[issue](https://github.com/NostalgiaHQ/Nostalgia/issues) first, so we can agree on it before you build it. How the
repository is laid out, run and released is in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md), and the rules for code are in
[AGENTS.md](AGENTS.md). By contributing, you agree that your changes are under the same licence as Nostalgia.

## Support

If Nostalgia is useful to you, consider supporting its development:

- [GitHub Sponsors](https://github.com/sponsors/TautvydasDerzinskas)
- [Buy Me a Coffee](https://buymeacoffee.com/TautvydasDerzinskas)

## Licence

Copyright (C) 2026 Tautvydas Derzinskas. Nostalgia is free software: you can redistribute it and/or modify it under the
terms of the [GNU Affero General Public License, version 3](LICENSE) (AGPL-3.0-only), as published by the Free Software
Foundation. A changed version that you pass on, or that people use over a network, must offer its source code under the
same licence and keep the copyright notices.

The game engines, plugins, fonts and packages Nostalgia works with keep their own licences. Counter-Strike and Half-Life
are Valve's, Quake III Arena is id Software's, and Wolfenstein: Enemy Territory is id Software's and Splash Damage's;
Nostalgia ships none of their game files. OpenArena is the OpenArena team's, under the GNU General Public License.
Tower Defence's two songs have [terms of their own](apps/server/native/td/LICENSE.txt).
