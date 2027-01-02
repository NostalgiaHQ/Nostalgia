---
title: Get on Nostalgia's server list
description: How a server joins the list on Servers, what the list checks, and what each message on the control page means.
order: 3
search: How to list your CS 1.6 server publicly
---

A server shows up on [Servers](/servers/) while it's online, set to be listed, and reachable from the internet.
Nothing to sign up for.

## How it works

1. **Turn on listing.** In the desktop app choose **General › Who can join › Internet, listed publicly**. The Docker image
   lists by default; `NOSTALGIA_LISTED=0` turns it off.
2. **The server registers when it comes online.** It sends the game port, shared services port and browser
   certificate fingerprints. The registry takes the host's IPv4 address from the connection.
3. **The list checks it.** It asks for the game's status on TCP 27023 by default. Allow UDP on the same
   number for browsers and UDP on each game port for native players. A successful status check only verifies TCP.
4. **It stays checked.** The list checks every listed server every 3 minutes. After two failed checks a server leaves
   the list; when it stops, the server takes itself off straight away.

The control page shows how it went under the server's address: **On Nostalgia's server list**, or what to fix.

## What the messages mean

| Message | What to do |
| --- | --- |
| Not reachable from the internet at … | Forward TCP and UDP 27023 at the router and allow both through the firewall. Publish both in Docker. |
| Port … answered, but not as a Nostalgia Server. | Another program is on that TCP port, or the router forwards it to another computer. |
| TCP port … is in use, so Nostalgia's server list can't check this server. | Another program on this computer uses the TCP port. Close it, or change `NOSTALGIA_SERVICES_PORT` and forward the new port. Until then, players' games download a map's files from the server slowly. |
| Can't reach Nostalgia's server list right now | This computer couldn't reach nostalgia-games-server.download. The server tries again by itself. |
| One address can list 8 servers. | Stop listing one of the others first. |

If your router's WAN address differs from your public IP, your provider uses carrier-grade NAT, and nothing from the
internet can reach you; a small VPS works instead. The list takes IPv4 addresses, which every client can join.

## Only for people you choose

For a clan match or a game with friends, set **Manage › General › Password**. Players then type it to join, in the
browser, in Nostalgia's client and in any other. You can set, change or remove it while the server runs. If you change it,
players who are on may have to type the new one when the map changes.

The server stays on the list, marked **Password**; **Who can join** still decides whether it is listed. The list gets the
mark, never the password, and an invite link doesn't carry it either: give it to your players yourself.

It keeps strangers from joining. It isn't encryption: the games send it as plain text, so don't use a password you have
anywhere else.

## Finding a server

[Servers](/servers/) lists the busiest servers first. Click **Server**, **Mode**, **Map** or **Players** to sort,
and click again to reverse the order. On a phone, use **Sort**. Hover over a flag, focus it with the keyboard or tap
it to see where the server is hosted. A globe means the location is unknown.

The badge under the server name shows the [game mode](/docs/plugins/). Use the **Mode** filter to pick Classic,
Zombie Plague, Warcraft 3, CSDM, GunGame or Tower Defence, or a mode of another game. A server from a newer release than
the site shows as **Other mode** until the site knows its mode. The page's address keeps the mode and the sort, so you
can share the list as you see it. Each server shows a small picture of its map: our own renders of the 25 stock maps
and Nostalgia's map pack, or the map's name for any other. The same picture fills the play page's loading screen.

## What's public

The list shows each server's name, map, player and bot counts, slots, game mode, address, country and Nostalgia version,
and whether it has a password.
Nothing about the players on it.

To stay off Nostalgia's server list but keep Xash3D's own server list, set `NOSTALGIA_REGISTRY=0`.
