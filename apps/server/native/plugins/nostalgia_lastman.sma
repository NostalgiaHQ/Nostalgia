// Last Man Standing for Half-Life Deathmatch, Nostalgia Server's own. Short rounds with one life each: everyone starts
// with every weapon, full ammunition and full armour, nothing lies on the map to take, and the last one alive scores a
// win. The dead watch, and whoever joins during a round watches it too. Once a round has gone on for long, radiation
// takes health from everyone still in it until one is left, so hiding doesn't hold up the next round.
//
// Wins are kept as the game's frags. So the game's own frag limit ends the match, and scoreboards of every kind show
// them. Watching is the game's spectator mode, entered and left with its own command.
// Our web client draws the round itself, from numbers it is sent (apps/web/lib/game/halflife/round.ts). Other clients
// get the game's own HUD text.
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "nostalgia_hud.inc"

#define TASK_TICK 4500
#define TASK_HELLO 4600
#define TICK_SECONDS 0.2

#define COUNTDOWN_SECONDS 3.0
#define OVER_SECONDS 5.0
// How long the dead see where they fell before they watch the others.
#define DEATH_SECONDS 2.5
// A player who has just joined is told of the game by then, so they can be sent to watch.
#define JOIN_SECONDS 0.5
#define LEAK_DAMAGE 2.0
#define ARMOUR 100.0
// The game's way of watching from behind a player.
#define WATCH_CHASE 2
// What the Geiger counter hears during the leak, in the four units its message counts by: near enough to click fast.
#define GEIGER_NEAR 40

// StatusValue slots for the web HUD. The players come as bits, 16 to a slot.
#define SLOT_PHASE 140
#define SLOT_TENTHS 141
#define SLOT_IN 142
#define SLOT_ALIVE 144
#define SLOT_WINNER 146

// Waiting for a second player; counting down; the round; the round with the leak on; and its winner's moment.
enum Phase { WAITING, COUNTDOWN, LIVE, LEAK, OVER }

new const EQUIP[] = "game_player_equip"
new const FIRST_WEAPON[] = "weapon_9mmAR"
// Every weapon of the game, and the most a player carries for its first and second trigger.
new const WEAPONS[][] = {
	"weapon_crowbar", "weapon_9mmhandgun", "weapon_357", "weapon_9mmAR", "weapon_shotgun", "weapon_crossbow", "weapon_rpg",
	"weapon_gauss", "weapon_egon", "weapon_hornetgun", "weapon_handgrenade", "weapon_satchel", "weapon_tripmine", "weapon_snark"
}
new const AMMO[] = { 0, 250, 36, 250, 125, 50, 5, 100, 100, 8, 10, 5, 5, 15 }
new const SECOND_AMMO[] = { 0, 0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 }
// What lies on a map to take, by how its class names start.
new const LOOT[][] = { "weapon_", "weaponbox", "ammo_", "item_" }
// What a round leaves behind that can still kill in the next.
new const LEFT[][] = {
	"monster_satchel", "monster_tripmine", "monster_snark", "grenade", "rpg_rocket", "crossbow_bolt", "hornet", "weaponbox"
}

new Phase:g_Phase = WAITING, Float:g_Since, Float:g_RoundAt, Float:g_Lasted, Float:g_NextHurt, g_Winner
// The match is over: the game shows its scoreboard and then changes the map.
new bool:g_Ended
new g_Wins[MAX_PLAYERS + 1]
// In this round; out of it again; watching because they want to; and when they joined and died.
new bool:g_In[MAX_PLAYERS + 1], bool:g_Out[MAX_PLAYERS + 1], bool:g_Sits[MAX_PLAYERS + 1]
new Float:g_JoinedAt[MAX_PLAYERS + 1], Float:g_DiedAt[MAX_PLAYERS + 1]
// Watching because the mode sent them. They were given a first way to watch, and keep the one they choose after it.
new bool:g_Sent[MAX_PLAYERS + 1], bool:g_Watched[MAX_PLAYERS + 1]
new g_LeakAfter, g_Sync
new g_MsgStatusValue, g_MsgScoreInfo, g_MsgDamage, g_MsgGeiger, g_MsgTextMsg, g_MsgTeamInfo
new g_Pickups[3]

public plugin_init()
{
	register_plugin("Last Man Standing", "1.0", "Nostalgia Server")
	// Seconds until the leak.
	g_LeakAfter = register_cvar("nostalgia_leak_after", "120")
	RegisterHam(Ham_Spawn, "player", "spawning")
	RegisterHam(Ham_Spawn, "player", "spawned", 1)
	RegisterHam(Ham_Killed, "player", "killed", 1)
	RegisterHam(Ham_TakeDamage, "player", "hurt")
	RegisterHam(Ham_Player_PreThink, "player", "thinks")
	// The chargers on the walls.
	RegisterHam(Ham_Use, "func_healthcharger", "out_of_use")
	RegisterHam(Ham_Use, "func_recharge", "out_of_use")
	register_clcmd("drop", "no_drop")
	register_clcmd("spectate", "wants_to_watch")
	register_message(SVC_INTERMISSION, "match_over")
	register_event("ResetHUD", "reset_hud", "b")
	g_MsgStatusValue = get_user_msgid("StatusValue")
	g_MsgScoreInfo = get_user_msgid("ScoreInfo")
	g_MsgDamage = get_user_msgid("Damage")
	g_MsgGeiger = get_user_msgid("Geiger")
	g_MsgTextMsg = get_user_msgid("TextMsg")
	g_MsgTeamInfo = get_user_msgid("TeamInfo")
	g_Pickups[0] = get_user_msgid("WeapPickup")
	g_Pickups[1] = get_user_msgid("AmmoPickup")
	g_Pickups[2] = get_user_msgid("ItemPickup")
	g_Sync = CreateHudSyncObj()
	// The dead have to be let in.
	set_cvar_num("allow_spectators", 1)
	clear_map()
	arm_everyone()
	set_task(TICK_SECONDS, "tick", TASK_TICK, _, _, "b")
	server_print("[Nostalgia] Last Man Standing ready")
}

// ---- The map ----

clear_map()
{
	new name[32], last = global_get(glb_maxEntities)
	for (new entity = MaxClients + 1; entity < last; entity++) {
		if (!pev_valid(entity)) continue
		pev(entity, pev_classname, name, charsmax(name))
		// A crate gives what it holds as it breaks.
		if (equal(name, "func_breakable") || equal(name, "func_pushable")) set_ent_data(entity, "CBreakable", "m_iszSpawnObject", 0)
		else if (equal(name, EQUIP) || starts_as(name, LOOT, sizeof(LOOT))) remove_entity(entity)
	}
}

bool:starts_as(const name[], const kinds[][], count)
{
	for (new i = 0; i < count; i++)
		if (equal(name, kinds[i], strlen(kinds[i]))) return true
	return false
}

// The game gives its own crowbar and pistol only on a map with no entity like this one.
arm_everyone()
{
	new equip = create_entity(EQUIP)
	if (!equip) return
	for (new i = 0; i < sizeof(WEAPONS); i++)
		DispatchKeyValue(equip, WEAPONS[i], "1")
	DispatchSpawn(equip)
}

clear_left()
{
	for (new i = 0; i < sizeof(LEFT); i++) {
		new entity
		while ((entity = find_ent_by_class(entity, LEFT[i]))) {
			// Gone at the end of the frame, so the search goes on from it.
			set_pev(entity, pev_solid, SOLID_NOT)
			set_pev(entity, pev_flags, pev(entity, pev_flags) | FL_KILLME)
		}
	}
}

public out_of_use(entity)
{
	return HAM_SUPERCEDE
}

public no_drop(id)
{
	return PLUGIN_HANDLED
}

// ---- Players coming and going ----

public client_putinserver(id)
{
	forget(id)
	g_JoinedAt[id] = get_gametime()
	if (!is_user_bot(id)) set_task(4.0, "hello", TASK_HELLO + id)
}

public client_disconnected(id)
{
	remove_task(TASK_HELLO + id)
	new bool:counted = g_In[id]
	forget(id)
	if (counted) tell_everyone()
}

forget(id)
{
	g_Wins[id] = 0
	g_In[id] = false
	g_Out[id] = false
	g_Sits[id] = false
	g_Sent[id] = false
	g_Watched[id] = false
	g_DiedAt[id] = 0.0
}

public hello(task)
{
	new id = task - TASK_HELLO
	if (is_user_connected(id))
		client_print(id, print_chat, "Last Man Standing: one life a round, every weapon. The last one alive wins the round.")
}

public reset_hud(id)
{
	tell(id)
}

// Takes turns: out of the game to watch, and back in, which waits for the next round while one is on.
public wants_to_watch(id)
{
	if (!pev(id, pev_iuser1)) {
		g_Sits[id] = true
		return PLUGIN_CONTINUE
	}
	g_Sits[id] = !g_Sits[id]
	if (g_Sits[id]) {
		client_print(id, print_chat, "You sit out the next rounds too. Use spectate again to come back.")
		return PLUGIN_HANDLED
	}
	if (!in_round()) return PLUGIN_CONTINUE
	client_print(id, print_chat, "You play from the next round.")
	return PLUGIN_HANDLED
}

bool:in_round()
{
	return g_Phase == LIVE || g_Phase == LEAK
}

bool:plays(id)
{
	return is_user_connected(id) && !is_user_hltv(id) && !g_Sits[id]
}

bool:standing(id)
{
	return g_In[id] && !g_Out[id] && is_user_connected(id)
}

count_playing()
{
	new count
	for (new id = 1; id <= MaxClients; id++)
		if (plays(id)) count++
	return count
}

// How many are still in the round, and one of them.
count_standing(&one = 0)
{
	new count
	for (new id = 1; id <= MaxClients; id++) {
		if (!standing(id)) continue
		one = id
		count++
	}
	return count
}

// The game's own command, in or out. It tells everyone of each player who starts or stops watching, and takes watchers
// off the scoreboard's list: both are for those who choose to.
spectate_quietly(id)
{
	set_msg_block(g_MsgTextMsg, BLOCK_SET)
	set_msg_block(g_MsgTeamInfo, BLOCK_SET)
	engclient_cmd(id, "spectate")
	set_msg_block(g_MsgTextMsg, BLOCK_NOT)
	set_msg_block(g_MsgTeamInfo, BLOCK_NOT)
}

watch(id)
{
	if (!g_Watched[id]) {
		g_Watched[id] = true
		set_ent_data(id, "CBasePlayer", "m_iObserverLastMode", WATCH_CHASE)
	}
	spectate_quietly(id)
	g_Sent[id] = true
}

// ---- A player's body ----

public spawning(id)
{
	for (new i = 0; i < sizeof(g_Pickups); i++)
		set_msg_block(g_Pickups[i], BLOCK_SET)
}

public spawned(id)
{
	for (new i = 0; i < sizeof(g_Pickups); i++)
		set_msg_block(g_Pickups[i], BLOCK_NOT)
	// Not is_user_alive: a player's first spawn is a part of joining, before AMX Mod X counts them in the game.
	if (pev(id, pev_deadflag) != DEAD_NO || pev(id, pev_iuser1)) return
	g_Sent[id] = false
	set_pev(id, pev_armorvalue, ARMOUR)
	for (new i = 0; i < sizeof(WEAPONS); i++) {
		new weapon = find_ent_by_owner(-1, WEAPONS[i], id)
		if (!weapon) continue
		fill(id, weapon, "m_iPrimaryAmmoType", AMMO[i])
		fill(id, weapon, "m_iSecondaryAmmoType", SECOND_AMMO[i])
	}
	make_room(id)
	engclient_cmd(id, FIRST_WEAPON)
}

fill(id, weapon, const kind[], count)
{
	new type = count ? get_ent_data(weapon, "CBasePlayerWeapon", kind) : 0
	if (type > 0) set_ent_data(id, "CBasePlayer", "m_rgAmmo", count, type)
}

// With more players than the map has clear places to start from, the game puts one inside another, and neither could
// move. The later one steps aside, to the nearest place with floor under it.
make_room(id)
{
	new Float:from[3], Float:to[3], Float:floor[3]
	pev(id, pev_origin, from)
	if (is_free(id, from)) return
	for (new ring = 1; ring <= 5; ring++) {
		for (new step = 0; step < 12; step++) {
			to[0] = from[0] + ring * 40.0 * floatcos(step * 30.0, degrees)
			to[1] = from[1] + ring * 40.0 * floatsin(step * 30.0, degrees)
			to[2] = from[2] + 1.0
			if (!is_free(id, to) || !sees(from, to)) continue
			floor = to
			floor[2] -= 64.0
			if (sees(to, floor)) continue
			engfunc(EngFunc_SetOrigin, id, to)
			return
		}
	}
}

bool:is_free(id, const Float:at[3])
{
	new trace = create_tr2()
	engfunc(EngFunc_TraceHull, at, at, DONT_IGNORE_MONSTERS, HULL_HUMAN, id, trace)
	new bool:free = !get_tr2(trace, TR_StartSolid) && !get_tr2(trace, TR_AllSolid)
	free_tr2(trace)
	return free
}

bool:sees(const Float:from[3], const Float:to[3])
{
	new trace = create_tr2(), Float:fraction
	engfunc(EngFunc_TraceLine, from, to, IGNORE_MONSTERS, 0, trace)
	get_tr2(trace, TR_flFraction, fraction)
	free_tr2(trace)
	return fraction == 1.0
}

// Only a round hurts, and only those in it: not the wait before it, nor its winner's moment.
public hurt(victim, inflictor, attacker, Float:damage, type)
{
	return in_round() && standing(victim) ? HAM_IGNORED : HAM_SUPERCEDE
}

public killed(id)
{
	// The dead leave nothing behind to take.
	strip_user_weapons(id)
	// The game has counted a kill, or taken one off for a suicide.
	for (new other = 1; other <= MaxClients; other++)
		if (is_user_connected(other)) keep_score(other)
	if (!in_round() || !standing(id)) return
	g_Out[id] = true
	g_DiedAt[id] = get_gametime()
	tell_everyone()
	new left = count_standing()
	if (left > 1) show(3.0, "%d left", left)
}

// The dead come back as soon as they press something. Nobody does during a round.
public thinks(id)
{
	if (in_round() && pev(id, pev_deadflag) != DEAD_NO && !pev(id, pev_iuser1)) set_pev(id, pev_button, 0)
}

keep_score(id)
{
	if (get_user_frags(id) == g_Wins[id]) return
	set_user_frags(id, g_Wins[id])
	message_begin(MSG_ALL, g_MsgScoreInfo)
	write_byte(id)
	write_short(g_Wins[id])
	write_short(get_ent_data(id, "CBasePlayer", "m_iDeaths"))
	write_short(0)
	write_short(0)
	message_end()
}

// ---- The round ----

public match_over()
{
	g_Ended = true
}

enter(Phase:phase)
{
	g_Phase = phase
	g_Since = get_gametime()
	tell_everyone()
}

public tick()
{
	if (g_Ended) return
	new Float:now = get_gametime(), Float:passed = now - g_Since
	for (new id = 1; id <= MaxClients; id++)
		if (is_user_connected(id)) look_after(id, now)
	switch (g_Phase) {
		case WAITING: if (count_playing() > 1) count_down()
		case COUNTDOWN: {
			if (count_playing() < 2) wait()
			else if (passed >= COUNTDOWN_SECONDS) start_round()
		}
		case LIVE: {
			new last, left = count_standing(last)
			if (left < 2) finish(left ? last : 0)
			else if (passed >= get_pcvar_float(g_LeakAfter)) start_leak(now)
		}
		case LEAK: {
			if (now >= g_NextHurt) {
				g_NextHurt += 1.0
				leak()
			}
			new last, left = count_standing(last)
			if (left < 2) finish(left ? last : 0)
		}
		case OVER: if (passed >= OVER_SECONDS) {
			if (count_playing() > 1) count_down()
			else wait()
		}
	}
}

// Sends to watch who has no part in the round any more, or none yet, and sees who left it for good.
look_after(id, Float:now)
{
	if (pev(id, pev_iuser1)) {
		// An admin's move to the spectators comes with no command of the player's.
		if (!g_Sent[id]) g_Sits[id] = true
		if (g_Sits[id] && standing(id)) {
			g_In[id] = false
			tell_everyone()
		}
		// The game looks for someone else to follow while who it follows lies dead, and ours soon watch as well.
		new followed = pev(id, pev_iuser2)
		if (in_round() && followed >= 1 && followed <= MaxClients && pev(followed, pev_iuser1)) engclient_cmd(id, "follownext", "0")
		return
	}
	if (!in_round() || standing(id)) return
	if (g_Out[id] ? now - g_DiedAt[id] < DEATH_SECONDS : now - g_JoinedAt[id] < JOIN_SECONDS) return
	if (!g_In[id] && !g_Sits[id]) client_print(id, print_chat, "A round is on. You play from the next one.")
	watch(id)
}

wait()
{
	clear_round()
	enter(WAITING)
	show(6.0, "Waiting for another player")
}

clear_round()
{
	for (new id = 1; id <= MaxClients; id++) {
		g_In[id] = false
		g_Out[id] = false
	}
	g_Winner = 0
}

count_down()
{
	clear_round()
	enter(COUNTDOWN)
	show(COUNTDOWN_SECONDS, "The next round starts in %d", floatround(COUNTDOWN_SECONDS))
	sound("buttons/blip1")
}

start_round()
{
	clear_left()
	new ids[MAX_PLAYERS], count
	for (new id = 1; id <= MaxClients; id++)
		if (plays(id)) ids[count++] = id
	// Out of the way first: the game doesn't start anyone near where another player still stands.
	for (new i = 0; i < count; i++)
		engfunc(EngFunc_SetOrigin, ids[i], Float:{ 8000.0, 8000.0, 8000.0 })
	// Nothing hurts until all of them stand: the game clears a taken place by killing who is on it.
	for (new i = 0; i < count; i++) {
		new id = ids[i]
		if (pev(id, pev_iuser1)) {
			spectate_quietly(id)
		} else {
			strip_user_weapons(id)
			ExecuteHamB(Ham_Spawn, id)
		}
		g_In[id] = true
		g_Out[id] = false
	}
	g_RoundAt = get_gametime()
	enter(LIVE)
	show(2.0, "Fight! %d players", count)
	sound("buttons/bell1")
}

start_leak(Float:now)
{
	enter(LEAK)
	g_NextHurt = now + 1.0
	show(5.0, "Radiation leak^nEveryone loses health until one is left")
	sound("fvox/radiation_detected")
	for (new id = 1; id <= MaxClients; id++)
		if (standing(id)) click(id, GEIGER_NEAR)
}

// A second of the leak: the weakest first, and never the last one left.
leak()
{
	new ids[MAX_PLAYERS], count
	for (new id = 1; id <= MaxClients; id++)
		if (standing(id)) ids[count++] = id
	// Those level with each other go in no order of their own, so a tie is decided by luck.
	for (new i = count - 1; i > 0; i--) {
		new other = random(i + 1), id = ids[i]
		ids[i] = ids[other]
		ids[other] = id
	}
	SortCustom1D(ids, count, "weaker_first")
	for (new i = 0, left = count; i < count && left > 1; i++) {
		new id = ids[i], Float:health
		pev(id, pev_health, health)
		if (health > LEAK_DAMAGE) {
			set_pev(id, pev_health, health - LEAK_DAMAGE)
			show_damage(id)
			continue
		}
		left--
		// Armour would hold the last of it off.
		set_pev(id, pev_armorvalue, 0.0)
		ExecuteHamB(Ham_TakeDamage, id, 0, 0, 100.0, DMG_GENERIC)
	}
}

public weaker_first(one, other)
{
	return floatcmp(strength(one), strength(other))
}

Float:strength(id)
{
	new Float:health, Float:armour
	pev(id, pev_health, health)
	pev(id, pev_armorvalue, armour)
	return health + armour / 1000.0
}

// The radiation sign on the player's screen, from no side.
show_damage(id)
{
	if (is_user_bot(id)) return
	message_begin(MSG_ONE, g_MsgDamage, _, id)
	write_byte(0)
	write_byte(floatround(LEAK_DAMAGE))
	write_long(DMG_RADIATION)
	write_coord(0)
	write_coord(0)
	write_coord(0)
	message_end()
}

click(id, near)
{
	if (is_user_bot(id)) return
	message_begin(MSG_ONE, g_MsgGeiger, _, id)
	write_byte(near)
	message_end()
}

finish(winner)
{
	if (g_Phase == LEAK) {
		for (new id = 1; id <= MaxClients; id++)
			if (g_In[id] && is_user_connected(id)) click(id, 0)
	}
	g_Winner = winner
	g_Lasted = get_gametime() - g_RoundAt
	enter(OVER)
	if (!winner) {
		show(OVER_SECONDS, "Nobody is left standing")
		return
	}
	g_Wins[winner]++
	keep_score(winner)
	new name[MAX_NAME_LENGTH]
	get_user_name(winner, name, charsmax(name))
	show(OVER_SECONDS, "%s is the last one standing", name)
}

// ---- What players see and hear ----

tell_everyone()
{
	for (new id = 1; id <= MaxClients; id++)
		if (is_user_connected(id)) tell(id)
}

tell(id)
{
	if (!nostalgia_web_hud(id)) return
	new in, alive
	for (new other = 1; other <= MaxClients; other++) {
		// While counting down, those who are about to play.
		if (g_Phase == COUNTDOWN ? !plays(other) : !g_In[other]) continue
		in |= 1 << (other - 1)
		if (!g_Out[other]) alive |= 1 << (other - 1)
	}
	send(id, SLOT_TENTHS, min(floatround(clock() * 10.0), 32767))
	send(id, SLOT_IN, half(in, 0))
	send(id, SLOT_IN + 1, half(in, 1))
	send(id, SLOT_ALIVE, half(alive, 0))
	send(id, SLOT_ALIVE + 1, half(alive, 1))
	send(id, SLOT_WINNER, g_Winner)
	// Last, so the page changes phase knowing the rest.
	send(id, SLOT_PHASE, _:g_Phase)
}

// How long the round has gone on, or went on for; before it, how long the countdown has.
Float:clock()
{
	if (g_Phase == OVER) return g_Lasted
	return get_gametime() - (in_round() ? g_RoundAt : g_Since)
}

half(bits, which)
{
	return (bits >> (16 * which)) & 0xFFFF
}

send(id, slot, value)
{
	nostalgia_send_slot(id, g_MsgStatusValue, slot, value)
}

show(Float:seconds, const text[], any:...)
{
	new line[128]
	vformat(line, charsmax(line), text, 3)
	set_hudmessage(255, 182, 46, -1.0, 0.2, 0, 0.0, seconds, 0.1, 0.3)
	for (new id = 1; id <= MaxClients; id++)
		if (is_user_connected(id) && !is_user_bot(id) && !nostalgia_web_hud(id)) ShowSyncHudMsg(id, g_Sync, "%s", line)
}

sound(const name[])
{
	for (new id = 1; id <= MaxClients; id++)
		if (is_user_connected(id) && !is_user_bot(id)) client_cmd(id, "spk %s", name)
}
