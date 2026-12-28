// Last Man Standing (nostalgia_lastman.sma) over three rounds on a real map: what players start with, that nobody is
// hurt before a round, that the dead and the late watch until the next one, the radiation that ends a long round, and
// how a win counts. Four fake clients play it; it follows the numbers the mode sends the web HUD.
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "check.inc"

// What the web HUD is told (nostalgia_lastman.sma).
#define SLOT_PHASE 140
#define SLOT_IN 142
#define SLOT_ALIVE 144
#define SLOT_WINNER 146
#define SLOTS 7
enum { WAITING, COUNTDOWN, LIVE, LEAK, OVER }

// Wins every round it can; is weak; dies first; and joins late.
enum { WINNER, WEAK, FIRST, LATE }
new const NAMES[][] = { "Winner", "Weak", "First", "Late" }
// Seconds until the leak, long enough for the first round's checks.
#define LEAK_AFTER 5

enum {
	RUN, CLEAR, CRATES, SAFE, WEAPONS, HAND, AMMO, ARMOUR, IN, LATER, STAYS, NOTHING_LEFT, NO_FRAG, WATCHES, MOVES_ON, LISTED, LEAKS, SHIELD,
	ENDS, WINS, TOLD, AFTER, AGAIN, FRESH, APART, SWEPT, SUICIDE, SITS
}
new const CHECKS[][] = {
	"last man standing runs",
	"nothing lies on its map",
	"its crates hold nothing",
	"nobody is hurt before the round",
	"everyone starts with every weapon",
	"everyone starts with the MP5 in hand",
	"everyone starts with full ammunition",
	"everyone starts with full armour",
	"the web HUD is told who is in the round",
	"who joins during a round watches it",
	"the dead stay dead",
	"the dead leave nothing to take",
	"a kill scores nothing",
	"the dead watch the others",
	"who watches a player who is out moves on to one who isn't",
	"the dead who watch stay on the scoreboard",
	"the leak takes two health a second",
	"the leak leaves armour alone",
	"the leak kills the weakest and leaves one",
	"the last one standing scores a win",
	"the web HUD is told who won",
	"nobody is hurt after the round",
	"everyone is back for the next round",
	"the winner starts the next round fresh",
	"nobody starts inside another player",
	"a round starts without the last one's charges",
	"a suicide takes no win away",
	"who asks to watch sits the next round out"
}

new g_Players[4], g_Slot[SLOTS], g_Round, bool:g_Press, g_Unlisted, Float:g_Before

public plugin_init()
{
	register_plugin("Check: halflife last man standing", "1.0", "Nostalgia Server")
	for (new i = 0; i < sizeof(CHECKS); i++)
		check_expect(CHECKS[i])
	register_message(get_user_msgid("StatusValue"), "on_number")
	register_message(get_user_msgid("TeamInfo"), "on_team")
	register_forward(FM_StartFrame, "on_frame")
	set_cvar_num("nostalgia_leak_after", LEAK_AFTER)
	set_task(1.0, "join")
}

public join()
{
	check_int(CHECKS[RUN], is_plugin_loaded("Last Man Standing") >= 0, 1)
	new name[32], found, full
	for (new entity = MaxClients + 1; entity < global_get(glb_maxEntities); entity++) {
		if (!pev_valid(entity)) continue
		pev(entity, pev_classname, name, charsmax(name))
		if (contain(name, "weapon") == 0 || contain(name, "ammo_") == 0 || contain(name, "item_") == 0) found++
		if (equal(name, "func_breakable") && get_ent_data(entity, "CBreakable", "m_iszSpawnObject")) full++
	}
	check_int(CHECKS[CLEAR], found, 0)
	check_int(CHECKS[CRATES], full, 0)
	for (new i = WINNER; i <= FIRST; i++) bring_in(i)
}

bring_in(which)
{
	new id = engfunc(EngFunc_CreateFakeClient, NAMES[which]), reject[128]
	if (!id) return
	dllfunc(DLLFunc_ClientConnect, id, NAMES[which], "127.0.0.1", reject, charsmax(reject))
	// The winner stands in for a web player.
	if (which == WINNER) set_user_info(id, "_hud", "web")
	dllfunc(DLLFunc_ClientPutInServer, id)
	set_pev(id, pev_flags, pev(id, pev_flags) | FL_FAKECLIENT)
	set_user_info(id, "topcolor", "30")
	g_Players[which] = id
}

public on_number(msg, dest, id)
{
	new slot = get_msg_arg_int(1) - SLOT_PHASE
	if (id != g_Players[WINNER] || slot < 0 || slot >= SLOTS) return
	new before = g_Slot[slot]
	g_Slot[slot] = get_msg_arg_int(2)
	if (slot || g_Slot[0] == before) return
	switch (g_Slot[0]) {
		case COUNTDOWN: if (!g_Round) set_task(1.0, "before_round")
		case LIVE: {
			g_Round++
			set_task(0.5, g_Round == 1 ? "first_round" : g_Round == 2 ? "second_round" : "third_round")
		}
		case LEAK: if (g_Round == 1) set_task(0.5, "leak_begins")
		case OVER: if (g_Round == 1) set_task(0.5, "first_over")
	}
}

public on_team(msg)
{
	new team[16]
	get_msg_arg_string(2, team, charsmax(team))
	if (g_Players[FIRST] && get_msg_arg_int(1) == g_Players[FIRST] && !team[0] && get_msg_block(msg) == BLOCK_NOT) g_Unlisted++
}

public before_round()
{
	new id = g_Players[WEAK]
	ExecuteHamB(Ham_TakeDamage, id, g_Players[WINNER], g_Players[WINNER], 50.0, DMG_BULLET)
	check_float(CHECKS[SAFE], health(id), 100.0)
}

public first_round()
{
	new id = g_Players[WINNER], weapons[32], count
	get_user_weapons(id, weapons, count)
	check_int(CHECKS[WEAPONS], count, 14)
	new hand[32]
	get_weaponname(get_user_weapon(id), hand, charsmax(hand))
	check_string(CHECKS[HAND], hand, "weapon_9mmAR")
	if (carried(id, "weapon_shotgun") == 125 && carried(id, "weapon_gauss") == 100 && carried(id, "weapon_snark") == 15
		&& carried(id, "weapon_9mmAR", "m_iSecondaryAmmoType") == 10) check_pass(CHECKS[AMMO])
	else check_fail(CHECKS[AMMO], "%d shells, %d uranium, %d snarks, %d grenades", carried(id, "weapon_shotgun"), carried(id, "weapon_gauss"),
		carried(id, "weapon_snark"), carried(id, "weapon_9mmAR", "m_iSecondaryAmmoType"))
	check_float(CHECKS[ARMOUR], armour(id), 100.0)
	check_int(CHECKS[IN], g_Slot[SLOT_IN - SLOT_PHASE], bit(WINNER) | bit(WEAK) | bit(FIRST))
	bring_in(LATE)
	ExecuteHamB(Ham_TakeDamage, g_Players[FIRST], id, id, 500.0, DMG_BULLET)
	g_Press = true
	set_task(1.5, "first_is_down")
	set_task(3.2, "first_watches")
}

public first_is_down()
{
	new id = g_Players[FIRST], late = g_Players[LATE]
	check_int(CHECKS[STAYS], pev(id, pev_deadflag) != DEAD_NO && !(g_Slot[SLOT_ALIVE - SLOT_PHASE] & bit(FIRST)), 1)
	check_int(CHECKS[NOTHING_LEFT], find_ent_by_class(-1, "weaponbox"), 0)
	check_int(CHECKS[NO_FRAG], get_user_frags(g_Players[WINNER]), 0)
	check_int(CHECKS[LATER], late && pev(late, pev_iuser1) != 0, 1)
	// As if the late one had followed the first to die.
	set_ent_data_entity(late, "CBasePlayer", "m_hObserverTarget", id)
	set_pev(late, pev_iuser2, id)
}

public first_watches()
{
	check_int(CHECKS[WATCHES], pev(g_Players[FIRST], pev_iuser1) != 0, 1)
	new followed = pev(g_Players[LATE], pev_iuser2)
	check_int(CHECKS[MOVES_ON], followed == g_Players[WINNER] || followed == g_Players[WEAK], 1)
	check_int(CHECKS[LISTED], g_Unlisted, 0)
	g_Press = false
	set_pev(g_Players[WEAK], pev_health, 5.0)
}

public leak_begins()
{
	g_Before = health(g_Players[WINNER])
	set_task(1.0, "leak_goes_on")
}

public leak_goes_on()
{
	check_float(CHECKS[LEAKS], g_Before - health(g_Players[WINNER]), 2.0)
	check_float(CHECKS[SHIELD], armour(g_Players[WINNER]), 100.0)
}

public first_over()
{
	new id = g_Players[WINNER]
	check_int(CHECKS[ENDS], is_user_alive(id) && !is_user_alive(g_Players[WEAK]), 1)
	check_int(CHECKS[WINS], get_user_frags(id), 1)
	check_int(CHECKS[TOLD], g_Slot[SLOT_WINNER - SLOT_PHASE], id)
	new Float:before = health(id)
	ExecuteHamB(Ham_TakeDamage, id, 0, 0, 50.0, DMG_GENERIC)
	check_float(CHECKS[AFTER], health(id), before)
	new charge = create_entity("monster_satchel"), Float:at[3]
	pev(id, pev_origin, at)
	entity_set_origin(charge, at)
	DispatchSpawn(charge)
}

public second_round()
{
	new alive, crowded
	for (new i = 0; i < sizeof(g_Players); i++) {
		new id = g_Players[i]
		if (is_user_alive(id) && !pev(id, pev_iuser1)) alive++
		new Float:at[3], Float:other[3]
		pev(id, pev_origin, at)
		for (new j = 0; j < i; j++) {
			pev(g_Players[j], pev_origin, other)
			if (get_distance_f(at, other) < 32.0) crowded++
		}
	}
	check_int(CHECKS[AGAIN], alive, 4)
	check_int(CHECKS[APART], crowded, 0)
	check_float(CHECKS[FRESH], health(g_Players[WINNER]), 100.0)
	check_int(CHECKS[SWEPT], find_ent_by_class(-1, "monster_satchel"), 0)
	amxclient_cmd(g_Players[LATE], "spectate")
	user_kill(g_Players[WINNER])
	user_kill(g_Players[FIRST])
	check_int(CHECKS[SUICIDE], get_user_frags(g_Players[WINNER]), 1)
}

public third_round()
{
	new late = g_Players[LATE]
	check_int(CHECKS[SITS], pev(late, pev_iuser1) != 0 && g_Slot[SLOT_IN - SLOT_PHASE] == (bit(WINNER) | bit(WEAK) | bit(FIRST)), 1)
}

bit(which)
{
	return 1 << (g_Players[which] - 1)
}

carried(id, const name[], const kind[] = "m_iPrimaryAmmoType")
{
	new weapon = find_ent_by_owner(-1, name, id)
	if (!weapon) return -1
	return get_ent_data(id, "CBasePlayer", "m_rgAmmo", get_ent_data(weapon, "CBasePlayerWeapon", kind))
}

Float:health(id)
{
	new Float:value
	pev(id, pev_health, value)
	return value
}

Float:armour(id)
{
	new Float:value
	pev(id, pev_armorvalue, value)
	return value
}

// A player falls, dies and watches only while it runs commands. The first to die keeps trying to come back.
public on_frame()
{
	new Float:frame, Float:angles[3]
	global_get(glb_frametime, frame)
	for (new i = 0; i < sizeof(g_Players); i++) {
		if (!g_Players[i] || !is_user_connected(g_Players[i])) continue
		set_pev(g_Players[i], pev_fixangle, 0)
		new buttons = i == FIRST && g_Press && random(2) ? IN_JUMP : 0
		engfunc(EngFunc_RunPlayerMove, g_Players[i], angles, 0.0, 0.0, 0.0, buttons, 0, clamp(floatround(frame * 1000.0), 1, 100))
	}
}
