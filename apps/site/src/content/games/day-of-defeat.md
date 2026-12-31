---
name: Day of Defeat
heading: Day of Defeat in your browser
title: Day of Defeat servers to play in a browser or host
description: Play Day of Defeat 1.3 in your browser with nothing to install, or host your own server for free with Docker or a desktop app, bots included.
lead: Anzio, Avalanche, Donner and the rest, in a browser tab, on servers people run themselves.
playing: dod
art: dodobj
shots: [dayofdefeat-anzio]
order: 8
---

## Play Day of Defeat in a browser

Press **Play** on a server and the match opens in this tab. There is nothing to install: about 60 MB of game files come
from the server the first time and stay in your browser, and each map comes when it is played.

Choose the Allies or the Axis, then a class: a rifle, a submachine gun, an automatic rifle, a scope, a machine gun or a
rocket launcher. A server may allow only a few of some. When you fall, you come back with the next wave of your side.

The weapons, soldiers and maps are the game's own. The HUD is ours: the flags between the two scores, a map with every
flag's name on <kbd>M</kbd>, and the scoreboard on <kbd>Tab</kbd>. <kbd>Z</kbd> lies down, <kbd>X</kbd>, <kbd>V</kbd>
and <kbd>B</kbd> open the calls to your side, and <kbd>Y</kbd> and <kbd>U</kbd> talk to everyone or to your side.
Anyone with 5 kills can start a vote kick in their own side with <kbd>K</kbd>.

## The modes

### Objectives

The game itself. On most maps both sides fight over flags, and the one that holds them all wins the round. On others one
side attacks: it blows up guns, steals papers or takes a bridge before the time is up, while the other side holds on.

### Team Deathmatch

No flags and nothing to blow up. A side scores a point for each enemy it kills, and the first to 100 wins the map. You are
back within seconds. It is played on the fifteen maps with flags.

### Snipers Only

The same maps and objectives, but every class except the snipers is closed. One bullet is often enough, so where you lie
matters more than how fast you shoot.

### Realism

No crosshair, no small map and no list of who killed whom. You can hit your own side, most soldiers carry a rifle, and
once you fall the screen stays black until the next wave.

## Host a Day of Defeat server

1. Start Nostalgia Game Server [with Docker](/host/#docker) or [as a desktop app](/downloads/).
2. Choose **Add a server** and a Day of Defeat mode, then **Download**. The game's files come from Steam, with no account:
   about 1 GB, in a folder of their own.
3. Press **Start**, then **Play**, or find the server on [the server list](/servers/) once it is listed.

It has the 22 maps the game comes with. Under **Manage › Bots**, bots fill the server to the number you choose and leave
as people join. They take flags and play all four modes. Under **Manage › Rules** are the time and kill limits, friendly
fire, even teams, what the dead may watch, and how many of each class a side may have.

Do you have the game's files already? In Docker, mount the folder that holds `valve/` and `dod/` at `/data/dod`.
