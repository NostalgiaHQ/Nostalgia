---
name: Tower Defence
heading: Tower Defence servers for CS 1.6
title: CS 1.6 Tower Defence servers to play or host
description: Play Tower Defence on a CS 1.6 server in your browser, or host your own for free. Build turrets with your friends and hold a crystal against 100 waves.
lead: Creatures walk from a portal to your crystal. Shoot them, and build turrets in their way.
playing: td
art: td
shots: []
order: 6
---

## How Tower Defence works

Everyone is on one side. Creatures come out of a violet portal in waves and walk to the crystal at the other end of the
map. Each one that gets there costs lives, and the crystal cracks. At no lives it shatters, and the match starts over.

Between waves you build. Press <kbd>N</kbd> for the tablet, point at a square and click. During a wave you shoot, and your
turrets shoot with you. Kills and cleared waves pay for more.

A match has 100 waves. Every tenth brings a boss, and the last one brings them all.

## Turrets

- **Gun**: quick shots at one creature.
- **Cannon**: slower, and it hits groups.
- **Frost**: slows creatures down.
- **Coil**: lightning that jumps from one creature to the next.
- **Rail gun**: one heavy shot that goes through a whole line.
- **Flamethrower**: burns all that is near it, and the fire keeps burning.

Each has ten levels, and you can see which one it is at. It gets a new shape at levels 4, 7 and 10, and its lamps count
the levels in between. From level 3 a turret stands on a rampart with a ladder, and you can fight from up there. Turrets
in the way make creatures walk around them, so a good maze keeps them under fire for longer. Wall the way off, and they
bite through.

## Supply crates

Every 15 waves a crate comes down by parachute, somewhere along the way. Whoever gets to it first keeps what is in it: a
rifle, grenades, or an M249 with armour. It fills up your ammunition too. An arrow on the screen and a mark on the radar
show where it is. `td_castle` has a roof, so nothing comes down there.

## Six maps of our own

- **td_dust**: a desert town, in three streets.
- **td_aztec**: around a stepped pyramid, from its top down to the jungle.
- **td_castle**: indoors, through a great hall, a library and a wine cellar.
- **td_suburb**: a cartoon suburb with picket fences.
- **td_siauliai**: the boulevard of Šiauliai in Lithuania, in one straight line.
- **td_xen**: a rock bridge in space, where turrets stand on islands beside the way.

Parts of `td_siauliai`'s textures come from photographs by Dezidor
([CC BY 2.5](https://creativecommons.org/licenses/by/2.5/)) and Aleksandrs Timofejev
([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)) on Wikimedia Commons, changed by us.

## Host a Tower Defence server

1. Start Nostalgia Game Server [with Docker](/host/#docker) or [as a desktop app](/downloads/).
2. Choose **Tower Defence**. Its maps are included, and it takes up to 16 players.
3. Press **Start**, and [make it public](/host/#public).

[Plugins and game modes](/docs/plugins/) has its settings.
