---
title: Host Quake III Arena
description: Add a Quake III Arena server in Docker or the desktop app, start on the free demo, and bring the full game from Steam or your own copy.
order: 7
search: How to host a Quake III Arena server
---

Nostalgia Server runs Quake III Arena beside Counter-Strike 1.6, [with Docker](/host/#docker) and in the
[desktop app](/host/#desktop), with the same controls.

## Start with the demo

1. Choose **Add a server** and pick a Quake III Arena mode: Free for All, Team Deathmatch,
   Tournament (one on one) or Capture the Flag.
2. Choose **Download the demo** and accept id Software's licence. It is free, about 47 MB, and has four maps:
   `q3dm1`, `q3dm7`, `q3dm17` and `q3tourney2`. None of them is for Capture the Flag, which needs the full game.
3. Press **Start**. In Docker, **Play** then joins from your browser. A listed server has **Play** on
   [the server list](/servers/) too, wherever it runs.

## Add bots

Under **Bots**, turn **Bots** on and choose how many players to fill to and how good they are. They come when someone
joins, and one leaves for each person who comes after. They play on the demo's maps too.
[Bots and game rules](/docs/bots-and-rules/) has the details.

## Get the full game

The full game has 30 maps. You need to own it: Nostalgia can't supply its files. Open the container's or app's settings,
choose **Game files**, then **Get the full game** in Quake III Arena's row.

**From Steam**, about 510 MB, in Docker (the desktop app takes the file from your Steam copy, below):

1. Choose **Use Steam**. A QR code appears.
2. In the Steam app on your phone open **Steam Guard**, scan the code and approve the sign-in.
3. The download starts by itself. Each file is checked against the one id Software released.

Without the app, choose **Use name and password**. Both go to the download tool once and are never saved. The page takes
them only over HTTPS or on the machine itself, because over plain HTTP others on your network could read them.

**From your own copy**: choose **Choose pak0.pk3** and pick the file from the game's `baseq3` folder. Steam, GOG and CD
copies all have it. It is about 479 MB. On Steam for Windows it is in
`C:\Program Files (x86)\Steam\steamapps\common\Quake 3 Arena\baseq3`.

The full game also needs id Software's free 1.32 patch, 31 MB. If your copy lacks it, the page offers it next.

Servers that already run keep the demo until they restart. **Game files** then offers to restart them.

**Already have the folder?** Mount the one that holds `baseq3` (with `pak0.pk3` to `pak8.pk3`) at `/data/quake3`.

## What your players need

Nothing to install: they play in the browser, and the game's files come from your server the first time. With the full
game you choose how, under **Manage › General › Players' game files**:

- **This server sends them.** Players join with one click, and each new one downloads 479 MB from you, once. Choose this
  only if you have the right to share the game with them.
- **Players bring their own copy.** The play page asks for their `pak0.pk3` and keeps it in their browser. Your server
  sends only the small free files.

## When something goes wrong

| Message | What to do |
| --- | --- |
| This Steam account doesn't own Quake III Arena. | Sign in with the account that bought it. |
| Steam didn't accept that name and password. | Use the account name you sign in with, not the name other players see. |
| Steam has seen too many tries. | Wait a while, then try again. |
| It is the demo's pak0.pk3. | Choose the full game's file, about 479 MB. |
| Nostalgia Server can't write to … | The folder is mounted read only. Mount it so that the container can write, or put the files there yourself. |

Quake III Arena servers can be [on Nostalgia's server list](/docs/listing/) like any other, and need the same ports.
