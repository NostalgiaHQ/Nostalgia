// Chat lines from Nostalgia Server's plugins, written with Counter-Strike's colour codes (^1 to ^4). A plugin compiled
// for Half-Life Deathmatch or Day of Defeat (HALFLIFE, DAYOFDEFEAT, native/build.py) sends them without: neither game's
// chat has the codes.
#if defined _nostalgia_chat_included
	#endinput
#endif
#define _nostalgia_chat_included

#include <amxmodx>
#include "nostalgia_game.inc"

// Takes a chat line's colour codes out. AMX Mod X would send them to Half-Life as they are. Half-Life's client also
// reads the line as a format, so a percent sign, in a player's name say, becomes a space.
stock nostalgia_plain_chat(line[])
{
	new kept = 0
	for (new i = 0; line[i]; i++) {
		if (line[i] >= 1 && line[i] <= 4)
			continue
		line[kept++] = line[i] == '%' ? ' ' : line[i]
	}
	line[kept] = 0
}

// A line in a player's chat, or everyone's for 0.
stock nostalgia_chat(id, const text[], any:...)
{
	new line[192]
	vformat(line, charsmax(line), text, 3)
#if defined COUNTER_STRIKE
	client_print_color(id, print_team_default, "%s", line)
#else
	nostalgia_plain_chat(line)
	client_print(id, print_chat, "%s", line)
#endif
}
