// Team Deathmatch for Day of Defeat, Nostalgia Server's own. Nothing on the map to take or hold: a side scores a point for
// each enemy it kills, the dead are back within seconds, and the map ends at the kill limit.
//
// The game does the work. Its wave of reinforcements comes after the shortest time it knows: three seconds from when the
// first of them has fallen and lain a second, so within seven at most. Its own entities count the points and end the map,
// so its scoreboard, its log and every kind of client have them. Our web client draws the limit beside them
// (apps/web/lib/game/dod/state.ts).
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <hamsandwich>
#include "nostalgia_hud.inc"

#define ALLIES 1
#define AXIS 2

#define TASK_TELL 4700
#define TELL_SECONDS 1.0
#define SLOT_KILL_LIMIT 162

// What a map has to take, hold, carry or win a round by, and the cameras that show a round won.
new const OBJECTIVES[][] = {
	"dod_control_point", "dod_control_point_master", "dod_capture_area", "dod_object", "dod_object_goal", "dod_point_relay",
	"dod_round_timer", "dod_score_ent", "dod_camera"
}
// The map's own word on its armies, their lives and how long their waves take.
new const ARMIES[] = "info_doddetect"

// The game's entity that gives each side a point, and the one that ends the map.
new g_Point[AXIS + 1], g_End
new g_Score[AXIS + 1], bool:g_Over
new g_Limit
// The limit each player's web HUD knows, or -1.
new g_Told[MAX_PLAYERS + 1] = { -1, ... }

public plugin_init()
{
	register_plugin("Team Deathmatch", "1.0", "Nostalgia Server")
	g_Limit = register_cvar("nostalgia_kill_limit", "100")
	RegisterHam(Ham_Killed, "player", "killed", 1)
	register_event("TeamScore", "scored", "a")
	register_event("ResetHUD", "reset_hud", "b")
	register_message(SVC_INTERMISSION, "map_over")
	clear_map()
	quick_waves()
	for (new side = ALLIES; side <= AXIS; side++)
		g_Point[side] = point_for(side)
	g_End = create_entity("game_end")
	if (g_End) DispatchSpawn(g_End)
	set_task(TELL_SECONDS, "tell", TASK_TELL, _, _, "b")
	server_print("[Nostalgia] Team Deathmatch ready")
}

clear_map()
{
	for (new i = 0; i < sizeof(OBJECTIVES); i++) {
		new entity
		while ((entity = find_ent_by_class(0, OBJECTIVES[i])))
			remove_entity(entity)
	}
}

// A factor of nothing leaves the shortest wave there is. The game reads it as a round starts.
quick_waves()
{
	new entity, bool:found
	while ((entity = find_ent_by_class(entity, ARMIES))) {
		quick(entity)
		found = true
	}
	if (found || !(entity = create_entity(ARMIES))) return
	// A map without a word on its armies gets the game's usual ones.
	quick(entity)
	DispatchSpawn(entity)
}

quick(entity)
{
	DispatchKeyValue(entity, "detect_allies_respawnfactor", "0")
	DispatchKeyValue(entity, "detect_axis_respawnfactor", "0")
}

point_for(side)
{
	new entity = create_entity("dod_score_ent")
	if (!entity) return 0
	DispatchKeyValue(entity, "score_points", "1")
	DispatchSpawn(entity)
	set_pev(entity, pev_team, side)
	return entity
}

public client_disconnected(id)
{
	g_Told[id] = -1
}

// What a player still loading was sent is lost, so it goes out again once they are in (nostalgia_admin.sma).
public reset_hud(id)
{
	g_Told[id] = -1
}

public killed(victim, killer)
{
	if (g_Over || killer == victim || !is_user_connected(killer)) return
	new side = pev(killer, pev_team)
	if (side != ALLIES && side != AXIS || side == pev(victim, pev_team) || !g_Point[side]) return
	ExecuteHam(Ham_Use, g_Point[side], 0, 0, USE_ON, 1.0)
}

// The game says a side's points as they change, and all of them to one who joins.
public scored()
{
	new side = read_data(1)
	if (side != ALLIES && side != AXIS) return
	g_Score[side] = read_data(2)
	new limit = get_pcvar_num(g_Limit)
	// Not from inside the game's message.
	if (!g_Over && limit > 0 && g_Score[side] >= limit) set_task(0.1, "win")
}

public win()
{
	if (g_Over || !g_End) return
	g_Over = true
	ExecuteHam(Ham_Use, g_End, 0, 0, USE_ON, 1.0)
}

// Time ends a map too.
public map_over()
{
	g_Over = true
}

public tell()
{
	new limit = get_pcvar_num(g_Limit), msg = nostalgia_hud_message()
	// A host can lower the limit under what a side has.
	if (!g_Over && limit > 0 && max(g_Score[ALLIES], g_Score[AXIS]) >= limit) win()
	for (new id = 1; id <= MaxClients; id++) {
		if (g_Told[id] == limit || !is_user_connected(id) || is_user_bot(id) || !nostalgia_web_hud(id)) continue
		g_Told[id] = limit
		nostalgia_send_slot(id, msg, SLOT_KILL_LIMIT, limit)
	}
}
