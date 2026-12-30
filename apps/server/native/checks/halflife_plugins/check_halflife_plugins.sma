// Nostalgia Server's plugins on a Half-Life Deathmatch server (their HALFLIFE builds, build.py), in Team Deathmatch: an
// admin who signs in, teams and spectators, a vote kick by the whole server, the announcer's sounds, and a new game,
// which starts the map again. The players are fake clients the plugins then take for people, as in check_local_admin.
#include <amxmodx>
#include <amxmisc>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "check.inc"
#include "nostalgia_admin.inc"
#include "nostalgia_chat.inc"
#include "votekick.inc"

#define BOSS 0
#define GRUNT 1
#define NERD 2

new const NAMES[][] = { "Boss", "Grunt", "Nerd" }
new const PASSWORD[] = "black-mesa"
// Set before the new game, so the plugin knows it as it loads again.
new const AGAIN[] = "nostalgia_check_again"

enum {
	RUN, ADVERTS, COMMANDS, CHAT, SIGN_IN, ROLE_SENT, TEAM, WATCH, BACK, CROWBAR,
	HEAD, CHEST, MATE, VOTE_STATE, VOTE, NEW_GAME
}
new const CHECKS[][] = {
	"halflife plugins run",
	"the advertisement hangs at crossfire's two spots",
	"halflife admin commands fit the game",
	"halflife chat has no colour codes",
	"a halflife admin signs in",
	"a halflife admin's role is sent",
	"an admin moves a halflife player to a team",
	"an admin moves a halflife player to the spectators",
	"an admin moves a halflife spectator to a team",
	"a crowbar kill is announced",
	"a head shot and a streak are announced",
	"a body shot is no head shot",
	"a teammate's death is no triumph",
	"a living halflife player may start a vote kick",
	"the whole halflife server votes a player off",
	"a new halflife game starts the map again"
}

new g_Players[3], g_RoleSent = -1, g_Sounds[128], Float:g_Started, g_NerdUserid

public plugin_init()
{
	register_plugin("Check: halflife plugins", "1.0", "Nostalgia Server")
	new again[4]
	get_localinfo(AGAIN, again, charsmax(again))
	if (again[0]) {
		set_localinfo(AGAIN, "")
		check_loaded()
		if (get_gametime() < 5.0) check_pass(CHECKS[NEW_GAME])
		else check_fail(CHECKS[NEW_GAME], "the game's clock is at %f", get_gametime())
		return
	}
	for (new i = 0; i < sizeof(CHECKS); i++)
		check_expect(CHECKS[i])
	register_message(get_user_msgid("StatusValue"), "status_value")
	register_forward(FM_StartFrame, "on_frame")
	g_Started = get_gametime()
	set_task(1.0, "start")
}

public start()
{
	check_plugins()
	check_adverts()
	new command[32], flags, info[8], bool:newgame, bool:restart
	for (new i = 0; i < get_concmdsnum(-1, -1); i++) {
		get_concmd(i, command, charsmax(command), flags, info, charsmax(info), -1, -1)
		if (equal(command, "oa_newgame")) newgame = true
		if (equal(command, "oa_restart")) restart = true
	}
	if (newgame && !restart) check_pass(CHECKS[COMMANDS])
	else check_fail(CHECKS[COMMANDS], "oa_newgame %d, oa_restart %d", newgame, restart)

	new line[64]
	formatex(line, charsmax(line), "^4[Admin]^1 100%% ^3Žemyna^2")
	nostalgia_plain_chat(line)
	check_string(CHECKS[CHAT], line, "[Admin] 100  Žemyna")

	new hashed[65]
	hash_string(PASSWORD, Hash_Sha256, hashed, charsmax(hashed))
	server_cmd("oa_password ^"%s^" %s admin", NAMES[BOSS], hashed)
	set_task(0.5, "join")
}

check_plugins()
{
	new file[64], status[16], unused[2], bad
	for (new index = 0; index < get_pluginsnum(); index++) {
		get_plugin(index, file, charsmax(file), unused, 0, unused, 0, unused, 0, status, charsmax(status))
		if (!equal(status, "running") && !equal(status, "debug")) {
			bad++
			check_fail(CHECKS[RUN], "%s is %s", file, status)
		}
	}
	// This one, and the six Nostalgia Server installs when a host has them all on.
	if (!bad) check_int(CHECKS[RUN], get_pluginsnum(), 7)
}

// The advertisement at each of the map's spots (adverts/halflife.ini), as bright as its wall.
check_adverts()
{
	new ent, count, model[64]
	while ((ent = engfunc(EngFunc_FindEntityByString, ent, "classname", "nostalgia_advert"))) {
		pev(ent, pev_model, model, charsmax(model))
		if (contain(model, "sprites/nostalgia_ad_") == 0 && pev(ent, pev_rendermode) == kRenderTransColor) count++
	}
	check_int(CHECKS[ADVERTS], count, 2)
}

public join()
{
	for (new i = 0; i < sizeof(NAMES); i++) {
		new id = engfunc(EngFunc_CreateFakeClient, NAMES[i]), reject[128]
		if (!id) continue
		new buffer = engfunc(EngFunc_GetInfoKeyBuffer, id)
		if (i == BOSS)
			engfunc(EngFunc_SetClientKeyValue, id, buffer, "_pw", PASSWORD)
		engfunc(EngFunc_SetClientKeyValue, id, buffer, "model", "scientist")
		dllfunc(DLLFunc_ClientConnect, id, NAMES[i], "127.0.0.1", reject, charsmax(reject))
		dllfunc(DLLFunc_ClientPutInServer, id)
		set_pev(id, pev_flags, pev(id, pev_flags) | FL_FAKECLIENT)
		// The change of a key makes AMX Mod X count the client.
		set_user_info(id, "topcolor", "30")
		g_Players[i] = id
	}
	set_task(0.5, "people")
}

public people()
{
	for (new i = 0; i < sizeof(NAMES); i++) {
		new id = g_Players[i]
		if (!id || !is_user_connected(id)) {
			check_fail(CHECKS[SIGN_IN], "%s isn't connected", NAMES[i])
			return
		}
		set_pev(id, pev_flags, pev(id, pev_flags) & ~FL_FAKECLIENT)
	}
	g_NerdUserid = get_user_userid(g_Players[NERD])
	set_task(2.0, "signed_in")
}

public signed_in()
{
	check_int(CHECKS[SIGN_IN], get_user_flags(g_Players[BOSS]) & ~ADMIN_USER, read_flags(OA_ROLE_FLAGS[OA_ADMIN]) & ~ADMIN_USER)
	check_int(CHECKS[ROLE_SENT], g_RoleSent, OA_ADMIN)
	server_cmd("oa_team %d hgrunt", get_user_userid(g_Players[GRUNT]))
	set_task(0.5, "moved")
}

public moved()
{
	check_team(CHECKS[TEAM], GRUNT, "hgrunt")
	server_cmd("oa_team %d SPEC", g_NerdUserid)
	set_task(0.5, "watching")
}

public watching()
{
	if (pev(g_Players[NERD], pev_iuser1)) check_pass(CHECKS[WATCH])
	else check_fail(CHECKS[WATCH], "the player still plays")
	server_cmd("oa_team %d scientist", g_NerdUserid)
	set_task(0.5, "returned")
}

public returned()
{
	if (pev(g_Players[NERD], pev_iuser1)) check_fail(CHECKS[BACK], "the player still watches")
	else check_team(CHECKS[BACK], NERD, "scientist")

	g_Sounds[0] = 0
	kill(GRUNT, NERD, "weapon_crowbar", 0)
	check_string(CHECKS[CROWBAR], g_Sounds, " humiliation")
	g_Sounds[0] = 0
	kill(GRUNT, NERD, "weapon_357", HIT_HEAD)
	check_sounds(CHECKS[HEAD], "headshot9", "multikill9")
	g_Sounds[0] = 0
	kill(BOSS, GRUNT, "weapon_357", HIT_CHEST)
	check_string(CHECKS[CHEST], g_Sounds, "")
	set_cvar_num("mp_friendlyfire", 1)
	kill(BOSS, NERD, "weapon_crowbar", 0)
	kill(BOSS, NERD, "weapon_crowbar", 0)
	check_string(CHECKS[MATE], g_Sounds, "")
	set_cvar_num("mp_friendlyfire", 0)

	alive(GRUNT)
	set_user_frags(g_Players[GRUNT], VK_MIN_KILLS)
	set_task(1.5, "may_vote")
}

public may_vote()
{
	amxclient_cmd(g_Players[GRUNT], "votekick")
	if (!is_user_alive(g_Players[GRUNT])) check_fail(CHECKS[VOTE_STATE], "the player is dead")
	else if (open_menu(GRUNT) < 0) check_fail(CHECKS[VOTE_STATE], "the plugin offers no one to vote off")
	else check_pass(CHECKS[VOTE_STATE])
	// The admin can't be voted off, so the only one to pick is the first.
	choose_first(GRUNT, "target_chosen")
	set_task(0.2, "agree")
}

// The other team's admin is asked too.
public agree()
{
	choose_first(BOSS, "vote_chosen")
	set_task(1.0, "voted")
}

public voted()
{
	if (!find_player("k", g_NerdUserid) && is_user_connected(g_Players[GRUNT])) check_pass(CHECKS[VOTE])
	else check_fail(CHECKS[VOTE], "the player is still on the server")
	// The new game's clock must be back at its start, not where this one is.
	set_task(floatmax(6.0 - (get_gametime() - g_Started), 0.1), "new_game")
}

public new_game()
{
	set_localinfo(AGAIN, "1")
	server_cmd("oa_newgame")
}

// The announcer's sounds, in order, without their folder.
public nostalgia_sound(const sound[])
{
	format(g_Sounds, charsmax(g_Sounds), "%s %s", g_Sounds, sound[contain(sound, "/") + 1])
}

public status_value(msg, dest, id)
{
	new slot = get_msg_arg_int(1), value = get_msg_arg_int(2)
	if (id == g_Players[BOSS] && slot == OA_SLOT) g_RoleSent = value
}

check_team(const name[], who, const want[])
{
	new team[16], model[16]
	get_user_team(g_Players[who], team, charsmax(team))
	get_user_info(g_Players[who], "model", model, charsmax(model))
	if (equal(team, want) && equal(model, want)) check_pass(name)
	else check_fail(name, "team ^"%s^", model ^"%s^", expected ^"%s^"", team, model, want)
}

check_sounds(const name[], const first[], const second[])
{
	if (contain(g_Sounds, first) >= 0 && contain(g_Sounds, second) >= 0) check_pass(name)
	else check_fail(name, "heard ^"%s^"", g_Sounds)
}

open_menu(who)
{
	new old, shown
	player_menu_info(g_Players[who], old, shown)
	return shown
}

// AMX Mod X takes a menu's keys from the network only, so this hands the plugin the first line's choice itself.
choose_first(who, const handler[])
{
	new menu = open_menu(who)
	if (menu < 0 || callfunc_begin(handler, "votekick.amxx") != 1) return
	callfunc_push_int(g_Players[who])
	callfunc_push_int(menu)
	callfunc_push_int(0)
	callfunc_end()
}

alive(who)
{
	if (!is_user_alive(g_Players[who])) ExecuteHamB(Ham_Spawn, g_Players[who])
}

// One player kills another with a weapon of theirs, whose bullet hit `place` first (0 for a blow).
kill(killer, victim, const weapon[], place)
{
	alive(killer)
	alive(victim)
	new from = g_Players[killer], to = g_Players[victim]
	strip_user_weapons(from)
	give_item(from, weapon)
	engclient_cmd(from, weapon)
	if (place) {
		new trace = create_tr2()
		set_tr2(trace, TR_iHitgroup, place)
		ExecuteHamB(Ham_TraceAttack, to, from, 0.0, Float:{ 1.0, 0.0, 0.0 }, trace, DMG_BULLET)
		free_tr2(trace)
	}
	ExecuteHamB(Ham_TakeDamage, to, from, from, 900.0, place ? DMG_BULLET : DMG_CLUB)
}

// A player moves, dies and comes back only while it runs commands.
public on_frame()
{
	new Float:frame
	global_get(glb_frametime, frame)
	for (new i = 0; i < sizeof(g_Players); i++) {
		if (g_Players[i] && is_user_connected(g_Players[i]))
			engfunc(EngFunc_RunPlayerMove, g_Players[i], Float:{ 0.0, 0.0, 0.0 }, 0.0, 0.0, 0.0, 0, 0,
				clamp(floatround(frame * 1000.0), 1, 100))
	}
}
