# Nostalgia Server app

Nostalgia Game Server as a desktop app for Windows, macOS and Linux: real Counter-Strike 1.6, Quake III Arena,
Half-Life, Day of Defeat, Enemy Territory and OpenArena servers on the computer it's installed on, up to 8 at once, with the same
controls as the Docker image's control page.
Close its window and it keeps hosting from the menu bar or the system tray. It's free and needs no account.

<p align="center">
  <a href="https://github.com/NostalgiaHQ/Nostalgia/releases/latest/download/nostalgia-game-server-windows-x64.exe"><img src="assets/readme/download-windows.png" width="196" alt="Download Nostalgia Server for Windows (x64 installer)"></a>
  <a href="https://github.com/NostalgiaHQ/Nostalgia/releases/latest/download/nostalgia-game-server-macos-arm64.dmg"><img src="assets/readme/download-macos.png" width="196" alt="Download Nostalgia Server for macOS (Apple Silicon)"></a>
  <a href="https://github.com/NostalgiaHQ/Nostalgia/releases/latest/download/nostalgia-game-server-linux-x64.AppImage"><img src="assets/readme/download-linux.png" width="196" alt="Download Nostalgia Server for Linux (x64 AppImage)"></a>
</p>

To keep servers running on a home server or VPS, [host with Docker](../README.md#host-with-docker).

<table>
  <tr>
    <td width="33%"><a href="../apps/site/src/assets/shots/apps/server-windows.webp"><img src="../apps/site/src/assets/shots/apps/server-windows.webp" width="100%" alt="Nostalgia Server on Windows with a server of each game: de_dust2 with 12 bots, who's playing and the next map"></a><br><sub><b>Counter-Strike 1.6</b> · Windows</sub></td>
    <td width="33%"><a href="../apps/site/src/assets/shots/apps/server-macos.webp"><img src="../apps/site/src/assets/shots/apps/server-macos.webp" width="100%" alt="A Quake III Arena server in Nostalgia Server on macOS: its map rotation, with minutes for each map"></a><br><sub><b>Quake III Arena</b> · macOS</sub></td>
    <td width="33%"><a href="../apps/site/src/assets/shots/apps/server-linux.webp"><img src="../apps/site/src/assets/shots/apps/server-linux.webp" width="100%" alt="A Half-Life Deathmatch server in Nostalgia Server on Linux: frag and time limits, friendly fire and the other rules"></a><br><sub><b>Half-Life Deathmatch</b> · Linux</sub></td>
  </tr>
</table>

## Install it

Download it for your system above, from [nostalgia-games-server.download](https://nostalgia-games-server.download/downloads/), or from the
[releases page](https://github.com/NostalgiaHQ/Nostalgia/releases/latest). The installers aren't signed, so
the first time:

- **Windows** (x64): if SmartScreen stops the installer, choose **More info › Run anyway**.
- **macOS** (Apple Silicon): the app isn't notarized, so right-click it and choose **Open**, or allow it under
  **System Settings › Privacy & Security**.
- **Linux** (x64): make the AppImage executable (`chmod +x nostalgia-game-server-linux-x64.AppImage`) and run it.

## The first run

1. The set-up window opens by itself. **Install** downloads [Xash3D FWGS](https://github.com/FWGS/xash3d-fwgs) and
   [CS16Client](https://github.com/FWGS/cs16-client) from GitHub, checks each download's SHA-256, and keeps them for
   every start after.
2. **Browse** to your Counter-Strike 1.6 game files: the folder holding `valve/` and `cstrike/`, from a copy you own.
   The server only reads it. No game files? The [Docker image](../README.md#host-with-docker) downloads them from
   Steam for you, with no account.
3. **Open Nostalgia Server**, then **Start**. The first server runs `de_dust2` with 22 slots on UDP port 27015, and
   shows **Online** once it answers. Click its address to copy it.

## Add servers

The strip on the left has your servers, by game, each with a lamp that shows whether it's online. **Add server** makes
another: pick a game mode of any of the six games, and its name, port and players. Each server has its own settings,
admins and engine; servers of one game share its files, and Half-Life's come with Counter-Strike's.

For the first Quake III Arena server, choose **Download the demo**: id Software's free demo, with four maps, about
47 MB. If you own the game, add it under **App settings › Game files › Get the full game** with the `pak0.pk3` from your
copy's `baseq3` folder. The app then adds id's free 1.32 patch.

For the first Enemy Territory server, choose **Download the game** and accept its licence. The whole game is free: about
276 MB, straight from Splash Damage, who made it. If you already have it, choose the folder that holds its `etmain`
folder instead.

For the first OpenArena server, choose **Download OpenArena**: the whole game with 52 maps, about 308 MB. It is free software,
so there is no licence to accept.

**General** has **Duplicate** and **Delete** for the server you're on. Servers don't start by themselves when you open
the app.

## Host

The window shows the picked server over its game mode's picture: the map, players, uptime and the next map. The dock
opens its sections: **Players**, **Chat** (read the game's chat and answer as the server), **Console**, **Maps** (the
rotation), **Rules**, **Bots**, **Plugins** (a switch for each plugin and game mode), **Admins** and **General**. Quake,
Enemy Territory and OpenArena servers have no plugins to set, and Enemy Territory has **Bans** in place of **Admins**: nobody runs
a server from inside that game, so you kick, ban and move its players here. **Change mode** switches to another mode of
the same game. The [features](FEATURES.md) cover what each one does.

- The map changes live for everyone. An Enemy Territory server lets the match under way finish before it goes on to the
  next map of its rotation, unless nobody is playing.
- The startup map, players, network and port change while the server is stopped.
- Game rules and bots apply without a restart. Plugins and game modes apply at the next start.
- To make yourself the owner, open **Admins**, choose **Owner** and **Create invite code**, then type
  `/admin` and the code in the game's chat within 10 minutes. Admins open their menu with <kbd>~</kbd> or <kbd>F2</kbd>.

## Who can join

**General › Who can join** decides it:

- **This computer only**: players on this computer.
- **Local network (LAN)**: players on your network, at this computer's local address. Use it on a network you trust.
- **Internet, listed publicly**: anyone. While it's online the server is on
  [Nostalgia's server list](https://nostalgia-games-server.download/servers/) and in Xash3D's internet server list, once the site can
  reach it. Forward each server's UDP port (27015 for the first, 27960 for the first Quake, Enemy Territory or OpenArena one) and **TCP and UDP
  27023**, which they share, to this computer and allow them through the computer's firewall. The line under the address says whether it's listed, or what to fix.

An Enemy Territory server is on Nostalgia's list only. Those who would rather play it in [ET:
Legacy](https://www.etlegacy.com/), which is free too, need a copy of the server's `legacy_nostalgia.pk3` in its
`legacy` folder: the server doesn't send that file. It is in the server's engine folder, under `home/legacy`. They then
type `connect <address>:27960` in the game's console.

An OpenArena server is on Nostalgia's list only too. OpenArena's own program can't join it: people play it in their browser
or in Nostalgia's game client.

Players on the site press **Play** on your server to play it in their browser or in
[Nostalgia's game client](client-app.md). With another [Xash3D FWGS client](https://github.com/FWGS/cs16-client#installation),
they type `connect <address>:27015` in its console: `127.0.0.1` on this computer, its local address on your network,
or your public address from the internet.

## In the background

Close or minimize the window and Nostalgia Server moves to the **menu bar** on macOS or the **system tray** on Windows
and Linux. The servers, their map rotations and the status checks keep running. Its icon's menu shows each server's map
and players, starts and stops it, copies its address and brings the window back. **Quit Nostalgia Server** stops every
server and closes the app. On a Linux desktop without status icons, open the app again to bring its window back.

## Updates

The app checks GitHub for a new release when it starts and every 6 hours. The bell in the header lights up for a new
release, and opens **Updates**: whether a newer release is out, its
installer for this system, and what each release brought.

The app doesn't update itself. Quit it, which stops the servers, and install the new one over it: on macOS drag it into
Applications (right-click › **Open** the first time again), on Windows run the installer, on Linux put the new
AppImage in place of the old one and make it executable. The server's settings, engine and admins stay.

Some releases come with a newer Xash3D engine, with its security fixes. The app then says an engine update is ready: stop
the servers of that game and choose **App settings › Game files › Update engine**. Settings, admins, plugins and rankings stay.

## More

- [Features](FEATURES.md): everything Nostalgia Server does.
- [The site's docs](https://nostalgia-games-server.download/docs/): plugins and game modes, bots and rules, admins, and getting listed.
- [apps/server/README.md](../apps/server/README.md): how it works, in detail.
