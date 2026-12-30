#if defined _nostalgia_hud_included
	#endinput
#endif
#define _nostalgia_hud_included

#include <amxmodx>

// The web client sets "_hud" "web" in its userinfo: it draws the mode's HUD and menus itself. Keys starting with "_"
// stay on the server.
stock bool:nostalgia_web_hud(id)
{
	new value[8]
	get_user_info(id, "_hud", value, charsmax(value))
	return bool:equal(value, "web")
}

// The message the numbers below go in: Counter-Strike's and Half-Life's StatusValue, a slot and a short. Day of Defeat's
// is one byte, the health of the player aimed at, so our build of its library has a message of the same shape for its web
// HUD (regamedll-dod.patch).
stock nostalgia_hud_message()
{
#if defined DAYOFDEFEAT
	return get_user_msgid("NosStatus")
#else
	return get_user_msgid("StatusValue")
#endif
}

// A number for the web HUD: slots from 8 up, which CS clients ignore. The message reads it as a short.
// Sent as Zombie Plague's bridge sends its own, where plugins that hook the message (register_message) see it too.
stock nostalgia_send_slot(id, msg, slot, value)
{
	emessage_begin(MSG_ONE, msg, _, id)
	ewrite_byte(slot)
	ewrite_short(value)
	emessage_end()
}
