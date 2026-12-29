// Capture the Flag (nostalgia_ctf.sma) on a real map: the teams and where they start, taking, losing, returning and
// capturing a flag, every way one is let go of, and how a match ends. Four fake clients play it, moved to where they
// are needed; it follows the numbers the mode sends the web HUD.
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "check.inc"

// What the web HUD is told (nostalgia_ctf.sma): the scores, then each flag's state, carrier, seconds and place.
#define SLOT_FIRST 148
#define SLOTS 10
enum { BLUE_SCORE, RED_SCORE, BLUE_FLAG, RED_FLAG = 6 }
enum { STATE, CARRIER, SECONDS, PLACE }
enum { HOME, CARRIED, DROPPED }

// The first two ask for a team, the others get one.
enum { ALPHA, BRAVO, CHARLIE, DELTA }
new const NAMES[][] = { "Alpha", "Bravo", "Charlie", "Delta" }
#define STEP_SECONDS 0.7

enum {
	RUN, LIMIT, STARTS, EVEN, OWN_START, COLOURS, KEEPS, STEALS, FOLLOWS, STEAL_POINT, PLACED, NEEDS_OWN, FALLS, CARRIER_POINT, COUNTS, RETURNS,
	RETURN_POINT, CAPTURES, CAPTURE_POINTS, TEAM_POINT, THROWS, ARMED, ALONE, PIT, WATCHER, MINE, ENDS
}
new const CHECKS[][] = {
	"capture the flag runs",
	"the web HUD is told the capture limit, and the game ends no match by it",
	"every start is a team's",
	"the teams are even",
	"players start at their own team's places",
	"players wear their team's colour",
	"a player can't take their own flag",
	"a player takes the other team's flag",
	"the flag follows its carrier",
	"taking a flag from its home scores a point",
	"the web HUD is told where the flag is",
	"nobody captures while their own flag is away",
	"a flag falls where its carrier dies",
	"killing a carrier scores a point more",
	"the web HUD is told how long the flag lies there",
	"a teammate's touch sends a flag home",
	"sending a flag home scores a point",
	"bringing a flag home captures it",
	"a capture scores four points",
	"a capture scores the teammates a point",
	"the drop command throws the flag",
	"who throws the flag keeps their weapon",
	"a flag nobody touches goes home by itself",
	"a flag goes home at once when the map kills its carrier",
	"a flag falls when its carrier starts to watch",
	"an ordinary drop still drops a weapon",
	"the last capture ends the match"
}

new g_Players[4], g_Slot[SLOTS], g_Step, g_Before, g_Mate, g_MateBefore, bool:g_Over
new Float:g_BlueHome[3], Float:g_RedHome[3]

public plugin_init()
{
	register_plugin("Check: halflife capture the flag", "1.0", "Nostalgia Server")
	for (new i = 0; i < sizeof(CHECKS); i++)
		check_expect(CHECKS[i])
	register_message(get_user_msgid("StatusValue"), "on_number")
	register_message(SVC_INTERMISSION, "on_end")
	register_forward(FM_StartFrame, "on_frame")
	set_task(1.0, "look_at_starts")
	set_task(1.2, "join", _, _, _, "a", sizeof(NAMES))
	set_task(8.0, "next", _, _, _, "b")
}

public look_at_starts()
{
	check_int(CHECKS[RUN], is_plugin_loaded("Capture the Flag") >= 0, 1)
	new told[8]
	engfunc(EngFunc_InfoKeyValue, engfunc(EngFunc_GetInfoKeyBuffer, 0), "mp_fraglimit", told, charsmax(told))
	if (equal(told, "10") && get_cvar_num("mp_fraglimit") == 0 && get_cvar_num("nostalgia_capture_limit") == 10) check_pass(CHECKS[LIMIT])
	else check_fail(CHECKS[LIMIT], "told ^"%s^", the game's is %d, ours is %d", told, get_cvar_num("mp_fraglimit"), get_cvar_num("nostalgia_capture_limit"))
	new start, name[16], blue, red, others
	while ((start = find_ent_by_class(start, "info_player_deathmatch"))) {
		pev(start, pev_netname, name, charsmax(name))
		if (equal(name, "blue")) blue++
		else if (equal(name, "red")) red++
		else others++
	}
	if (blue > 5 && red > 5 && !others) check_pass(CHECKS[STARTS])
	else check_fail(CHECKS[STARTS], "%d blue, %d red, %d of no team", blue, red, others)
}

// One at a time, as players come: AMX Mod X counts a fake client as connected only a frame later.
public join()
{
	static which
	bring_in(which, which == ALPHA ? "blue" : which == BRAVO ? "red" : "gordon")
	which++
}

bring_in(which, const model[])
{
	new id = engfunc(EngFunc_CreateFakeClient, NAMES[which]), reject[128]
	if (!id) return
	dllfunc(DLLFunc_ClientConnect, id, NAMES[which], "127.0.0.1", reject, charsmax(reject))
	set_user_info(id, "model", model)
	// Alpha stands in for a web player.
	if (which == ALPHA) set_user_info(id, "_hud", "web")
	dllfunc(DLLFunc_ClientPutInServer, id)
	// The game clears the mark of a fake client, and AMX Mod X counts one at its next change.
	set_pev(id, pev_flags, pev(id, pev_flags) | FL_FAKECLIENT)
	set_user_info(id, "bottomcolor", "30")
	g_Players[which] = id
}

public on_number(msg, dest, id)
{
	new slot = get_msg_arg_int(1) - SLOT_FIRST
	if (id == g_Players[ALPHA] && slot >= 0 && slot < SLOTS) g_Slot[slot] = get_msg_arg_int(2)
}

public on_end()
{
	g_Over = true
}

// One step's checks, then what the next one checks. A player touches a flag as they next move.
public next()
{
	new alpha = g_Players[ALPHA], bravo = g_Players[BRAVO]
	switch (g_Step++) {
		case 0: {
			change_task_to_steps()
			check_teams()
			find_homes()
			g_Before = get_user_frags(alpha)
			put(alpha, g_BlueHome)
		}
		case 1: {
			check_int(CHECKS[KEEPS], g_Slot[BLUE_FLAG + STATE] == HOME && get_user_frags(alpha) == g_Before, 1)
			put(alpha, g_RedHome)
		}
		case 2: {
			check_int(CHECKS[STEALS], g_Slot[RED_FLAG + STATE] == CARRIED && g_Slot[RED_FLAG + CARRIER] == alpha, 1)
			check_int(CHECKS[FOLLOWS], pev(flag_of(1), pev_movetype) == MOVETYPE_FOLLOW && pev(flag_of(1), pev_aiment) == alpha, 1)
			check_int(CHECKS[STEAL_POINT], get_user_frags(alpha), g_Before + 1)
			// Bravo takes theirs meanwhile, and Alpha comes home to an empty place.
			put(bravo, g_BlueHome)
		}
		case 3: put(bravo, g_RedHome)
		case 4: put(alpha, g_BlueHome)
		case 5: {
			check_int(CHECKS[PLACED], g_Slot[RED_FLAG + PLACE] < 5 && g_Slot[BLUE_FLAG + PLACE] > 95, 1)
			check_int(CHECKS[NEEDS_OWN], g_Slot[BLUE_SCORE] == 0 && g_Slot[RED_FLAG + STATE] == CARRIED && g_Slot[BLUE_FLAG + STATE] == CARRIED, 1)
			g_Before = get_user_frags(alpha)
			ExecuteHamB(Ham_TakeDamage, bravo, alpha, alpha, 500.0, DMG_BULLET | DMG_NEVERGIB)
		}
		case 6: {
			check_int(CHECKS[FALLS], g_Slot[BLUE_FLAG + STATE], DROPPED)
			check_int(CHECKS[CARRIER_POINT], get_user_frags(alpha), g_Before + 2)
			check_int(CHECKS[COUNTS], g_Slot[BLUE_FLAG + SECONDS] > 20 && g_Slot[BLUE_FLAG + SECONDS] <= 30, 1)
			g_Before = get_user_frags(alpha)
			new Float:at[3]
			pev(flag_of(0), pev_origin, at)
			at[2] += 37.0
			put(alpha, at)
		}
		case 7: {
			check_int(CHECKS[RETURNS], g_Slot[BLUE_FLAG + STATE], HOME)
			check_int(CHECKS[RETURN_POINT], get_user_frags(alpha), g_Before + 1)
			g_Mate = team_of(g_Players[CHARLIE]) == 0 ? g_Players[CHARLIE] : g_Players[DELTA]
			g_MateBefore = get_user_frags(g_Mate)
			g_Before = get_user_frags(alpha)
			back_to_life(bravo)
		}
		case 8: put(alpha, g_BlueHome)
		case 9: {
			check_int(CHECKS[CAPTURES], g_Slot[BLUE_SCORE] == 1 && g_Slot[RED_FLAG + STATE] == HOME, 1)
			check_int(CHECKS[CAPTURE_POINTS], get_user_frags(alpha), g_Before + 4)
			check_int(CHECKS[TEAM_POINT], get_user_frags(g_Mate), g_MateBefore + 1)
			// Looked at three steps after the throw, 2.1 seconds: well after this and the mode's own tick.
			set_cvar_num("nostalgia_flag_return", 1)
		}
		case 10: put(alpha, g_RedHome)
		case 11: {
			g_Before = pev(alpha, pev_weapons)
			put_away(alpha)
			amxclient_cmd(alpha, "drop")
			check_int(CHECKS[THROWS], g_Slot[RED_FLAG + STATE], DROPPED)
			check_int(CHECKS[ARMED], pev(alpha, pev_weapons), g_Before)
			put_away(alpha)
		}
		case 12: {
			// By its name: without one, AMX Mod X gives the game no word at all, which only a real client's drop may lack.
			amxclient_cmd(alpha, "drop", "weapon_9mmhandgun")
			check_int(CHECKS[MINE], pev(alpha, pev_weapons) != g_Before, 1)
		}
		case 14: {
			check_int(CHECKS[ALONE], g_Slot[RED_FLAG + STATE], HOME)
			set_cvar_num("nostalgia_flag_return", 30)
		}
		case 15: put(alpha, g_RedHome)
		case 16: {
			new pit = create_entity("trigger_hurt")
			g_Before = g_Slot[RED_FLAG + STATE]
			ExecuteHamB(Ham_TakeDamage, alpha, pit, pit, 500.0, DMG_GENERIC)
			check_int(CHECKS[PIT], g_Before == CARRIED && g_Slot[RED_FLAG + STATE] == HOME, 1)
			remove_entity(pit)
		}
		case 17: back_to_life(alpha)
		case 18: put(alpha, g_RedHome)
		case 19: {
			g_Before = g_Slot[RED_FLAG + STATE]
			amxclient_cmd(alpha, "spectate")
		}
		case 20: {
			if (g_Before == CARRIED && g_Slot[RED_FLAG + STATE] == DROPPED) check_pass(CHECKS[WATCHER])
			else check_fail(CHECKS[WATCHER], "the flag was %d, then %d; the player's life is %d", g_Before, g_Slot[RED_FLAG + STATE], is_user_alive(alpha))
			set_cvar_num("nostalgia_capture_limit", 2)
			put(g_Mate, g_RedHome)
			new Float:at[3]
			pev(flag_of(1), pev_origin, at)
			at[2] += 37.0
			put(g_Mate, at)
		}
		case 21: {
			g_Before = g_Over
			put(g_Mate, g_BlueHome)
		}
		case 23: check_int(CHECKS[ENDS], !g_Before && g_Over && g_Slot[BLUE_SCORE] == 2, 1)
	}
}

change_task_to_steps()
{
	remove_task()
	set_task(STEP_SECONDS, "next", _, _, _, "b")
}

check_teams()
{
	new count[2], astray, plain
	for (new i = 0; i < sizeof(g_Players); i++) {
		new id = g_Players[i], team = team_of(id), colour[8]
		if (team >= 0) count[team]++
		if (start_near(id) != team) astray++
		get_user_info(id, "topcolor", colour, charsmax(colour))
		if (!equal(colour, team ? "0" : "160")) plain++
	}
	if (count[0] == 2 && count[1] == 2 && team_of(g_Players[ALPHA]) == 0 && team_of(g_Players[BRAVO]) == 1) check_pass(CHECKS[EVEN])
	else check_fail(CHECKS[EVEN], "%d blue, %d red", count[0], count[1])
	check_int(CHECKS[OWN_START], astray, 0)
	check_int(CHECKS[COLOURS], plain, 0)
}

// The team of the start nearest to a player.
start_near(id)
{
	new start, team = -1, name[16], Float:nearest = 99999.0
	while ((start = find_ent_by_class(start, "info_player_deathmatch"))) {
		new Float:far = entity_range(id, start)
		if (far >= nearest) continue
		nearest = far
		pev(start, pev_netname, name, charsmax(name))
		team = equal(name, "red") ? 1 : 0
	}
	return team
}

find_homes()
{
	pev(flag_of(0), pev_origin, g_BlueHome)
	pev(flag_of(1), pev_origin, g_RedHome)
	g_BlueHome[2] += 37.0
	g_RedHome[2] += 37.0
}

flag_of(team)
{
	new flag
	while ((flag = find_ent_by_class(flag, "nostalgia_flag")))
		if (pev(flag, pev_skin) == team) return flag
	return 0
}

team_of(id)
{
	new name[16]
	get_ent_data_string(id, "CBasePlayer", "m_szTeamName", name, charsmax(name))
	return equal(name, "blue") ? 0 : equal(name, "red") ? 1 : -1
}

put(id, const Float:at[3])
{
	engfunc(EngFunc_SetOrigin, id, at)
	set_pev(id, pev_velocity, NULL_VECTOR)
}

// Away from both flags, where a thrown one lies alone.
put_away(id)
{
	new start = find_ent_by_class(-1, "info_player_deathmatch"), Float:at[3]
	pev(start, pev_origin, at)
	put(id, at)
}

back_to_life(id)
{
	ExecuteHamB(Ham_Spawn, id)
}

public on_frame()
{
	new Float:frame, Float:angles[3]
	global_get(glb_frametime, frame)
	for (new i = 0; i < sizeof(g_Players); i++) {
		if (!g_Players[i] || !is_user_connected(g_Players[i])) continue
		set_pev(g_Players[i], pev_fixangle, 0)
		engfunc(EngFunc_RunPlayerMove, g_Players[i], angles, 0.0, 0.0, 0.0, 0, 0, clamp(floatround(frame * 1000.0), 1, 100))
	}
}
