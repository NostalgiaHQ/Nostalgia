// The game a plugin is compiled for. native/build.py defines HALFLIFE for Half-Life Deathmatch and DAYOFDEFEAT for Day of
// Defeat, and neither for Counter-Strike, which gets its name here.
#if defined _nostalgia_game_included
	#endinput
#endif
#define _nostalgia_game_included

#if !defined HALFLIFE && !defined DAYOFDEFEAT
	#define COUNTER_STRIKE
#endif
