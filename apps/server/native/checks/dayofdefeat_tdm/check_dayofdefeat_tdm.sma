// Team Deathmatch on a Day of Defeat server: a map with nothing to take, a point for each enemy killed and none for a team
// mate, the dead back within seconds, the limit told to the web HUD, and a map that ends at it. It has the plugins of a new
// server, so it also checks that the announcer stays out of one, and that who dies hears of their killer without it.
#define DAYOFDEFEAT
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <hamsandwich>
#include "check.inc"
#include "check_dod_player.inc"
#include "nostalgia_hud.inc"

#define ANN 0
#define BEN 1
#define MATE 2
#define SLOT_KILL_LIMIT 162
#define SLOT_KILLER_METRES 160
#define SLOT_KILLER_HEALTH 161
#define UNITS_IN_METRE 39.37
#define LIMIT 3
#define TASK_IN 100
#define TASK_BACK 101
// The fall, a second on the ground, and the game's shortest wave. Its usual one for so few would take three more.
#define BACK_SECONDS 7.5

new const NAMES[][] = { "Ann", "Ben", "Mate" }
new const TEAMS[] = { DOD_ALLIES, DOD_AXIS, DOD_ALLIES }
new const CLASSES[][] = { "", "cls_garand", "cls_k98" }
new const TAKEN[][] = {
	"dod_control_point", "dod_control_point_master", "dod_capture_area", "dod_object", "dod_object_goal", "dod_round_timer"
}

enum { QUIET, MAP, TOLD, FIRST, KILLER, BACK, OWN, SELF, LIVE, END }
new const CHECKS[][] = {
	"a new dod server has no announcer",
	"team deathmatch leaves nothing to take on the map",
	"team deathmatch tells the web HUD its kill limit",
	"an enemy killed is a point for the side",
	"who dies is told how far their killer was, and their health",
	"the dead are back within seconds",
	"a team mate killed is no point",
	"a player's own death is no point",
	"team deathmatch follows a new limit at once",
	"team deathmatch ends the map at the kill limit"
}

new g_Players[3], g_Score[3], g_Told = -1, g_Metres = -1, g_Health = -1, g_Far, Float:g_DiedAt, g_Tries, bool:g_Over

public plugin_init()
{
	register_plugin("Check: day of defeat tdm", "1.0", "Nostalgia Server")
	for (new i = 0; i < sizeof(CHECKS); i++)
		check_expect(CHECKS[i])
	register_event("TeamScore", "scored", "a")
	register_message(nostalgia_hud_message(), "told")
	register_message(SVC_INTERMISSION, "over")
	register_forward(FM_StartFrame, "on_frame")
	set_task(1.0, "start")
}

public start()
{
	check_int(CHECKS[QUIET], is_plugin_loaded("Ultimate Sounds"), INVALID_PLUGIN_ID)
	new left
	for (new i = 0; i < sizeof(TAKEN); i++)
		if (find_ent_by_class(0, TAKEN[i])) left++
	check_int(CHECKS[MAP], left, 0)
	for (new i = 0; i < sizeof(NAMES); i++) {
		g_Players[i] = dod_connect(NAMES[i])
		set_user_info(g_Players[i], "_hud", "web")
	}
	set_task(0.5, "people")
}

public people()
{
	for (new i = 0; i < sizeof(NAMES); i++) {
		dod_join(g_Players[i], TEAMS[i], CLASSES[TEAMS[i]])
		// The plugin tells people only.
		set_pev(g_Players[i], pev_flags, pev(g_Players[i], pev_flags) & ~FL_FAKECLIENT)
	}
	wait_for_all("first_kill")
}

// Goes on once all three play. The game itself brings them in, so this waits for its round and its wave.
wait_for_all(const next[])
{
	g_Tries = 0
	set_task(0.25, "all_in", TASK_IN, next, strlen(next) + 1, "b")
}

public all_in(const next[], task)
{
	new in
	for (new i = 0; i < sizeof(NAMES); i++)
		in += is_user_alive(g_Players[i])
	if (in < sizeof(NAMES) && ++g_Tries < 120) return
	remove_task(task)
	// The round's first moments, in which nobody moves, are over.
	set_task(1.0, next)
}

public first_kill()
{
	check_int(CHECKS[TOLD], g_Told, LIMIT)
	new Float:ann[3], Float:ben[3]
	pev(g_Players[ANN], pev_origin, ann)
	pev(g_Players[BEN], pev_origin, ben)
	g_Far = floatround(get_distance_f(ann, ben) / UNITS_IN_METRE)
	set_pev(g_Players[ANN], pev_health, 42.0)
	kill(ANN, BEN)
	g_DiedAt = get_gametime()
	set_task(0.1, "first_point")
}

public first_point()
{
	if (g_Score[DOD_ALLIES] == 1 && !g_Score[DOD_AXIS]) check_pass(CHECKS[FIRST])
	else check_fail(CHECKS[FIRST], "Allies %d, Axis %d", g_Score[DOD_ALLIES], g_Score[DOD_AXIS])
	if (g_Far > 0 && g_Metres == g_Far && g_Health == 42) check_pass(CHECKS[KILLER])
	else check_fail(CHECKS[KILLER], "told %d metres and %d health, not %d and 42", g_Metres, g_Health, g_Far)
	g_Tries = 0
	set_task(0.1, "back", TASK_BACK, _, _, "b")
}

public back(task)
{
	new Float:away = get_gametime() - g_DiedAt
	if (!is_user_alive(g_Players[BEN]) && away < 20.0) return
	remove_task(task)
	if (away <= BACK_SECONDS) check_pass(CHECKS[BACK])
	else check_fail(CHECKS[BACK], "it took %f seconds", away)
	set_cvar_num("mp_friendlyfire", 1)
	kill(ANN, MATE)
	set_task(0.1, "no_point")
}

public no_point()
{
	check_int(CHECKS[OWN], g_Score[DOD_ALLIES], 1)
	kill(BEN, BEN)
	set_task(0.1, "still_none")
}

public still_none()
{
	check_int(CHECKS[SELF], g_Score[DOD_ALLIES] * 10 + g_Score[DOD_AXIS], 10)
	set_cvar_num("nostalgia_kill_limit", 2)
	set_task(1.5, "new_limit")
}

public new_limit()
{
	if (g_Told == 2 && !g_Over) check_pass(CHECKS[LIVE])
	else check_fail(CHECKS[LIVE], "told %d, over %d", g_Told, g_Over)
	if (!is_user_alive(g_Players[BEN])) dod_spawn(g_Players[BEN])
	kill(ANN, BEN)
	set_task(0.5, "ended")
}

public ended()
{
	if (g_Over && g_Score[DOD_ALLIES] == 2) check_pass(CHECKS[END])
	else check_fail(CHECKS[END], "over %d at %d", g_Over, g_Score[DOD_ALLIES])
}

kill(killer, victim)
{
	new from = g_Players[killer]
	ExecuteHamB(Ham_TakeDamage, g_Players[victim], from, from, 900.0, DMG_BULLET)
}

public scored()
{
	new side = read_data(1)
	if (side == DOD_ALLIES || side == DOD_AXIS) g_Score[side] = read_data(2)
}

public told(msg, dest, id)
{
	new slot = get_msg_arg_int(1), value = get_msg_arg_int(2)
	if (id == g_Players[ANN] && slot == SLOT_KILL_LIMIT) g_Told = value
	if (id != g_Players[BEN]) return
	if (slot == SLOT_KILLER_METRES) g_Metres = value
	if (slot == SLOT_KILLER_HEALTH) g_Health = value
}

public over()
{
	g_Over = true
}

public on_frame()
{
	for (new i = 0; i < sizeof(g_Players); i++)
		if (g_Players[i] && is_user_connected(g_Players[i])) dod_think(g_Players[i])
}
