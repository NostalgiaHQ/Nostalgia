// Instagib (nostalgia_instagib.sma) on Half-Life's own cannon: a clear map, what players carry, one hit from a real
// shot, the wait and the uranium after it, a charged shot, and what doesn't hurt. Two fake clients play it, placed
// face to face on open ground.
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "check.inc"

// What the web HUD is told of the wait (nostalgia_instagib.sma).
#define RELOAD_SLOT 139

#define SHOOTER 0
#define TARGET 1
// How far apart they stand.
#define APART 120.0
// How far below the shooter's floor the target's may be: a stair.
#define STEP 18.0

new const NAMES[][] = { "Shooter", "Target" }

enum { RUN, CLEAR, CARRY, URANIUM, BLAST, FALL, OWN, CHARGER, WOUND, SHOT, WAIT, RATE, FULL, NOTHING_LEFT, CROWBAR, CHARGED, CHARGED_WAIT, TOLD }
new const CHECKS[][] = {
	"instagib runs",
	"nothing lies on an instagib map",
	"an instagib player carries the cannon and the crowbar",
	"an instagib cannon starts full",
	"the cannon's blast hurts no one",
	"a fall hurts no one in instagib",
	"a player's own beam spares them",
	"the chargers on the walls are off",
	"a gun on the map keeps its own damage",
	"one shot of the cannon kills",
	"the cannon takes a second to be ready",
	"holding the trigger fires once a second",
	"the cannon never runs dry",
	"the dead leave nothing to take",
	"the crowbar hurts as it always does",
	"a charged shot kills",
	"a charged shot takes its second too",
	"the web HUD is told how long the cannon takes"
}

new g_Players[2], g_Buttons, Float:g_Yaw, g_Shots, g_Deaths, bool:g_Charge, Float:g_ChargedWait = -1.0, g_Told

public plugin_init()
{
	register_plugin("Check: halflife instagib", "1.0", "Nostalgia Server")
	for (new i = 0; i < sizeof(CHECKS); i++)
		check_expect(CHECKS[i])
	register_message(get_user_msgid("StatusValue"), "on_number")
	register_forward(FM_StartFrame, "on_frame")
	RegisterHam(Ham_Killed, "player", "on_killed", 1)
	// After the mode's own hooks, which are there first.
	RegisterHam(Ham_Weapon_PrimaryAttack, "weapon_gauss", "on_shot", 1)
	RegisterHam(Ham_Weapon_WeaponIdle, "weapon_gauss", "on_idle", 1)
	set_task(1.0, "join")
}

public join()
{
	check_int(CHECKS[RUN], is_plugin_loaded("Instagib") >= 0, 1)
	new name[32], found
	for (new entity = MaxClients + 1; entity < global_get(glb_maxEntities); entity++) {
		if (!pev_valid(entity)) continue
		pev(entity, pev_classname, name, charsmax(name))
		if (contain(name, "weapon") == 0 || contain(name, "ammo_") == 0 || contain(name, "item_") == 0) found++
	}
	check_int(CHECKS[CLEAR], found, 0)
	for (new i = 0; i < sizeof(NAMES); i++) {
		new id = engfunc(EngFunc_CreateFakeClient, NAMES[i]), reject[128]
		if (!id) continue
		dllfunc(DLLFunc_ClientConnect, id, NAMES[i], "127.0.0.1", reject, charsmax(reject))
		dllfunc(DLLFunc_ClientPutInServer, id)
		set_pev(id, pev_flags, pev(id, pev_flags) | FL_FAKECLIENT)
		set_user_info(id, "topcolor", "30")
		g_Players[i] = id
	}
	set_task(1.0, "carried")
}

public carried()
{
	new id = g_Players[SHOOTER], to = g_Players[TARGET], weapons[32], count, names[64]
	get_user_weapons(id, weapons, count)
	for (new i = 0; i < count; i++) {
		new name[32]
		get_weaponname(weapons[i], name, charsmax(name))
		format(names, charsmax(names), "%s %s", names, name)
	}
	if (count == 2 && contain(names, "weapon_gauss") >= 0 && contain(names, "weapon_crowbar") >= 0) check_pass(CHECKS[CARRY])
	else check_fail(CHECKS[CARRY], "carries%s", names)
	check_int(CHECKS[URANIUM], uranium(id), 100)

	new cannon = cannon_of(id)
	ExecuteHamB(Ham_TakeDamage, to, cannon, id, 90.0, DMG_BLAST)
	check_float(CHECKS[BLAST], health(to), 100.0)
	ExecuteHamB(Ham_TakeDamage, to, 0, 0, 90.0, DMG_FALL)
	check_float(CHECKS[FALL], health(to), 100.0)
	ExecuteHamB(Ham_TakeDamage, id, id, id, 20.0, DMG_BULLET)
	check_float(CHECKS[OWN], health(id), 100.0)

	new charger = find_ent_by_class(-1, "func_healthcharger")
	set_pev(to, pev_health, 40.0)
	if (charger) ExecuteHamB(Ham_Use, charger, to, to, 1, 1.0)
	if (charger) check_float(CHECKS[CHARGER], health(to), 40.0)
	else check_fail(CHECKS[CHARGER], "this map has none to try")
	set_pev(to, pev_health, 100.0)
	new gun = create_entity("info_target")
	ExecuteHamB(Ham_TakeDamage, to, gun, id, 10.0, DMG_BULLET)
	check_float(CHECKS[WOUND], health(to), 90.0)
	remove_entity(gun)

	if (!face_off()) {
		check_fail(CHECKS[SHOT], "no open ground to stand on")
		return
	}
	g_Shots = 0
	g_Buttons = IN_ATTACK
	set_task(2.6, "shot")
}

// Three shots fit in 2.6 seconds, at 0, 1 and 2; the game's own cannon would fire 13.
public shot()
{
	g_Buttons = 0
	check_int(CHECKS[SHOT], g_Deaths, 1)
	check_int(CHECKS[RATE], g_Shots, 3)
	check_int(CHECKS[FULL], uranium(g_Players[SHOOTER]), 100)
	check_int(CHECKS[NOTHING_LEFT], find_ent_by_class(-1, "weaponbox"), 0)
	set_task(0.5, "swing")
}

public swing()
{
	new id = g_Players[SHOOTER], to = g_Players[TARGET]
	revive()
	ExecuteHamB(Ham_TakeDamage, to, id, id, 10.0, DMG_CLUB)
	check_float(CHECKS[CROWBAR], health(to), 90.0)
	set_pev(to, pev_health, 100.0)
	set_task(1.5, "charge")
}

public charge()
{
	revive()
	if (!face_off()) {
		check_fail(CHECKS[CHARGED], "no open ground to stand on")
		return
	}
	g_Deaths = 0
	g_Charge = true
	g_Buttons = IN_ATTACK2
	set_task(1.0, "let_go")
	set_task(2.0, "charged")
}

public let_go()
{
	g_Buttons = 0
}

public charged()
{
	check_int(CHECKS[CHARGED], g_Deaths, 1)
	check_float(CHECKS[CHARGED_WAIT], g_ChargedWait, 1.0)
	check_int(CHECKS[TOLD], g_Told, 1000)
}

public on_number(msg, dest, id)
{
	if (id == g_Players[SHOOTER] && get_msg_arg_int(1) == RELOAD_SLOT) g_Told = get_msg_arg_int(2)
}

public on_killed(id)
{
	if (id == g_Players[TARGET]) g_Deaths++
}

public on_shot(cannon)
{
	if (!g_Shots) check_float(CHECKS[WAIT], Float:get_ent_data_float(cannon, "CBasePlayerWeapon", "m_flNextPrimaryAttack"), 1.0)
	g_Shots++
}

// The first think after the trigger is let go fires; the weapon's wait is what the mode then set.
public on_idle(cannon)
{
	if (!g_Charge || g_Buttons || g_ChargedWait >= 0.0 || get_ent_data(cannon, "CBaseEntity", "m_fInAttack")) return
	g_ChargedWait = Float:get_ent_data_float(cannon, "CBasePlayerWeapon", "m_flNextPrimaryAttack")
}

cannon_of(id)
{
	return find_ent_by_owner(-1, "weapon_gauss", id)
}

uranium(id)
{
	new cannon = cannon_of(id)
	if (!cannon) return -1
	return get_ent_data(id, "CBasePlayer", "m_rgAmmo", get_ent_data(cannon, "CBasePlayerWeapon", "m_iPrimaryAmmoType"))
}

Float:health(id)
{
	new Float:value
	pev(id, pev_health, value)
	return value
}

revive()
{
	for (new i = 0; i < sizeof(g_Players); i++)
		if (!is_user_alive(g_Players[i])) ExecuteHamB(Ham_Spawn, g_Players[i])
}

// Stands the target in front of the shooter, on floor where a player fits and with nothing between them.
bool:face_off()
{
	new Float:from[3], Float:to[3]
	pev(g_Players[SHOOTER], pev_origin, from)
	for (new step = 0; step < 16; step++) {
		g_Yaw = step * 22.5
		to[0] = from[0] + APART * floatcos(g_Yaw, degrees)
		to[1] = from[1] + APART * floatsin(g_Yaw, degrees)
		to[2] = from[2] + 1.0
		new trace = create_tr2(), Float:fraction
		engfunc(EngFunc_TraceHull, from, to, IGNORE_MONSTERS, HULL_HUMAN, g_Players[SHOOTER], trace)
		get_tr2(trace, TR_flFraction, fraction)
		new bool:open = fraction == 1.0 && !get_tr2(trace, TR_StartSolid)
		if (open) {
			// Beside a ledge the target would fall out of the beam's way while the cannon charges.
			new Float:under[3]
			under = to
			under[2] -= STEP
			engfunc(EngFunc_TraceHull, to, under, IGNORE_MONSTERS, HULL_HUMAN, g_Players[SHOOTER], trace)
			get_tr2(trace, TR_flFraction, fraction)
			open = fraction < 1.0
		}
		free_tr2(trace)
		if (!open) continue
		engfunc(EngFunc_SetOrigin, g_Players[TARGET], to)
		set_pev(g_Players[TARGET], pev_velocity, Float:{ 0.0, 0.0, 0.0 })
		return true
	}
	return false
}

// A player moves, shoots and falls only while it runs commands. Only the shooter holds buttons.
public on_frame()
{
	new Float:frame, Float:angles[3]
	global_get(glb_frametime, frame)
	angles[1] = g_Yaw
	for (new i = 0; i < sizeof(g_Players); i++) {
		if (!g_Players[i] || !is_user_connected(g_Players[i])) continue
		// Set as a player spawns until their client is told, which a fake one never is; it holds the view still.
		set_pev(g_Players[i], pev_fixangle, 0)
		engfunc(EngFunc_RunPlayerMove, g_Players[i], angles, 0.0, 0.0, 0.0, i == SHOOTER ? g_Buttons : 0, 0,
			clamp(floatround(frame * 1000.0), 1, 100))
	}
}
