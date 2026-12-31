# Nostalgia game client

Nostalgia's game client plays every server listed on [nostalgia-games-server.download](https://nostalgia-games-server.download/servers/): Counter-Strike 1.6,
Quake III Arena, Half-Life Deathmatch, Day of Defeat, Wolfenstein: Enemy Territory and OpenArena, each with Nostalgia's own HUD
and scoreboard. It's a desktop app for Windows, macOS and Linux: free, with no account, and it reaches each server directly.

<p align="center">
  <a href="https://github.com/NostalgiaHQ/Nostalgia/releases/latest/download/nostalgia-client-windows-x64.exe"><img src="assets/readme/download-client-windows.png" width="196" alt="Download Nostalgia's game client for Windows (x64 installer)"></a>
  <a href="https://github.com/NostalgiaHQ/Nostalgia/releases/latest/download/nostalgia-client-macos-arm64.dmg"><img src="assets/readme/download-client-macos.png" width="196" alt="Download Nostalgia's game client for macOS (Apple Silicon)"></a>
  <a href="https://github.com/NostalgiaHQ/Nostalgia/releases/latest/download/nostalgia-client-linux-x64.AppImage"><img src="assets/readme/download-client-linux.png" width="196" alt="Download Nostalgia's game client for Linux (x64 AppImage)"></a>
</p>

Rather not install anything? On [Nostalgia's server list](https://nostalgia-games-server.download/servers/), **Play › Play on web** plays a server
in the browser.

<table>
  <tr>
    <td width="33%"><a href="../apps/site/src/assets/shots/apps/client-macos.webp"><img src="../apps/site/src/assets/shots/apps/client-macos.webp" width="100%" alt="Who's playing? on macOS: the profiles Ace, Kestrel and Viper, and Add profile"></a><br><sub><b>Who's playing?</b> · macOS</sub></td>
    <td width="33%"><a href="../apps/site/src/assets/shots/apps/client-linux.webp"><img src="../apps/site/src/assets/shots/apps/client-linux.webp" width="100%" alt="Profile settings on Linux: the name, flag, spray and crosshair, with each game's controls and graphics a click away"></a><br><sub><b>Profile settings</b> · Linux</sub></td>
    <td width="33%"><a href="../apps/site/src/assets/shots/apps/client-windows.webp"><img src="../apps/site/src/assets/shots/apps/client-windows.webp" width="100%" alt="One list of Counter-Strike, Quake III Arena and Half-Life servers on Windows, with their ping, the picked server's picture behind it"></a><br><sub><b>Servers</b> · Windows</sub></td>
  </tr>
</table>

## Install it

Download it for your system above, from [nostalgia-games-server.download](https://nostalgia-games-server.download/downloads/), or from the
[releases page](https://github.com/NostalgiaHQ/Nostalgia/releases/latest), where it comes with each release of
Nostalgia Server. The installers aren't signed, so the first time:

- **Windows** (x64): if SmartScreen stops the installer, choose **More info › Run anyway**.
- **macOS** (Apple Silicon): the app isn't notarized, so right-click it and choose **Open**, or allow it under
  **System Settings › Privacy & Security**.
- **Linux** (x64): make the AppImage executable (`chmod +x nostalgia-client-linux-x64.AppImage`) and run it.

## Game files

**Quake III Arena** has nothing to install. The first time you join a server it sends the files its maps need, and the
client keeps them for next time. For maps of the full game, a server may ask for your own copy's `pak0.pk3`.

**Enemy Territory** has nothing to install either. The first server you join sends the whole game, about 247 MB, and the
client keeps it for next time.

**OpenArena** has nothing to install. The first server you join sends about 80 MB, and each map you haven't played up to 11 MB
more. The client keeps them for next time.

**Counter-Strike 1.6** and **Half-Life** play with Valve's own files, one set for both, fetched once for every server. The client asks for them when you
first join one of their servers, or from **Game files**, the folder in the top bar, before that.

- **Half-Life in your Steam library?** The client uses it where it is.
- **Otherwise, Download** gets the files from Steam with SteamCMD, signed in anonymously (no Steam account needed),
  about 600 MB, into the client's own folder. A download stopped half way carries on next time. On a Mac with Apple
  silicon, SteamCMD needs Rosetta (`softwareupdate --install-rosetta`); on Linux, 32-bit libraries (`lib32gcc-s1` on
  Debian and Ubuntu).
- **Or Choose folder…** to use a Half-Life folder you already have: the one holding `valve/` and `cstrike/`.

Then it fetches Nostalgia's map pack, about 106 MB, and joins the server you picked. You need about 1.5 GB free in all.

**Day of Defeat** has a set of its own, which the client asks for in the same way: Day of Defeat in your Steam library, a
download from Steam with no account (about 1 GB), or a folder you already have, the one holding `valve/` and `dod/`.

## Who's playing?

Each player on the computer has a profile for every game: a name, an avatar, a spray, a crosshair, mouse and graphics
settings for each game, and an admin password for Counter-Strike servers whose host made them an admin. Pick yours and press **Next**, or <kbd>Enter</kbd>. The
pencil edits a profile, and **Add profile** makes another.

## Servers

The list is Nostalgia's, with all six games in it and each server's ping and players asked from the server itself. The
server you pick fills the window with its map or its mode. Search by name, map or mode, show one game, or pick a mode in
the dock below. **Pin** keeps a server at the top, even when it leaves the list. Press **Join**, or
<kbd>Enter</kbd>. Before a Counter-Strike, Half-Life or Day of Defeat server, the client fetches the server's own files (its sounds, models and
maps), so the game loads everything from your computer. The game opens in full screen, and **Leave server** in its Esc
menu brings the list back.

## Open a server from the site

On [Nostalgia's server list](https://nostalgia-games-server.download/servers/), **Play › Play on downloaded client** opens a `nostalgia://` link with
the server's address and port, `nostalgia://203.0.113.7:27015` for example. Your browser may ask first whether to open
Nostalgia. The client opens on **Who's playing?** with the server named, and **Next** joins it. A link that comes during a
match asks before it leaves the match.

On Linux the system opens `nostalgia://` links with the client once the AppImage is part of your desktop's apps, for
example through AppImageLauncher.

## Updates

The client checks GitHub for a new release when it starts and every 6 hours, never during a match. When a release
changes the game, the version in the launcher's top right turns amber ("0.24.0 is out · Update") and opens
**Updates**: the installer for this computer, how to install it over this one, and what's new. Up to date, it reads
"Up to date" and can check again; offline, "Couldn't check". The client doesn't update itself; your profiles and game
files stay when you install the new one.

## Where it keeps its files

The games' files, the map pack and each server's own files are in the client's folder: `~/Library/Application
Support/Nostalgia` on macOS, `%APPDATA%\Nostalgia` on Windows and `~/.config/Nostalgia` on Linux. Deleting the folder removes
them, and your profiles with them.

## More

- [Features](FEATURES.md#nostalgias-game-client): what the client and Nostalgia's HUD do.
- [The site's docs](https://nostalgia-games-server.download/docs/client/): the same guide on the site, and how to join a server.
- [apps/client/README.md](../apps/client/README.md): how it works, in detail.
