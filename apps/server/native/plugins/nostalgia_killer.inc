#if defined _nostalgia_killer_included
	#endinput
#endif
#define _nostalgia_killer_included

#include <amxmodx>
#include <fakemeta>
#include "nostalgia_hud.inc"

// What Day of Defeat's web HUD says of who killed you, beside their name: how far away they were, in metres, and the
// health they had left. The game's DeathMsg has neither. The page reads both after that message
// (apps/web/lib/game/dod/state.ts, KILLER_SLOTS).
#define KILLER_METRES 160
#define KILLER_HEALTH 161
// The game's unit is an inch.
#define UNITS_IN_METRE 39.37

// Tells the player a DeathMsg is about, in its own event. Nobody hears of a death by the map or by their own hand.
stock nostalgia_tell_killer(killer, victim)
{
	if (killer == victim || !is_user_connected(killer) || !is_user_connected(victim)) return
	if (is_user_bot(victim) || !nostalgia_web_hud(victim)) return
	new Float:from[3], Float:to[3], Float:health
	pev(killer, pev_origin, from)
	pev(victim, pev_origin, to)
	pev(killer, pev_health, health)
	new msg = nostalgia_hud_message()
	nostalgia_send_slot(victim, msg, KILLER_METRES, floatround(get_distance_f(from, to) / UNITS_IN_METRE))
	nostalgia_send_slot(victim, msg, KILLER_HEALTH, max(0, floatround(health, floatround_ceil)))
}
