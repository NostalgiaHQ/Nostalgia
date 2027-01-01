// The server command our bots (native/yapb.py) use to do in a game mode what its players do with menus and commands:
// nostalgia_bot <player> <verb> [arguments]. Each mode has its own verbs. AMX Mod X doesn't see a bot's own console
// commands, so the bot library writes this to the server's console, which players can't reach. The bots look for the
// console variable nostalgia_bot_api first, so they write nothing on servers without it.
#if defined _nostalgia_bot_command_included
	#endinput
#endif
#define _nostalgia_bot_command_included

#include <amxmodx>

stock nostalgia_bot_command(const handler[])
{
	register_cvar("nostalgia_bot_api", "1")
	register_srvcmd("nostalgia_bot", handler)
}

// The bot this command is for, with its verb; 0 when it names no bot in the game. The arguments start at 3.
stock nostalgia_bot_read(verb[], length)
{
	new player[4]
	read_argv(1, player, charsmax(player))
	read_argv(2, verb, length)
	new id = str_to_num(player)
	return id >= 1 && id <= 32 && is_user_connected(id) && is_user_bot(id) ? id : 0
}
