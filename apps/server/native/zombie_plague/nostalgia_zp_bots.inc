// Nostalgia Server: bots which play Zombie Plague for themselves (nostalgia_zp.sma). GPL-3.0-or-later.
// zp508.patch has the release ask this before it decides something for a bot.
#if defined _nostalgia_zp_bots_included
	#endinput
#endif
#define _nostalgia_zp_bots_included

// Whether this player is a bot which chooses its zombie class and leaps for itself.
native nostalgia_zp_bot_plays(id)
