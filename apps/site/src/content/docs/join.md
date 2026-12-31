---
title: Join a server
description: Nostalgia's game client, another Xash3D client, or the browser, and how to connect to a server by its address.
order: 1
search: How to join a CS 1.6, Quake 3, Half-Life, DoD, ET or OpenArena server
---

On [Servers](/servers/), press **Play** on a server and pick how to play:

- **Play on web**, when available, plays it in this browser tab, with nothing to install ([below](#in-the-browser)).
- **Play on downloaded client** opens it in [Nostalgia's game client](/docs/client/), which reaches the server directly.
  It gets the game's files the first time you join and then joins the server, nothing else to set up.

Counter-Strike servers run on [Xash3D FWGS](https://github.com/FWGS/xash3d-fwgs), an open engine for Half-Life games, so any
Xash3D client joins them too. Steam's Counter-Strike 1.6 can't join Xash3D servers.

## With another Xash3D client

You need:

- **A Xash3D FWGS client with CS16Client.** The
  [cs16-client installation guide](https://github.com/FWGS/cs16-client#installation) covers Windows, macOS, Linux and
  Android.
- **Your own Counter-Strike 1.6 game files**: the `valve/` and `cstrike/` folders from a copy you own.

Then connect:

1. Find a server on [Servers](/servers/) and press **Copy** next to its address.
2. Start the game, open the console (the <kbd>~</kbd> key) and type `connect` with the address:

   ```
   connect 203.0.113.7:27015
   ```

On the host's own network, use the host's local address instead, for example `connect 192.168.1.20:27015`. On the
computer running the server, `connect 127.0.0.1:27015` works.

## A server with a password

A server marked **Password** lets in only people who know its password. Press **Enter password** and type it: capital
letters count, and nothing downloads before it is right. If you don't have it, ask the server's host. The browser forgets
it when you close the tab, and Nostalgia's client when you close the app.

In another Xash3D client, type `password` and the server's password in the console before you connect:

```
password "the-password"
connect 203.0.113.7:27015
```

## In the browser

On [Servers](/servers/), **Play › Play on web** opens the game in the tab and joins the server. The first time you join
a server, the browser downloads the game's files, about 100 MB for Counter-Strike and 50 to 60 MB for Quake III Arena's demo, Half-Life or Day of Defeat, 80 to 90 MB for OpenArena, and 247 MB for Enemy Territory, and keeps them for next time. The browser connects directly to the game host over WebTransport. If your browser or network blocks it, try the downloaded client.
If **Play on web** is missing, the host may need an update or may have web play disabled.
Leaving the game takes you back to the server list.

A server hosted with Docker also has a **Play** button on its control page that opens the game in a browser tab and
joins it.
