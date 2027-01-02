---
name: Half-Life Deathmatch
heading: Half-Life deathmatch in your browser
title: Half-Life Deathmatch servers to play in a browser or host
description: Play Half-Life Deathmatch in your browser with nothing to install, or host your own HLDM server for free with Docker or a desktop app.
lead: Crossfire, Stalkyard and the rest, in a browser tab, on servers people run themselves.
playing: hldm
art: hlffa
shots: [halflife-crossfire]
order: 8
---

## Play Half-Life in a browser

Press **Play** on a server and the match opens in this tab. There is nothing to install: about 50 MB of game files come
from the server the first time and stay in your browser, for every map it plays.

The weapons and the maps are Half-Life's own; the HUD is ours, in the suit's amber, with the scoreboard on <kbd>Tab</kbd>.
<kbd>Y</kbd> talks to everyone and <kbd>U</kbd> to your team. Anyone with 5 kills can start a vote kick with <kbd>K</kbd>.

## The modes

### Deathmatch

Everyone against everyone. Weapons and armour lie around the map and come back after a while, so knowing where they are
is half the fight. The map changes at the frag limit or when the time is up.

### Team Deathmatch

The same fight in two teams, soldiers against scientists, and the team's frags count together. Your player model says
which side you are on.

### Instagib

Everyone has the tau cannon, and one hit from it kills. It never runs out, and takes a second to be ready again, so a
missed shot is the other player's chance. In our clients a ring round the crosshair closes as it gets ready. Hold the second trigger to charge it: the shot throws you back, and fired at
the floor it lifts you to ledges no jump reaches. No fall hurts, and there is nothing on the map to pick up.

### Last Man Standing

Short rounds with one life each. Everyone starts with every weapon, full ammunition and full armour, and the last one
alive wins the round. The first to 10 wins takes the match. If you fall you watch the others until the next round, and
so do people who join halfway.

Hiding only helps for so long: after two minutes a radiation leak takes 2 health a second from everyone left, whatever
armour they have. In our clients a lamp for each player glows under the clock and goes out as they fall.

### Capture the Flag

Two teams, blue and red. Take the other team's flag and bring it to your own, which has to be at home, and the first
team with 10 captures wins. If you fall, the flag falls with you: a teammate can take it on, and the other team sends it
home by touching it. Nobody comes for it? Then it goes home after 30 seconds.

In our clients both flags move along a line between the bases under the clock, so you see how close a runner is. **G**
throws the flag to a teammate. It is played on boot_camp, stalkyard and datacore, with the places from AG Mod X.

## Host a Half-Life Deathmatch server

1. Start Nostalgia Game Server [with Docker](/host/#docker) or [as a desktop app](/downloads/).
2. Choose **Add a server** and a Half-Life mode.
3. Press **Start**, then **Play**, or find the server on [the server list](/servers/) once it is listed.

It runs on the game files Counter-Strike's servers use, so with one of those installed there is nothing more to
download. Nineteen maps come with it: the twelve from the original game and seven from its 25th anniversary update.

Under **Manage › Bots**, bots fill the server to the number you choose and leave as people join. Under **Manage ›
Rules** are the frag and time limits, friendly fire, fall damage, whether weapons stay when someone
takes them, and forced respawns. Those a mode has no use for, such as fall damage in Instagib, are off there.
