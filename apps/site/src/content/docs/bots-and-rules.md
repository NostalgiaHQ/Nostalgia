---
title: Bots and game rules
description: Bots that fill empty slots and make room for people, and the game rules you can change without config files.
order: 5
search: CS 1.6, Quake 3, Half-Life, DoD, ET and OpenArena server bots and rules
---

## Bots

Counter-Strike's bots are [our version of YaPB](https://github.com/NostalgiaHQ/Nostalgia-yapb), Day of Defeat's are [YaPB](https://github.com/yapb/yapb), Quake III Arena's are the game's own, and Half-Life
Deathmatch's are [jk_botti](https://github.com/Bots-United/jk_botti). They fill the server to the number you choose: with **Fill to 6** and 3
people online, 3 bots play, and one leaves each time a person joins. One slot always stays free for the next person.
An empty server has no bots: they come with the first person and leave with the last, unless **Play on an empty
server** is on.

Skill runs from Newbie to Godlike. **Bots' team** applies to bots that join after the change; the other settings apply
at once. The control page counts people and bots apart, for example `3 + 3 bots / 22`.

Counter-Strike's bots spray a picture on a wall or the floor now and then, from a set of their own that players can't pick. Turn off
**Bots allowed to spray** to keep the map clean.

Nostalgia's map pack brings a navigation graph for most of its maps. For a map without one, YaPB downloads one from its
graph database, or makes its own the first time bots play it. Nothing is uploaded.

Quake's bots play every map of the game and of the free demo. They join the smaller team, and a new skill applies to bots
that join after the change. Tournament is one on one, so it has two bots at most: with **Fill to 2**, one waits as an
opponent for whoever comes first and leaves when a second person joins.

Half-Life's bots join the smaller team, and a new skill applies to bots that join after the change. They know the twelve
classic maps. On the seven from the anniversary update they learn their way from the people who play.

Day of Defeat's bots take flags, keep to the server's class limits and know all 22 maps the game comes with. They join
the smaller side, and play all four modes.

Enemy Territory's bots are our own, built into its game library, with five skills. They work on the
map's objectives, and leave as people join.

Tower Defence has no bots: its creatures are the ones to beat. The bot settings of its server stay saved, and count again
when the server goes back to another mode.

OpenArena's bots are the game's own and play all 52 maps. They behave as Quake's do: they join the smaller team, and
Tournament has two at most.

## Game rules

**Rules** (in Docker, under **Manage**) holds friendly fire, the tactical shield, the bomb countdown, team balance, all talk,
flashlight, footsteps, kicking team killers and what dead players may watch, plus:

| Rule | Range |
| --- | --- |
| Round time | 1–9 minutes |
| Freeze time | 0–15 seconds |
| Buy time | 15 seconds to 5 minutes |
| Start money | $800–$16,000 |

New servers use Counter-Strike 1.6's defaults, except for rounds of 2 minutes 30 seconds, 3 seconds of freeze time, 30
seconds to buy, no shield, the bomb countdown, and dead players kept to their own team in first person.

Saving while the server runs changes only what you changed, and nothing restarts. Each rule's tag says when it takes
effect: **now**, **next round**, or for start money **new players**, since players already in a team keep their money.

The shield rule and the bomb countdown need AMX Mod X. Zombie Plague sets flashlight and buy time itself, so those are
locked while it's on. Tower Defence does the same with friendly fire, the bomb countdown, team balance, the round,
freeze and buy times and the start money: it has one side, no rounds and no bomb.
