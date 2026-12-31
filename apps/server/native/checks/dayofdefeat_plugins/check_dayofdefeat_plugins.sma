// Nostalgia Server's plugins on a Day of Defeat server (their DAYOFDEFEAT builds, build.py): an admin who signs in and
// moves players past the game's own limits, a vote kick by one team, the announcer's sounds, and a new game, which starts
// the map again. The players are fake clients the plugins then take for people, as in check_local_admin.
// The plugins' includes as this game's builds of them have them.
#define DAYOFDEFEAT
#include <amxmodx>
#include <amxmisc>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "check.inc"
#include "check_dod_player.inc"
#include "nostalgia_admin.inc"
#include "nostalgia_chat.inc"
#include "nostalgia_hud.inc"
#include "votekick.inc"

#define BOSS 0
#define ANN 1
#define BEN 2
// Stays a bot, and goes to the Axis alone.
#define BOT 3

new const NAMES[][] = { "Boss", "Ann", "Ben", "Bot" }
new const TEAMS[] = { DOD_ALLIES, DOD_ALLIES, DOD_AXIS, DOD_ALLIES }
new const CLASSES[][] = { "", "cls_garand", "cls_k98" }
new const PASSWORD[] = "omaha"
// Set before the new game, so the plugin knows it as it loads again.
new const AGAIN[] = "nostalgia_check_again"

enum {
	RUN, ADVERTS, COMMANDS, CHAT, SIGN_IN, ROLE_SENT, BOT_MARK, TEAM, LIMIT, BOT_CLASS, WATCH, BACK, KNIFE,
	HEAD, CHEST, BLAST, MATE, VOTE_STATE, VOTE, NEW_GAME
}
new const CHECKS[][] = {
	"dod plugins run",
	"the advertisement hangs at the map's spots",
	"dod admin commands fit the game",
	"dod chat has no colour codes",
	"a dod admin signs in",
	"a dod admin's role is sent",
	"a dod bot is marked as one",
	"an admin moves a dod player to the fuller team",
	"the limit on uneven teams is back after the move",
	"a dod bot that is moved plays on there",
	"an admin moves a dod player to the spectators",
	"an admin moves a dod spectator to a team, who plays on",
	"a knife kill is announced",
	"a dod head shot and a streak are announced",
	"a dod body shot is no head shot",
	"a grenade is no head shot",
	"a dod teammate's death is no triumph",
	"a living dod player may start a vote kick",
	"a dod team votes its player off",
	"a new dod game starts the map again"
}

new g_Players[4], g_RoleSent = -1, g_Sounds[128], Float:g_Started, g_BenUserid, g_Waited

public plugin_init()
{
	register_plugin("Check: day of defeat plugins", "1.0", "Nostalgia Server")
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
	register_message(nostalgia_hud_message(), "status_value")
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
	// This one, the six Nostalgia Server installs when a host has them all on, and the two every server runs for our page.
	if (!bad) check_int(CHECKS[RUN], get_pluginsnum(), 9)
}

// The advertisement at the map's spots (adverts/dod.ini), as bright as its wall.
check_adverts()
{
	new ent, count, model[64]
	while ((ent = engfunc(EngFunc_FindEntityByString, ent, "classname", "nostalgia_advert"))) {
		pev(ent, pev_model, model, charsmax(model))
		if (contain(model, "sprites/nostalgia_ad_") == 0 && pev(ent, pev_rendermode) == kRenderTransColor) count++
	}
	if (count >= 1 && count <= 2) check_pass(CHECKS[ADVERTS])
	else check_fail(CHECKS[ADVERTS], "%d of them hang", count)
}

public join()
{
	for (new i = 0; i < sizeof(NAMES); i++) {
		g_Players[i] = dod_connect(NAMES[i], i == BOSS ? PASSWORD : "")
		if (!g_Players[i]) {
			check_fail(CHECKS[SIGN_IN], "%s could not connect", NAMES[i])
			return
		}
	}
	// AMX Mod X passes a player's commands on once it counts them, on the next frame.
	set_task(0.5, "people")
}

public people()
{
	for (new i = 0; i < sizeof(NAMES); i++) {
		play(i, TEAMS[i])
		// A spawn clears the fake client flag, which bots keep setting.
		new flags = pev(g_Players[i], pev_flags)
		set_pev(g_Players[i], pev_flags, i == BOT ? flags | FL_FAKECLIENT : flags & ~FL_FAKECLIENT)
	}
	g_BenUserid = get_user_userid(g_Players[BEN])
	set_task(2.0, "signed_in")
}

public signed_in()
{
	check_int(CHECKS[SIGN_IN], get_user_flags(g_Players[BOSS]) & ~ADMIN_USER, read_flags(OA_ROLE_FLAGS[OA_ADMIN]) & ~ADMIN_USER)
	check_int(CHECKS[ROLE_SENT], g_RoleSent, OA_ADMIN)
	new mark[2]
	get_user_info(g_Players[BOT], "*bot", mark, charsmax(mark))
	check_string(CHECKS[BOT_MARK], mark, "1")
	// Three are there already and none on the other side: the game itself would refuse a fourth.
	server_cmd("oa_team %d Allies", g_BenUserid)
	set_task(0.3, "moved")
}

public moved()
{
	check_int(CHECKS[TEAM], pev(g_Players[BEN], pev_team), DOD_ALLIES)
	check_int(CHECKS[LIMIT], get_cvar_num("mp_teamlimit"), 2)
	server_cmd("oa_team %d Axis", get_user_userid(g_Players[BOT]))
	server_cmd("oa_team %d SPEC", g_BenUserid)
	set_task(0.3, "watching")
}

public watching()
{
	check_int(CHECKS[WATCH], pev(g_Players[BEN], pev_team), DOD_SPECTATORS)
	server_cmd("oa_team %d Axis", g_BenUserid)
	set_task(0.3, "returned")
}

public returned()
{
	play(BEN, DOD_AXIS)
	if (pev(g_Players[BEN], pev_team) == DOD_AXIS && is_user_alive(g_Players[BEN])) check_pass(CHECKS[BACK])
	else check_fail(CHECKS[BACK], "team %d, alive %d", pev(g_Players[BEN], pev_team), is_user_alive(g_Players[BEN]))

	kill(ANN, BEN, "weapon_amerknife", 0)
	check_string(CHECKS[KNIFE], g_Sounds, " humiliation")
	kill(ANN, BEN, "weapon_garand", HIT_HEAD)
	check_sounds(CHECKS[HEAD], "headshot9", "multikill9")
	kill(BOSS, BEN, "weapon_garand", HIT_CHEST)
	check_string(CHECKS[CHEST], g_Sounds, "")
	// The place the last bullet hit stays from before.
	kill(BEN, ANN, "weapon_stickgrenade", HIT_HEAD)
	check_string(CHECKS[BLAST], g_Sounds, "")
	set_cvar_num("mp_friendlyfire", 1)
	set_cvar_num("mp_tkpenalty", 0)
	kill(BOSS, ANN, "weapon_amerknife", 0)
	new heard[128]
	copy(heard, charsmax(heard), g_Sounds)
	kill(BOSS, ANN, "weapon_garand", HIT_HEAD)
	add(heard, charsmax(heard), g_Sounds)
	check_string(CHECKS[MATE], heard, "")
	set_cvar_num("mp_friendlyfire", 0)

	// Three of one team, so it may vote.
	server_cmd("oa_team %d Allies", g_BenUserid)
	set_task(0.3, "gather")
}

public gather()
{
	play(BEN, DOD_ALLIES)
	alive(ANN)
	set_user_frags(g_Players[ANN], VK_MIN_KILLS)
	set_task(1.5, "may_vote")
}

public may_vote()
{
	amxclient_cmd(g_Players[ANN], "votekick")
	if (!is_user_alive(g_Players[ANN])) check_fail(CHECKS[VOTE_STATE], "the player is dead")
	else if (open_menu(ANN) < 0) check_fail(CHECKS[VOTE_STATE], "the plugin offers no one to vote off")
	else check_pass(CHECKS[VOTE_STATE])
	// The admin can't be voted off, so the only one to pick is the first.
	choose_first(ANN, "target_chosen")
	set_task(0.2, "agree")
}

public agree()
{
	choose_first(BOSS, "vote_chosen")
	set_task(1.0, "voted")
}

public voted()
{
	if (!find_player("k", g_BenUserid) && is_user_connected(g_Players[ANN])) check_pass(CHECKS[VOTE])
	else check_fail(CHECKS[VOTE], "the player is still on the server")
	// The new game's clock must be back at its start, not where this one is.
	set_task(floatmax(6.0 - (get_gametime() - g_Started), 0.1), "new_game")
}

public new_game()
{
	// The bot chose nothing itself, and comes back with its new side's next wave.
	new bot = g_Players[BOT], class = pev(bot, pev_playerclass)
	if (is_user_alive(bot) && pev(bot, pev_team) == DOD_AXIS && class > 0) {
		check_pass(CHECKS[BOT_CLASS])
	} else if (++g_Waited < 25) {
		set_task(1.0, "new_game")
		return
	} else {
		check_fail(CHECKS[BOT_CLASS], "alive %d, team %d, class %d", is_user_alive(bot), pev(bot, pev_team), class)
	}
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

// Joins the team where the player isn't on it, and plays at once: the check of the library waits for a wave.
play(who, team)
{
	dod_join(g_Players[who], team, CLASSES[team])
	alive(who)
}

alive(who)
{
	if (!is_user_alive(g_Players[who])) dod_spawn(g_Players[who])
}

// One player kills another with a weapon, whose bullet hit `place` first (0 for none). The sounds are those of this kill.
kill(killer, victim, const weapon[], place)
{
	alive(killer)
	alive(victim)
	g_Sounds[0] = 0
	new from = g_Players[killer], to = g_Players[victim]
	give_item(from, weapon)
	engclient_cmd(from, weapon)
	if (place) {
		new trace = create_tr2()
		set_tr2(trace, TR_iHitgroup, place)
		ExecuteHamB(Ham_TraceAttack, to, from, 0.0, Float:{ 1.0, 0.0, 0.0 }, trace, DMG_BULLET)
		free_tr2(trace)
	}
	ExecuteHamB(Ham_TakeDamage, to, from, from, 900.0, place ? DMG_BULLET : DMG_SLASH)
}

public on_frame()
{
	for (new i = 0; i < sizeof(g_Players); i++)
		if (g_Players[i] && is_user_connected(g_Players[i])) dod_think(g_Players[i])
}
