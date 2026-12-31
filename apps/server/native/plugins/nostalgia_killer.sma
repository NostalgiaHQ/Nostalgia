// Tells who dies on a Day of Defeat server how far away their killer was, in metres, and the health the killer had left.
// The game's DeathMsg has neither. Our web HUD reads both after that message, beside the killer's name
// (apps/web/lib/game/dod/state.ts, KILLER_SLOTS). Every server runs it, whichever plugins its host chose.
#include <amxmodx>
#include <fakemeta>
#include "nostalgia_hud.inc"

#define KILLER_METRES 160
#define KILLER_HEALTH 161
// The game's unit is an inch.
#define UNITS_IN_METRE 39.37

public plugin_init()
{
	register_plugin("Nostalgia killer", "1.0", "Nostalgia Server")
	register_event("DeathMsg", "tell_killer", "a", "1>0")
}

// Nobody hears of a death by the map or by their own hand.
public tell_killer()
{
	new killer = read_data(1), victim = read_data(2)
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
