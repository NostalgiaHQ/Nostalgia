// Capture the Flag for Half-Life Deathmatch. Two teams, blue and red: take the other team's flag and bring it to your
// own, which has to be at home. A dropped flag goes home once a teammate of it touches it, or by itself after a while.
//
// Made from AG Mod X's Capture the Flag (agmodx_ctf.sma), Copyright (C) rtxA, https://github.com/rtxa/agmodx at 03c94cc.
// The rules, the points, the places on each map (ctf/places) and the announcer's lines (ctf/sounds) are AG Mod X's.
// Changed for Nostalgia Server in December 2026: it runs without the rest of AG Mod X, has a flag model of its own,
// puts players in their teams before their first spawn, and sends our web client numbers to draw the flags from.
//
// This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
// License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
// version. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied
// warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See ctf/LICENSE.txt for the whole licence.
//
// The game ends a team match by its teams' kills, so the captures that win are a variable of this plugin's.
// Our web client draws the flags itself (apps/web/lib/game/halflife/flags.ts). Other clients get the game's HUD text.
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "nostalgia_hud.inc"

#define TASK_TICK 4700
#define TASK_HELLO 4800
#define TICK_SECONDS 0.2

enum { BLUE, RED }
enum { HOME, CARRIED, DROPPED }

#define POINTS_CAPTURE 4
#define POINTS_TEAM_CAPTURE 1
#define POINTS_STEAL 1
#define POINTS_RETURN 1
#define POINTS_CARRIER 1
#define POINTS_DEFEND 1
// How near their flag an enemy has to be killed for it to count as defending it.
#define DEFEND_RANGE 192.0
// A flag that has just come home, or was just let go of, can't be taken for this long.
#define HOME_SECONDS 1.0
#define THROW_SECONDS 0.5
#define THROW_SPEED 400

// StatusValue slots for the web HUD: both scores, then four for each flag.
#define SLOT_SCORE 148
#define SLOT_FLAG 150
enum { TOLD_STATE, TOLD_CARRIER, TOLD_SECONDS, TOLD_PLACE, TOLD }

// The teams by the names the game has them under (mp_teamlist, games/hldm/modes.ts), and their colours on a player.
new const TEAMS[][] = { "blue", "red" }
new const COLOURS[][] = { "160", "0" }

new const FLAG[] = "nostalgia_flag"
new const MODEL[] = "models/nostalgia/flag.mdl"
// The model's sequences and bodies (native/flag/standard.ts). Its skins are the teams.
enum { STANDS, ON_BACK, LIES }
enum { WITH_FOOT, NO_FOOT }

// ctf/sounds. Said to whoever took a flag, to their team, to the team that lost it, and to those who only watch.
new const YOU_HAVE[] = "youhaveflag"
new const TEAM_HAS[] = "teamhaveflag"
new const ENEMY_HAS[] = "enemyhaveflag"
new const STOLEN[][] = { "blueflagstolen", "redflagstolen" }
new const RETURNED[][] = { "blueflagreturned", "redflagreturned" }
new const SCORES[][] = { "bluescores", "redscores" }

new g_Flag[2], g_Base[2], Float:g_Home[2][3], Float:g_Yaw[2]
new g_State[2], g_Carrier[2], Float:g_BackAt[2], Float:g_TouchAt[2]
new g_Score[2], g_Told[2][TOLD]
new bool:g_Ready, bool:g_Ended
new g_Limit, g_ReturnAfter, g_Sync
new g_MsgStatusValue, g_MsgScoreInfo, g_MsgTeamScore

public plugin_precache()
{
	precache_model(MODEL)
	say_ready(YOU_HAVE)
	say_ready(TEAM_HAS)
	say_ready(ENEMY_HAS)
	for (new team = BLUE; team <= RED; team++) {
		say_ready(STOLEN[team])
		say_ready(RETURNED[team])
		say_ready(SCORES[team])
	}
}

say_ready(const line[])
{
	precache_sound(fmt("nostalgia/ctf/%s.wav", line))
}

public plugin_init()
{
	register_plugin("Capture the Flag", "1.0", "rtxA, Nostalgia Server")
	// The captures that win the match, 0 for no limit, and the seconds a dropped flag lies before it goes home.
	g_Limit = register_cvar("nostalgia_capture_limit", "10")
	g_ReturnAfter = register_cvar("nostalgia_flag_return", "30")
	g_MsgStatusValue = get_user_msgid("StatusValue")
	g_MsgScoreInfo = get_user_msgid("ScoreInfo")
	g_MsgTeamScore = get_user_msgid("TeamScore")
	g_Sync = CreateHudSyncObj()
	if (!read_places()) {
		// Nothing says it is ready, so the server's page tells the host.
		new map[32]
		get_mapname(map, charsmax(map))
		log_amx("Capture the Flag has no places for flags on %s.", map)
		return
	}
	g_Ready = true
	RegisterHam(Ham_Spawn, "player", "spawning")
	RegisterHam(Ham_Killed, "player", "killed")
	register_touch(FLAG, "player", "touched")
	register_clcmd("drop", "wants_to_drop")
	register_clcmd("dropflag", "wants_to_drop_flag")
	register_event("ResetHUD", "reset_hud", "b")
	register_message(SVC_INTERMISSION, "match_over")
	for (new team = BLUE; team <= RED; team++) {
		make_master(team)
		make_flag(team)
	}
	set_task(TICK_SECONDS, "tick", TASK_TICK, _, _, "b")
	server_print("[Nostalgia] Capture the Flag ready")
}

// ---- The map ----

// The map's flags, each team's starts and some things to take, a line each: a class, its place and its angles.
bool:read_places()
{
	new file[128], map[32], bool:found[2], line[160]
	get_mapname(map, charsmax(map))
	get_localinfo("amxx_datadir", file, charsmax(file))
	add(file, charsmax(file), fmt("/ctf/%s.ctf", map))
	new handle = fopen(file, "rt")
	if (!handle) return false
	// Only the teams' own starts are used.
	new start
	while ((start = find_ent_by_class(start, "info_player_deathmatch"))) set_pev(start, pev_flags, pev(start, pev_flags) | FL_KILLME)
	while (fgets(handle, line, charsmax(line))) {
		new class[32], part[7][16], Float:at[3], Float:angles[3]
		if (parse(line, class, charsmax(class), part[0], 15, part[1], 15, part[2], 15, part[3], 15, part[4], 15, part[5], 15) < 7) continue
		for (new i = 0; i < 3; i++) {
			at[i] = str_to_float(part[i])
			angles[i] = str_to_float(part[i + 3])
		}
		if (equal(class, "item_flag_team", 14)) {
			new team = class[14] == '2' ? RED : BLUE
			g_Home[team] = at
			g_Yaw[team] = angles[1]
			found[team] = true
			continue
		}
		new bool:starts = bool:equal(class, "info_player_team", 16)
		new entity = create_entity(starts ? "info_player_deathmatch" : class)
		if (!entity) {
			log_amx("Capture the Flag knows no %s, in %s.", class, file)
			continue
		}
		if (starts) DispatchKeyValue(entity, "master", TEAMS[class[16] == '2' ? RED : BLUE])
		engfunc(EngFunc_SetOrigin, entity, at)
		set_pev(entity, pev_angles, angles)
		DispatchSpawn(entity)
	}
	fclose(handle)
	return found[BLUE] && found[RED]
}

// The game's own way to keep a start for one team: a start names a master, which knows the team by its number.
make_master(team)
{
	new master = create_entity("game_team_master")
	if (!master) return
	DispatchKeyValue(master, "targetname", TEAMS[team])
	DispatchKeyValue(master, "teamindex", team == RED ? "1" : "0")
	DispatchSpawn(master)
}

make_flag(team)
{
	new flag = make_standard(team)
	set_pev(flag, pev_classname, FLAG)
	engfunc(EngFunc_SetOrigin, flag, g_Home[team])
	drop_to_floor(flag)
	pev(flag, pev_origin, g_Home[team])
	g_Flag[team] = flag
	// What is left at home while the flag is away, so everyone still finds the place.
	new base = make_standard(team)
	set_ent_rendering(base, kRenderFxNone, 0, 0, 0, kRenderTransTexture, 60)
	engfunc(EngFunc_SetOrigin, base, g_Home[team])
	g_Base[team] = base
	send_home(team)
}

make_standard(team)
{
	new entity = create_entity("info_target")
	engfunc(EngFunc_SetModel, entity, MODEL)
	set_pev(entity, pev_skin, team)
	set_pev(entity, pev_sequence, STANDS)
	set_pev(entity, pev_framerate, 1.0)
	new Float:angles[3]
	angles[1] = g_Yaw[team]
	set_pev(entity, pev_angles, angles)
	return entity
}

// ---- Players and their teams ----

// The game puts a player in a team only after their first spawn, which would then find no start to use. It keeps the
// team a player's model names, so the model is set first.
public spawning(id)
{
	new name[16]
	get_ent_data_string(id, "CBasePlayer", "m_szTeamName", name, charsmax(name))
	if (!name[0]) {
		new team, model[32]
		get_user_info(id, "model", model, charsmax(model))
		if (!is_team(model, team)) team = smaller_team(id)
		set_user_info(id, "model", TEAMS[team])
		set_ent_data_string(id, "CBasePlayer", "m_szTeamName", TEAMS[team])
	}
	wear_colours(id)
}

public client_infochanged(id)
{
	if (g_Ready && is_user_connected(id)) wear_colours(id)
}

bool:is_team(const name[], &team)
{
	for (new i = BLUE; i <= RED; i++) {
		if (!equali(name, TEAMS[i])) continue
		team = i
		return true
	}
	return false
}

// -1 for one who watches.
team_of(id)
{
	new name[16], team
	get_ent_data_string(id, "CBasePlayer", "m_szTeamName", name, charsmax(name))
	return is_team(name, team) ? team : -1
}

smaller_team(id)
{
	new count[2]
	for (new other = 1; other <= MaxClients; other++) {
		if (other == id || !is_user_connected(other)) continue
		new team = team_of(other)
		if (team >= 0) count[team]++
	}
	if (count[BLUE] == count[RED]) return random(2)
	return count[BLUE] < count[RED] ? BLUE : RED
}

// No player model of the game's is called after a team. Our client draws a suit that takes these colours for them
// (apps/web's halflife/suits.ts); others draw the game's plain one, which takes none.
wear_colours(id)
{
	new team = team_of(id)
	if (team < 0) return
	wear(id, "topcolor", COLOURS[team])
	wear(id, "bottomcolor", COLOURS[team])
}

wear(id, const key[], const colour[])
{
	new worn[8]
	get_user_info(id, key, worn, charsmax(worn))
	if (!equal(worn, colour)) set_user_info(id, key, colour)
}

public client_putinserver(id)
{
	if (g_Ready && !is_user_bot(id)) set_task(4.0, "hello", TASK_HELLO + id)
}

public client_disconnected(id)
{
	remove_task(TASK_HELLO + id)
	new team = carried_by(id)
	if (team >= 0) let_go(team, false)
}

public hello(task)
{
	new id = task - TASK_HELLO
	if (!is_user_connected(id)) return
	new team = team_of(id)
	if (team >= 0) client_print(id, print_chat, "Capture the Flag: you are on the %s team. Bring the %s flag to your own.", TEAMS[team], TEAMS[!team])
	tell_scoreboards()
}

public reset_hud(id)
{
	tell(id)
}

// ---- The flags ----

// The team whose flag a player carries, or -1.
carried_by(id)
{
	for (new team = BLUE; team <= RED; team++)
		if (g_State[team] == CARRIED && g_Carrier[team] == id) return team
	return -1
}

public touched(flag, id)
{
	new flagOf = flag == g_Flag[RED] ? RED : BLUE
	if (g_Ended || g_State[flagOf] == CARRIED || get_gametime() < g_TouchAt[flagOf]) return
	if (!is_user_alive(id) || pev(id, pev_iuser1)) return
	new team = team_of(id)
	if (team < 0) return
	if (team != flagOf) take(flagOf, id)
	else if (g_State[flagOf] == DROPPED) bring_back(flagOf, id)
	else if (carried_by(id) >= 0) capture(team, id)
}

take(flagOf, id)
{
	if (g_State[flagOf] == HOME) add_points(id, POINTS_STEAL)
	new flag = g_Flag[flagOf]
	g_State[flagOf] = CARRIED
	g_Carrier[flagOf] = id
	set_pev(flag, pev_solid, SOLID_NOT)
	set_pev(flag, pev_velocity, NULL_VECTOR)
	set_pev(flag, pev_movetype, MOVETYPE_FOLLOW)
	set_pev(flag, pev_aiment, id)
	set_pev(flag, pev_sequence, ON_BACK)
	set_pev(flag, pev_body, NO_FOOT)
	show_base(flagOf, true)
	tell_everyone()
	new name[MAX_NAME_LENGTH]
	get_user_name(id, name, charsmax(name))
	show("%s has the %s flag", name, TEAMS[flagOf])
	for (new other = 1; other <= MaxClients; other++) {
		if (!is_user_connected(other)) continue
		new team = team_of(other)
		say(other, other == id ? YOU_HAVE : team == flagOf ? ENEMY_HAS : team < 0 ? STOLEN[flagOf] : TEAM_HAS)
	}
}

bring_back(flagOf, id)
{
	add_points(id, POINTS_RETURN)
	came_home(flagOf)
}

came_home(flagOf)
{
	send_home(flagOf)
	tell_everyone()
	show("The %s flag is home again", TEAMS[flagOf])
	say_all(RETURNED[flagOf])
}

capture(team, id)
{
	g_Score[team]++
	send_home(!team)
	add_points(id, POINTS_CAPTURE)
	for (new other = 1; other <= MaxClients; other++)
		if (other != id && is_user_connected(other) && team_of(other) == team) add_points(other, POINTS_TEAM_CAPTURE)
	tell_everyone()
	tell_scoreboards()
	new name[MAX_NAME_LENGTH]
	get_user_name(id, name, charsmax(name))
	show("%s captured the %s flag^nBlue %d, red %d", name, TEAMS[!team], g_Score[BLUE], g_Score[RED])
	say_all(SCORES[team])
	new limit = get_pcvar_num(g_Limit)
	if (limit > 0 && g_Score[team] >= limit) end_match()
}

send_home(flagOf)
{
	new flag = g_Flag[flagOf], Float:angles[3]
	angles[1] = g_Yaw[flagOf]
	g_State[flagOf] = HOME
	g_Carrier[flagOf] = 0
	g_TouchAt[flagOf] = get_gametime() + HOME_SECONDS
	set_pev(flag, pev_aiment, 0)
	set_pev(flag, pev_movetype, MOVETYPE_NONE)
	set_pev(flag, pev_velocity, NULL_VECTOR)
	set_pev(flag, pev_angles, angles)
	set_pev(flag, pev_sequence, STANDS)
	set_pev(flag, pev_body, WITH_FOOT)
	set_pev(flag, pev_solid, SOLID_TRIGGER)
	engfunc(EngFunc_SetSize, flag, Float:{ -16.0, -16.0, 0.0 }, Float:{ 16.0, 16.0, 72.0 })
	engfunc(EngFunc_SetOrigin, flag, g_Home[flagOf])
	show_base(flagOf, false)
}

show_base(flagOf, bool:on)
{
	new effects = pev(g_Base[flagOf], pev_effects)
	set_pev(g_Base[flagOf], pev_effects, on ? effects & ~EF_NODRAW : effects | EF_NODRAW)
}

// Falls from the carrier's place, or flies where they look when they let go of it themselves.
let_go(flagOf, bool:thrown)
{
	new flag = g_Flag[flagOf], id = g_Carrier[flagOf], Float:at[3], Float:velocity[3], Float:angles[3]
	pev(id, pev_origin, at)
	pev(id, pev_v_angle, angles)
	angles[0] = 0.0
	angles[2] = 0.0
	if (thrown) velocity_by_aim(id, THROW_SPEED, velocity)
	new after = get_pcvar_num(g_ReturnAfter)
	g_State[flagOf] = DROPPED
	g_Carrier[flagOf] = 0
	g_BackAt[flagOf] = get_gametime() + float(after)
	g_TouchAt[flagOf] = get_gametime() + THROW_SECONDS
	set_pev(flag, pev_aiment, 0)
	set_pev(flag, pev_movetype, MOVETYPE_TOSS)
	set_pev(flag, pev_flags, pev(flag, pev_flags) & ~FL_ONGROUND)
	set_pev(flag, pev_sequence, LIES)
	set_pev(flag, pev_body, WITH_FOOT)
	set_pev(flag, pev_angles, angles)
	set_pev(flag, pev_solid, SOLID_TRIGGER)
	// A point while it flies: with a size it would hang on the walls beside its carrier.
	engfunc(EngFunc_SetSize, flag, NULL_VECTOR, NULL_VECTOR)
	engfunc(EngFunc_SetOrigin, flag, at)
	set_pev(flag, pev_velocity, velocity)
	tell_everyone()
	show("The %s flag is on the ground", TEAMS[flagOf])
}

public wants_to_drop(id)
{
	return throw_flag(id) ? PLUGIN_HANDLED : PLUGIN_CONTINUE
}

public wants_to_drop_flag(id)
{
	throw_flag(id)
	return PLUGIN_HANDLED
}

bool:throw_flag(id)
{
	new flagOf = carried_by(id)
	if (flagOf < 0) return false
	let_go(flagOf, true)
	return true
}

public killed(id, killer)
{
	new flagOf = carried_by(id)
	new team = team_of(id), bool:enemy = killer >= 1 && killer <= MaxClients && killer != id && team_of(killer) == 1 - team
	if (flagOf < 0) {
		if (enemy && team >= 0 && g_State[!team] != CARRIED && entity_range(id, g_Flag[!team]) < DEFEND_RANGE) add_points(killer, POINTS_DEFEND)
		return
	}
	if (enemy) add_points(killer, POINTS_CARRIER)
	new by[32]
	if (pev_valid(killer)) pev(killer, pev_classname, by, charsmax(by))
	// A part of the map that kills is often one that nobody comes back from.
	if (equal(by, "trigger_hurt")) came_home(flagOf)
	else let_go(flagOf, false)
}

public tick()
{
	if (g_Ended) return
	new Float:now = get_gametime()
	for (new flagOf = BLUE; flagOf <= RED; flagOf++) {
		new id = g_Carrier[flagOf], flag = g_Flag[flagOf]
		// Who starts to watch, or changes team, dies by no hand.
		if (g_State[flagOf] == CARRIED && (!is_user_alive(id) || pev(id, pev_iuser1) || team_of(id) == flagOf)) let_go(flagOf, false)
		if (g_State[flagOf] != DROPPED) continue
		if (now >= g_BackAt[flagOf]) came_home(flagOf)
		else if (pev(flag, pev_flags) & FL_ONGROUND) engfunc(EngFunc_SetSize, flag, Float:{ -16.0, -16.0, 0.0 }, Float:{ 16.0, 16.0, 40.0 })
	}
	tell_moves()
}

// ---- The match ----

add_points(id, points)
{
	set_user_frags(id, get_user_frags(id) + points)
	message_begin(MSG_ALL, g_MsgScoreInfo)
	write_byte(id)
	write_short(get_user_frags(id))
	write_short(get_ent_data(id, "CBasePlayer", "m_iDeaths"))
	write_short(0)
	write_short(team_of(id) + 1)
	message_end()
}

public match_over()
{
	g_Ended = true
}

end_match()
{
	new end = create_entity("game_end")
	if (end) ExecuteHamB(Ham_Use, end, 0, 0, 1, 0.0)
}

// ---- What players see and hear ----

// How far a flag is from the blue flag's home to the red one's, in hundredths.
place_of(flagOf)
{
	new Float:at[3]
	pev(g_State[flagOf] == CARRIED ? g_Carrier[flagOf] : g_Flag[flagOf], pev_origin, at)
	new Float:blue = get_distance_f(at, g_Home[BLUE]), Float:red = get_distance_f(at, g_Home[RED])
	if (g_State[flagOf] == HOME || blue + red < 1.0) return flagOf == RED ? 100 : 0
	return floatround(100.0 * blue / (blue + red))
}

look(flagOf, told[TOLD])
{
	told[TOLD_STATE] = g_State[flagOf]
	told[TOLD_CARRIER] = g_Carrier[flagOf]
	told[TOLD_SECONDS] = g_State[flagOf] == DROPPED ? max(0, floatround(g_BackAt[flagOf] - get_gametime(), floatround_ceil)) : 0
	told[TOLD_PLACE] = place_of(flagOf)
}

tell_everyone()
{
	for (new flagOf = BLUE; flagOf <= RED; flagOf++) look(flagOf, g_Told[flagOf])
	for (new id = 1; id <= MaxClients; id++)
		if (is_user_connected(id)) tell(id)
}

tell(id)
{
	if (!nostalgia_web_hud(id)) return
	for (new team = BLUE; team <= RED; team++) send(id, SLOT_SCORE + team, g_Score[team])
	// A flag's state comes last, so the page knows the rest once it changes.
	for (new flagOf = BLUE; flagOf <= RED; flagOf++)
		for (new part = TOLD - 1; part >= 0; part--) send(id, SLOT_FLAG + flagOf * TOLD + part, g_Told[flagOf][part])
}

// Only what changed since: a flag's place and its seconds, a few times a second.
tell_moves()
{
	for (new flagOf = BLUE; flagOf <= RED; flagOf++) {
		new told[TOLD]
		look(flagOf, told)
		for (new part = TOLD_SECONDS; part <= TOLD_PLACE; part++) {
			if (told[part] == g_Told[flagOf][part]) continue
			g_Told[flagOf][part] = told[part]
			for (new id = 1; id <= MaxClients; id++)
				if (is_user_connected(id) && nostalgia_web_hud(id)) send(id, SLOT_FLAG + flagOf * TOLD + part, told[part])
		}
	}
}

send(id, slot, value)
{
	nostalgia_send_slot(id, g_MsgStatusValue, slot, value)
}

// The game's own scoreboard adds up a team's kills unless it is told a score.
tell_scoreboards()
{
	for (new team = BLUE; team <= RED; team++) {
		message_begin(MSG_ALL, g_MsgTeamScore)
		write_string(TEAMS[team])
		write_short(g_Score[team])
		write_short(0)
		message_end()
	}
}

show(const text[], any:...)
{
	new line[128]
	vformat(line, charsmax(line), text, 2)
	set_hudmessage(255, 182, 46, -1.0, 0.2, 0, 0.0, 4.0, 0.1, 0.3)
	for (new id = 1; id <= MaxClients; id++)
		if (is_user_connected(id) && !is_user_bot(id) && !nostalgia_web_hud(id)) ShowSyncHudMsg(id, g_Sync, "%s", line)
}

say(id, const line[])
{
	if (!is_user_bot(id)) client_cmd(id, "spk nostalgia/ctf/%s", line)
}

say_all(const line[])
{
	for (new id = 1; id <= MaxClients; id++)
		if (is_user_connected(id)) say(id, line)
}
