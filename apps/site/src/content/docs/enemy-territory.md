---
title: Host Enemy Territory
description: Add a Wolfenstein Enemy Territory server in Docker or the desktop app, get the whole game for free from Splash Damage, and set its bots and rules.
order: 8
search: How to host a Wolfenstein Enemy Territory server
---

Nostalgia Server runs Wolfenstein: Enemy Territory beside the other games, [with Docker](/host/#docker) and in the
[desktop app](/host/#desktop), with the same controls. The servers run
[our build](https://github.com/NostalgiaHQ/Nostalgia-etlegacy) of [ET: Legacy](https://www.etlegacy.com/).

## Get the game and start

1. Choose **Add a server** and pick **Objective**.
2. Choose **Download the game** and accept its licence. The whole game is free, about 276 MB, and comes straight from
   Splash Damage. Nostalgia hosts none of it.
3. Press **Start**, then **Play** to join from your browser. A listed server has **Play** on [the server list](/servers/)
   too, wherever it runs.

**Already have the game?** Mount the folder that holds `etmain` at `/data/et`.

## Add bots

Under **Bots**, turn **Bots** on and choose how many players to fill to and how good they are, in five steps. They are our
own, made for this game. They leave as people join.

## Set the rules

Under **Rules** are the time limit, the warm-up, friendly fire, even teams, players' votes, and how many rocket launchers,
mortars, machine guns and flamethrowers a team may carry. Each map has a time limit of its own unless you set one.

A map rotation waits for the match to end. It goes by the clock only when nobody is playing.

## Kick, move and ban

Under **Players** you can kick someone, move them to the other side or ban them, and **Admins** lifts a ban again. Players
you give a role there can do the same inside the game: <kbd>~</kbd> opens their menu. [Admins](/docs/admins/) has the roles
and how to become the owner.

## What your players need

Nothing to install: they play in the browser, on a computer with a keyboard and a mouse. Each new player downloads about
247 MB from your server, once.

Enemy Territory servers can be [on Nostalgia's server list](/docs/listing/) like any other, and need the same ports.
