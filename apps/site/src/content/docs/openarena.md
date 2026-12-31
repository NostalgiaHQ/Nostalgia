---
title: Host OpenArena
description: Add an OpenArena server in Docker or the desktop app, download the whole free game with its 52 maps, and set its bots, limits and admins.
order: 9
search: How to host an OpenArena server
---

Nostalgia Server runs OpenArena beside the other games, [with Docker](/host/#docker) and in the
[desktop app](/host/#desktop), with the same controls. The servers run ioquake3 with OpenArena's own game code, from
[our fork](https://github.com/NostalgiaHQ/Nostalgia-openarena).

## Get the game and start

1. Choose **Add a server** and pick a mode: Free for All, Tournament (one on one), Team Deathmatch, Capture the Flag or
   Elimination.
2. Choose **Download OpenArena**. The whole game is free, about 308 MB, with 52 maps. There is no licence to accept and
   no account.
3. Press **Start**, then **Play** to join from your browser. A listed server has **Play** on [the server list](/servers/)
   too, wherever it runs.

The files are OpenArena 0.8.8, which Nostalgia packs by map, so that players download only the maps they play. The sources
are [beside the packs](https://github.com/NostalgiaHQ/Nostalgia-openarena/releases). A download that stops half way goes
on where it stopped.

## Add bots

Under **Bots**, turn **Bots** on and choose how many players to fill to and how good they are. They are the game's own,
join the smaller team, and leave as people join. Tournament has two at most.

## Set the rules

Under **Rules** you choose when a match ends: by frags, time, flag captures or, in Elimination, by rounds won.

## Run it from inside the game

Admins work as on a Quake III Arena server: make yourself the owner with an invite code, then open the menu with
<kbd>~</kbd> or <kbd>F2</kbd>. [Become the owner](/docs/admins/#become-the-owner) has the steps.

## What your players need

Nothing to install: they play in the browser or in [Nostalgia's game client](/docs/client/). Each new player downloads
about 80 MB from your server once, and up to 11 MB for each map they haven't played.

OpenArena's own program can't join, because these servers run a changed version of the game.

OpenArena servers can be [on Nostalgia's server list](/docs/listing/) like any other, and need the same ports.
