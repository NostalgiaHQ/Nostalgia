# Features

Everything Nostalgia does, in more detail. The [README](../README.md#features) picks out the highlights; the site's
[docs](https://nostalgia-games-server.download/docs/) cover hosting and playing step by step.

- [A real Counter-Strike 1.6 server](#a-real-counter-strike-16-server)
- [The control page](#the-control-page)
- [Several servers in one container](#several-servers-in-one-container)
- [Game modes](#game-modes)
- [Quake III Arena](#quake-iii-arena)
- [Half-Life Deathmatch](#half-life-deathmatch)
- [Day of Defeat](#day-of-defeat)
- [Wolfenstein: Enemy Territory](#wolfenstein-enemy-territory)
- [OpenArena](#openarena)
- [Plugins](#plugins)
- [Bots and game rules](#bots-and-game-rules)
- [Maps](#maps)
- [Admins without Steam](#admins-without-steam)
- [Play in the browser](#play-in-the-browser)
- [Nostalgia's game client](#nostalgias-game-client)
- [Nostalgia's HUD](#nostalgias-hud)
- [Private, local or listed](#private-local-or-listed)
- [Updates](#updates)
- [Free, no account, and offline](#free-no-account-and-offline)

## A real Counter-Strike 1.6 server

- [Xash3D FWGS](https://github.com/FWGS/xash3d-fwgs), an open engine for Half-Life games, with ReGameDLL, Metamod-P
  and AMX Mod X 1.10, built for Linux x64, Windows x64 and Apple Silicon.
- **In Docker** on a home server or a small VPS ([Host with Docker](../README.md#host-with-docker)), or as a
  **desktop app** on Windows, macOS and Linux ([Nostalgia Server app](server-app.md)).
- **Game data from Steam without an account**: the Docker image downloads Valve's files anonymously (about 800 MB),
  or uses a Half-Life folder you already have. Nostalgia ships none of Valve's files.
- Tested in CI on Linux and Windows with a real server, bots and AMX Mod X's in-server checks.

## The control page

One page for everything, in Docker (a web page on port 8080) and in the desktop app (its window):

- **The server**, over its game mode's picture: start and stop; the map, changed live for everyone; players, uptime
  and the next map; and **Change mode**, from pictures of the modes.
- **Players**: who's on, their score and role; give a role, move to a team, kick or ban from each player's menu.
- **Chat**: what players write in the game, emoticons included, and a field to answer them all as the server.
- **Console**: the live console, with any server command.
- **Maps**: the map rotation, in order, with minutes for each map, and an **Auto-rotate** switch.
- **Rules** and **Bots**: each change says when it applies.
- **Plugins**: a switch for each plugin and game mode, and a cog for the ones with settings.
- **Admins** and **General**: who runs the server; its name, starting map, players and network, and a **password** for a
  match among people you choose: only those who type it can join, in any of the six games.
- **Play**: the game in a browser tab, after choosing a name, spray, crosshair and graphics.

It fits a phone as well as a desktop. Under **Appearance** you choose the mode's picture, or dark or light with a
pattern of the mode's own symbols, and how see-through the panels are.

## Several servers in one container

- Up to **8 servers** in one container, say a Classic, a War3FT and a Zombie Plague one, side by side in the page's
  dock. Click one, or use the arrow keys, to see and manage it.
- **Add a server** picks its mode, name, port and players, and starts its rules, bots and maps from the mode's
  defaults or copies them from a server you have.
- The page checks each port as you type and offers the next free one; **Network**, in the container's settings,
  gives the compose lines for every server you have.
- The servers share the game data and the version check, and keep their own settings, maps, plugins, admins and
  console.
- Servers that were running when the container stopped start again with it.

## Game modes

One switch each, and one at a time: turning one on turns the others off. A listed server's mode shows on
[Nostalgia's server list](https://nostalgia-games-server.download/servers/), which can show one mode at a time.

- **Zombie Plague 5.0.8**: zombies turn the humans they hit into zombies, with zombie and human classes, ammo packs and
  extra items (<kbd>M</kbd>). **All seven** modes (mostly infection, now and then multiple infection, swarm, nemesis,
  survivor, plague or armageddon), or **Infection only**.
- **Warcraft 3 Frozen Throne**: eight races, XP for kills and objectives, skills, an ultimate and a shop
  (`/war3menu`), with the ultimate on the middle mouse button, the race's action on H, its shops in the buy
  screen (B, then 9 or 0) or on `-` and `=`, and a race picker of portraits. **Quick** XP (level 10 in about 120 kills, kept until you leave) or **Saved** XP (kept between maps
  and visits for 31 days), a **Double** XP rate, and a start level of 0, 3 or 5.
- **CSDM**: deathmatch with no rounds and no bomb; back a second after dying, briefly protected, with the guns you
  chose. Press **B** in Nostalgia or use `/guns` in the regular game to change weapons. Free for all or teams.
- **GunGame**: climb a ladder of 23 weapons, 1, 2 or 3 kills a gun; a knife kill steals a level, and one on the last
  level wins. Free for all or teams.
- **Tower Defence**: everyone together against 100 waves of creatures on their way from a portal to your crystal. Shoot
  them, and between waves build turrets with a tablet (<kbd>N</kbd>): gun, cannon, frost, coil,
  rail gun and flamethrower, each with ten levels you can tell apart. Every 15 waves a crate with a gun or grenades comes
  down by parachute. Six maps of our own, up to 16 players, and a song for waves and one for bosses.

Zombie Plague's `zm_` maps, GunGame's `gg_` maps and Tower Defence's `td_` maps show only on a server running that mode,
and a new server of the mode starts on them. Tower Defence plays on no others.

## Quake III Arena

Docker and the desktop app run Quake III Arena servers beside the Counter-Strike ones, on
[ioquake3](https://github.com/ioquake/ioq3).

- **Free for All**, **Team Deathmatch**, **Tournament** (one on one, the winner stays) and **Capture the Flag**, with
  the map rotation and the frag, time and capture limits on the control page.
- **Bots that make room**: the game's own, set up as [Counter-Strike's](#bots-and-game-rules) are, on the demo's maps too.
  They keep the teams even, and chat only to organise their own team. In Tournament one waits as your opponent until a second person joins.
- **The free demo** with one button: 47 MB from a public copy of id Software's server, with four maps.
- **The full game**, if you own it: from Steam, signed in with a QR code or a name and password that are never saved, or
  your own `pak0.pk3`. Each file is checked against the one id released, and id's free patch is added when it is missing.
- **In the browser** or in Nostalgia's game client, with nothing to install. With the full game you choose whether the server sends players its files or
  they bring their own copy.

[How to host it](https://nostalgia-games-server.download/docs/quake3/), step by step.

## Half-Life Deathmatch

Docker and the desktop app run Half-Life servers beside the others, on the same Xash3D engine as Counter-Strike with
the game library built from [hlsdk-portable](https://github.com/FWGS/hlsdk-portable).

- **Deathmatch**, **Team Deathmatch**, **Instagib**, **Last Man Standing** and **Capture the Flag**, with the map rotation and the frag and time limits on the control page.
- **A crosshair you can see**: each weapon's own shape in solid lines, or one cross, dot or circle for them all, in a colour
  and size of the player's choice, set before joining or in the Esc menu.
- **Instagib** is one hit from the tau cannon. It never runs dry and is ready again after a second, which a ring round the
  crosshair counts; a charged shot is a jump, blasts and falls hurt no one, and the map holds nothing to take.
- **Last Man Standing** is short rounds of one life. Everyone starts with every weapon and full armour, the dead watch, and
  the last one alive wins the round; 10 wins take the match. After two minutes a radiation leak takes 2 health a second
  from everyone left, so hiding doesn't hold up the next round. A row of lamps under the clock shows who is still in it.
- **Capture the Flag** is two teams, blue and red, on boot_camp, stalkyard and datacore, with the rules and places of
  [AG Mod X](https://github.com/rtxa/agmodx) and a flag of our own. A dropped flag goes home after 30 seconds, and 10 captures
  win. Both flags move along a line between the bases under the clock, and G throws the one you carry.
- **No download of its own**: Half-Life's files are part of the game data Counter-Strike uses.
- **In the browser** or in Nostalgia's game client, with our HUD in the suit's amber: health, armour and ammo as dials,
  the weapons you carry with the wheel's choice, the clock and the frags to win, chat, kill feed and scoreboard.
- **Admins, vote kick and Ultimate Sounds** on every server, with a welcome message and a high ping kicker to switch on.
  Anyone with 5 kills can start a vote kick, and the whole server votes.
- **Bots that make room**: [jk_botti](https://github.com/Bots-United/jk_botti) bots, set up as
  [Counter-Strike's](#bots-and-game-rules) are. They know the twelve classic maps, keep the teams even, and stay out of the chat.
- The other plugins are Counter-Strike's only.

## Day of Defeat

Docker and the desktop app run Day of Defeat 1.3 servers beside the others, on the same Xash3D engine with the game
library built from [ReGameDLL_DOD](https://github.com/whamemer/ReGameDLL_DOD).

- **Objectives** is the game itself: flags to hold on most maps, and guns to blow up, papers to steal or a bridge to take on
  the others, on the 22 maps the game comes with.
- **Team Deathmatch** has no flags and a quick way back: the first side to 100 kills wins the map.
- **Snipers Only** closes every class but the snipers.
- **Realism** has no crosshair, no radar and no kill feed. Friendly fire is on, most soldiers carry a rifle, and the
  screen stays black from a fall to the next wave.
- **The game's files from Steam**, with no account: about 1 GB, in a folder of their own.
- **In the browser** or in Nostalgia's game client, with our own HUD: the flags between the two scores, the side and class
  menus, the calls to your side, chat and scoreboard.
- **A radar that turns with you**, round or square, over a map of ours drawn from the game's as an army map on paper. A
  flag that is off it keeps its sign on the rim, in its owner's colour, with a tip towards it. <kbd>L</kbd> brings the
  radar closer or further, and <kbd>M</kbd> opens the whole map.
- **Bots that make room**: YaPB's, set up as [Counter-Strike's](#bots-and-game-rules) are. They take flags and play all four modes.
- **Rules**: the time and kill limits, friendly fire, even teams, what the dead may watch, and how many of each class a
  side may have.
- **Admins and vote kick** on every server, with a welcome message, a high ping kicker and Ultimate Sounds to switch on.

## Wolfenstein: Enemy Territory

Docker and the desktop app run Enemy Territory servers beside the others, on
[our build](https://github.com/NostalgiaHQ/Nostalgia-etlegacy) of [ET: Legacy](https://github.com/etlegacy/etlegacy).

- **Objective** is the game itself: one team attacks and the other holds, until the map's last objective is done or the time
  is up, on the six maps the game comes with and our own:
  [Šiauliai](https://github.com/NostalgiaHQ/nostalgia-maps/tree/main/sources/et-siauliai), from Sundial Square past the
  cathedral to Resurrection Square.
- **The whole game, free**, with one button: about 276 MB, straight from Splash Damage, once you accept its licence.
- **Bots that make room**: our own, built into the game library, with five skills. You set how many players the server fills to.
- **Rules**: the time limit (each map has its own unless you set one), the warm-up, friendly fire, even teams, players'
  votes, and how many rocket launchers, mortars, machine guns and flamethrowers a team may carry.
- **A rotation that waits for the match**: the map changes when the match under way is over. It goes by the clock only when nobody is playing.
- **Admins** with roles, invite codes and a menu in the game on <kbd>~</kbd>, as in the other games.
- **In the browser**, with our own HUD: a round map, the match's clock with your side's next reinforcements, your
  fireteam with their faces and health, and a mark on whoever calls for a medic or ammunition.
- **Joining in four steps**: the side, the class, the weapon and the starting place, picked with the mouse or a digit each.
- **Every key in one list**, before the game and in the Esc menu, by the names your keyboard has for them.
- **The rest of the game in our own menus**: the large map with the objectives, the scores, the voice calls, fireteams,
  votes, and the match's end with everyone's awards, weapons and skills.
- **On Nostalgia's server list** like the others. Players with [ET: Legacy](https://www.etlegacy.com/) can join its address
  too, as the [server app's guide](server-app.md#who-can-join) says.

## Plugins

| Plugin | Default | What it does |
| --- | --- | --- |
| Ultimate Sounds | On, off in Day of Defeat | Announces round starts, kill streaks and last-player moments |
| StatsX | On | Round totals, team scores, best score and most damage; `/rank`, `/top15`, `/me` and more |
| Vote kick | On | A dead player with 5 kills asks their team to vote a teammate off for 5 minutes |
| Grenade drops | On except in CSDM | <kbd>G</kbd> drops the grenade in hand for someone else; the dead drop all of theirs |
| Admins | On | Owners, admins and moderators with a menu in the game ([below](#admins-without-steam)) |
| Welcome message | Off | Greets people in chat when they join |
| High ping kicker | Off | Warns players above a ping limit (150, 200 or 300 ms), and kicks them after 30 seconds |

Each switch saves at once and applies at the next start. The plugin list is in
[the site's docs](https://nostalgia-games-server.download/docs/plugins/), and how they're built in
[apps/server/README.md](../apps/server/README.md#amx-mod-x).

## Bots and game rules

- **Bots that make room**: [YaPB](https://github.com/yapb/yapb) bots fill the server to the number you choose and
  leave one at a time as people join, always keeping a slot free. An empty server has none unless **Play on an empty
  server** is on.
- **Skill** from Newbie to Godlike, and the **team** bots join. The control page counts people and bots apart
  (`3 + 3 bots / 22`).
- **Sprays of their own**: Counter-Strike's bots spray one of six Nostalgia pictures on a wall or the floor now and then, which
  players can't pick. **Bots allowed to spray** turns that off.
- Tower Defence has none: everyone plays against its creatures.
- Nostalgia's map pack brings a navigation graph for most of its maps; YaPB downloads one for others.
- **Game rules without config files**: friendly fire, the tactical shield, the bomb countdown, team balance, all talk,
  flashlight, footsteps, kicking team killers and idle players, and what dead players may watch; round time (1–9
  minutes), freeze time (0–15 seconds), buy time (15 seconds to 5 minutes) and start money ($800–$16,000).
- Saving on a running server changes only what you changed, and nothing restarts. Each rule says when it takes
  effect: **now**, **next round** or **new players**.

## Maps

- The 25 stock maps, plus **Nostalgia's map pack**
  ([nostalgia-maps](https://github.com/NostalgiaHQ/nostalgia-maps)): community maps such as `de_mirage`, `de_alps`
  and `cs_rio`, our own `de_nostalgia`, `de_siauliai` and `aim_siauliai`, and the game modes' own.
- **Map rotation**: add, remove and reorder maps, with 1 to 180 minutes each.
- **Fast map downloads**: a player missing a map gets it over HTTP from the server's game port in seconds, instead of
  the engine's own transfer at about 35 KB/s.
- 18 sharper skies of our own, for players in the browser and in our game client. A server's own sky still wins.
- Our own pictures of every stock and map pack map, on Nostalgia's server list and the loading screen.

## OpenArena

Docker and the desktop app run [OpenArena](https://openarena.ws/) servers beside the others, on ioquake3 with
[our build](https://github.com/NostalgiaHQ/Nostalgia-openarena) of the game's code.

- **Free for All**, **Tournament** (one against one), **Team Deathmatch**, **Capture the Flag** and **Elimination**, where
  every round starts with all the weapons and nobody comes back before it ends.
- **The whole game, free**, with one button: about 308 MB, with 52 maps. It is free software, with no licence to accept.
- **Bots that make room**: the game's own, set up as [Counter-Strike's](#bots-and-game-rules) are. Tournament has two at most.
- **Rules**: the frag, time and capture limits, and the rounds to win in Elimination.
- **In the browser** or in Nostalgia's game client: choose one of 14 characters, then play with our own HUD for each mode.
- **Small downloads**: about 80 MB once, then up to 11 MB for each map you haven't played.
- **Admins, invite codes and a menu in the game**, as on Quake III Arena servers.
- **On Nostalgia's server list** like the others. OpenArena's own program can't join, as the servers run a changed version
  of the game.

## Admins without Steam

- Three roles: **moderators** slap, slay, move, kick, ban for up to a day and start map votes; **admins** also change
  the map, restart the round, add bots and make moderators; **owners** also make admins.
- **Become the owner** under **Admins**: create an invite code, then type `/admin` and the code in the game's
  chat.
- In the game, <kbd>~</kbd> or <kbd>F2</kbd> opens the admin menu, and a hint shows admins the keys while they are dead
  or spectating. Every action is announced in chat, and no one can act on another
  admin.
- Quake III Arena and OpenArena servers have the same roles, invite codes and menu; a map vote there is on one map, yes or no.
- Enemy Territory servers have them too, with the menu in the game's own look.
- No Steam accounts: browser players are known by a secret of their own for each server, kept only as a hash; desktop
  players sign in by name and password.

## Play in the browser

- **Play** on the control page opens the game in a browser tab and joins the server, with nothing to install.
- On [Nostalgia's server list](https://nostalgia-games-server.download/servers/), **Play › Play on web** connects directly to hosts
  with web play ready. Each listed host sets up WebTransport and rotates its own certificate automatically.
- The first join downloads the game's files (100 to 150 MB); the browser keeps them for next time.
- A profile for each player on the computer: name, avatar, spray, crosshair, mouse and graphics presets
  (Recommended, Performance, Best graphics or your own). In Day of Defeat, **Turbo FPS** gives many more frames in big
  views for a plainer picture; it's off unless you turn it on or pick Performance.
- On the site, the Esc menu's **Copy invite link** gives a link that joins the same server.

## Nostalgia's game client

A desktop app for Windows, macOS and Linux that plays every server on Nostalgia's server list, Counter-Strike 1.6, Quake III
Arena, Half-Life, Day of Defeat, Enemy Territory and OpenArena ([guide](client-app.md)):

- **Counter-Strike's and Half-Life's files from Steam**: Half-Life in your Steam library, or a download with no Steam account (about
  600 MB), then Nostalgia's map pack, the first time you join one of their servers.
- **Day of Defeat's files** in the same way, about 1 GB in a folder of their own, the first time you join one of its servers.
- **Nothing to install for Quake III Arena, Enemy Territory and OpenArena**: each server sends the files its game needs, kept for
  next time.
- **Who's playing?**: a profile for each player on the computer, with their name, avatar, spray, crosshair, controls,
  graphics and admin password, and settings of their own for Quake III Arena, Enemy Territory and OpenArena.
- **Servers**: every game in one list with each server's ping and players, a search, a filter by game or mode, and pins
  that keep a server at the top.
- **nostalgia:// links**: **Play › Play on downloaded client** on the site opens the server in the client.
- Each Counter-Strike server's own sounds, models and maps are fetched before the join, so the game loads everything from your
  computer.

## Nostalgia's HUD

Every way of playing Counter-Strike (the browser, the control page's Play and the game client) shows Nostalgia's own
screens over the game, on any server:

- A broadcast-style HUD: health, armour, money, the round clock and the score.
- A **radar** that turns with you, over a picture of the map from above, with the bomb, its carrier and your
  teammates. Large, medium or small, square or round with a compass ring: pick it in the settings or the Esc menu.
- The **bomb**: planting and defusing as its keypad, and a sticker when it's too late.
- The **scoreboard**, team and skin picker, **buy screen** and plugin menus.
- The kill feed, radio, kill streaks, round results and chat.
- **Emoticons** in the chat: `:)` or `:bomb:` shows as a picture, and typing `:` offers them. Every mode has its own set
  of 14, in the other games too. Players can turn them off.
- Each game mode's own: Zombie Plague's infection meter, ammo packs and night vision; Warcraft 3's race emblem filling
  with XP, its level, items and ultimate; GunGame's level card; CSDM's gun bar at each spawn;
  Tower Defence's waves ahead, lives, turrets and supply crate, and the map from above to build on.
- An **Esc menu** under glass, the match going on behind it: Resume, Full screen and Leave server.
- Waiting for a seat on a full server, and our own loading screen with the map's picture.

## Private, local or listed

- **This computer only**, **your network** (LAN), or **the internet**: the desktop app has a switch for it; Docker
  publishes the ports you choose.
- A server that players can reach from the internet is listed on [nostalgia-games-server.download](https://nostalgia-games-server.download/servers/) and in
  Xash3D's own internet server list. The site checks it over TCP before listing it, again every 3 minutes, and drops
  it when it stops.
- The control page says whether it's listed, or what to fix (the port to forward, another program on it).
- `NOSTALGIA_LISTED=0` keeps a Docker server off both lists, and `NOSTALGIA_REGISTRY=0` off Nostalgia's only.
- No limits by address: browser players share the host’s local bridge, so many can play from one address.

## Updates

- Nostalgia Server and Nostalgia's game client check GitHub for a new release at start and every 6 hours.
- The bell (in the server) or the version (in the client) opens **Updates**: whether a newer release is out, how to
  install it, and what each release brought.
- Nothing updates itself. Docker updates with `docker compose pull && docker compose up -d`; the desktop apps offer
  their system's installer. Settings, admins and game files stay.

## Free, no account, and offline

- Free to host and to play, with no account anywhere: not on the site, not in the apps, not with Steam.
- Everything a server needs is in its container or the app: it keeps running on a LAN or offline.
- Nostalgia's server list shows each server's name, map, players and address, and nothing about the players on it.
