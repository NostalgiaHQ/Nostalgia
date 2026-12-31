---
title: Play with Nostalgia's client
description: "Nostalgia's game client plays Counter-Strike 1.6, Quake III Arena, Half-Life, Day of Defeat, Enemy Territory and OpenArena servers on Windows, macOS and Linux: installing it, game files, profiles, the server list and nostalgia:// links."
order: 2
search: CS 1.6, Quake 3, Half-Life, DoD, ET and OpenArena client for Windows, macOS, Linux
---

The game client plays every server on Nostalgia's server list: Counter-Strike 1.6, Quake III Arena, Half-Life
Deathmatch, Day of Defeat, Wolfenstein: Enemy Territory and OpenArena, each with Nostalgia's own HUD and scoreboard. It's a desktop app for Windows, macOS and Linux: free, with no
account.

## Install it

Download it for your system from the [Downloads page](/downloads/), or from the
[releases page](https://github.com/NostalgiaHQ/Nostalgia/releases/latest), where it comes with each release of
Nostalgia Server.

- **Windows** (x64): if SmartScreen stops the installer, choose **More info › Run anyway**.
- **macOS** (Apple Silicon): the app isn't notarized, so the first time, right-click it and choose **Open**, or
  allow it under **System Settings › Privacy & Security**.
- **Linux** (x64): make the AppImage executable (`chmod +x nostalgia-client-linux-x64.AppImage`) and run it.

## Game files

**Quake III Arena** has nothing to install. The first time you join a server it sends the files its maps need, and the
client keeps them for next time. For maps of the full game, a server may ask for your own copy's `pak0.pk3`.

**Enemy Territory** has nothing to install either. The first server you join sends the whole game, about 247 MB, and the
client keeps it for next time.

**OpenArena** has nothing to install either. The first server you join sends about 80 MB, and each new map adds up to
11 MB. Choose your character in your profile's settings, or in the game's menu while you play.

**Counter-Strike 1.6** and **Half-Life** play with Valve's own files, one set for both, fetched once for every server. The client asks for them when you
first join one of their servers, or from **Game files**, the folder in the top bar, before that.

- **Half-Life in your Steam library?** The client uses it where it is.
- **Otherwise, Download** gets the files from Steam with SteamCMD, signed in anonymously (no Steam account needed),
  about 600 MB, into the client's own folder. A download stopped half way carries on next time. On a Mac with Apple
  silicon, SteamCMD needs Rosetta (`softwareupdate --install-rosetta`); on Linux, 32-bit libraries (`lib32gcc-s1` on
  Debian and Ubuntu).
- **Or Choose folder…** to use a Half-Life folder you already have: the one holding `valve/` and `cstrike/`.

Then it fetches Nostalgia's map pack, about 106 MB, and joins the server you picked. You need about 1.5 GB free in all.

**Day of Defeat** is a download of its own, because Steam gives one game's files at a time. The client asks for it when you
first join one of its servers: about 1 GB from Steam, again with no account. If Day of Defeat is installed in your Steam
library, or in the folder you chose, the client uses it from there.

## Who's playing?

Each player on the computer has a profile for every game: a name, an avatar, a spray, a crosshair, mouse and graphics
settings for each game, and an admin password for Counter-Strike servers whose host made them an admin. Pick yours and press **Next**, or <kbd>Enter</kbd>. The
pencil edits a profile's settings, and **Add profile** makes another.

Under **Scoreboard flag**, choose **Automatic** to let Nostalgia estimate your country when you join, search for a
country by name or code, or narrow the list by region. Automatic is the default. Other players see the flag next to your
name; **Hidden** skips the lookup and shows a neutral placeholder on the scoreboard. Choosing a country manually also
skips the lookup.

Hold **Tab** to see both teams. A robot marks a bot, even when it has a ping. A gold shield marks a server admin
or owner on servers that share badges.

## Servers

The list is Nostalgia's, with all six games in it and each server's ping and players asked from the server itself. The
server you pick fills the window with its map or its mode. Search by name, map or mode, show one game, or pick a mode in
the dock below. **Pin** keeps a server at the top of the list, even when it leaves the list. Press **Join**,
or <kbd>Enter</kbd>. Before a Counter-Strike server the client fetches the server's own files (its sounds, models and
maps), so the game loads everything from your computer.

## Open a server from the site

On [Servers](/servers/), **Play › Play on downloaded client** opens a `nostalgia://` link with the server's address and
port, `nostalgia://203.0.113.7:27015` for example. Your browser may ask first whether to open Nostalgia. The client opens on
**Who's playing?** with the server named, and **Next** joins it. A link that comes during a match asks before it leaves
the match.

On Linux the system opens `nostalgia://` links with the client once the AppImage is part of your desktop's apps, for
example through AppImageLauncher.

## Where it keeps its files

The games' files, the map pack and each server's own files are in the client's folder: `~/Library/Application
Support/Nostalgia` on macOS, `%APPDATA%\Nostalgia` on Windows and `~/.config/Nostalgia` on Linux. Deleting the folder removes
them, and your profiles with them.
