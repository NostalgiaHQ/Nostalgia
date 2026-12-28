// Instagib for Half-Life Deathmatch, Nostalgia Server's own. Everyone has the tau cannon and the crowbar, and one hit
// from the cannon kills. It never runs dry, and takes a second to be ready again. A charged shot still throws the
// shooter back, as the game has it, and so works as a jump; no blast hurts anyone and no fall does. Nothing lies on the
// map to take, so nobody can heal. The crowbar hurts as it always does.
//
// It hooks the game's own cannon (dlls/gauss.cpp) rather than bring one: a beam that touches a body is DMG_BULLET, and
// the blast where it bounces or comes through a wall is DMG_BLAST, from the cannon. The player's game predicts its own
// shots and hears of the longer wait with the server's next answer, before the cannon's own fifth of a second is over.
// Our web client draws that wait round the crosshair, so it is told how long it is.
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "nostalgia_hud.inc"

#define TASK_HELLO 4400
// Seconds between two shots, and what one hit does.
#define RELOAD_SECONDS 1.0
// StatusValue slot that tells a player's web HUD those seconds, in milliseconds (apps/web/lib/game/halflife/cannon.ts).
#define RELOAD_SLOT 139
#define DEADLY 1000.0
// The most uranium a player carries: what the cannon always has.
#define URANIUM 100

new const EQUIP[] = "game_player_equip"
new const CANNON[] = "weapon_gauss"
new const CROWBAR[] = "weapon_crowbar"
// What lies on a map to take, by how its class names start.
new const LOOT[][] = { "weapon_", "weaponbox", "ammo_", "item_" }

// The cannon was charging before it had its think.
new bool:g_Charging
new g_MsgStatusValue

public plugin_init()
{
	register_plugin("Instagib", "1.0", "Nostalgia Server")
	RegisterHam(Ham_Spawn, "player", "spawned", 1)
	RegisterHam(Ham_Killed, "player", "killed", 1)
	RegisterHam(Ham_TakeDamage, "player", "hurt")
	RegisterHam(Ham_Weapon_PrimaryAttack, CANNON, "fired", 1)
	RegisterHam(Ham_Weapon_SecondaryAttack, CANNON, "charged", 1)
	RegisterHam(Ham_Weapon_WeaponIdle, CANNON, "idle_begins")
	RegisterHam(Ham_Weapon_WeaponIdle, CANNON, "idle_ends", 1)
	// The chargers on the walls.
	RegisterHam(Ham_Use, "func_healthcharger", "out_of_use")
	RegisterHam(Ham_Use, "func_recharge", "out_of_use")
	register_clcmd("drop", "no_drop")
	g_MsgStatusValue = get_user_msgid("StatusValue")
	register_event("ResetHUD", "reset_hud", "b")
	clear_map()
	arm_everyone()
	server_print("[Nostalgia] Instagib ready")
}

clear_map()
{
	new name[32], last = global_get(glb_maxEntities)
	for (new entity = MaxClients + 1; entity < last; entity++) {
		if (!pev_valid(entity)) continue
		pev(entity, pev_classname, name, charsmax(name))
		if (equal(name, EQUIP)) {
			remove_entity(entity)
			continue
		}
		for (new i = 0; i < sizeof(LOOT); i++) {
			if (!equal(name, LOOT[i], strlen(LOOT[i]))) continue
			remove_entity(entity)
			break
		}
	}
}

// The game gives its own crowbar and pistol only on a map with no entity like this one.
arm_everyone()
{
	new equip = create_entity(EQUIP)
	if (!equip) return
	DispatchKeyValue(equip, CANNON, "1")
	DispatchKeyValue(equip, CROWBAR, "1")
	DispatchSpawn(equip)
}

public client_putinserver(id)
{
	if (!is_user_bot(id)) set_task(4.0, "hello", TASK_HELLO + id)
}

// Sent once the player's game can hear it, and at each spawn.
public reset_hud(id)
{
	nostalgia_send_slot(id, g_MsgStatusValue, RELOAD_SLOT, floatround(RELOAD_SECONDS * 1000.0))
}

public client_disconnected(id)
{
	remove_task(TASK_HELLO + id)
}

public hello(task)
{
	new id = task - TASK_HELLO
	if (is_user_connected(id))
		client_print(id, print_chat, "Instagib: one shot kills. Charge the cannon and fire at the floor to jump higher.")
}

public spawned(id)
{
	// Not is_user_alive: a player's first spawn is a part of joining, before AMX Mod X counts them in the game.
	if (pev(id, pev_deadflag) != DEAD_NO || pev(id, pev_iuser1)) return
	new cannon = find_ent_by_owner(-1, CANNON, id)
	if (cannon) refill(cannon, id)
}

// The dead leave nothing behind to take.
public killed(id)
{
	strip_user_weapons(id)
}

public hurt(victim, inflictor, attacker, Float:damage, type)
{
	if (type & DMG_FALL) return HAM_SUPERCEDE
	if (attacker < 1 || attacker > MaxClients) return HAM_IGNORED
	if (type & DMG_BLAST) return is_cannon(inflictor) ? HAM_SUPERCEDE : HAM_IGNORED
	// A gun on the map names itself as what hit, and keeps its own damage.
	if (inflictor != attacker || !(type & DMG_BULLET)) return HAM_IGNORED
	// A beam that bounced back to who fired it.
	if (victim == attacker) return HAM_SUPERCEDE
	SetHamParamFloat(4, DEADLY)
	return HAM_HANDLED
}

public fired(cannon)
{
	new id = holder(cannon)
	// Under water it only clicks.
	if (!id || pev(id, pev_waterlevel) == 3) return
	reload(cannon, id)
}

// Holding a charge burns uranium.
public charged(cannon)
{
	new id = holder(cannon)
	if (id) refill(cannon, id)
}

// The charged shot leaves as the trigger is let go, in the cannon's own think.
public idle_begins(cannon)
{
	g_Charging = get_ent_data(cannon, "CBaseEntity", "m_fInAttack") != 0
}

public idle_ends(cannon)
{
	if (!g_Charging || get_ent_data(cannon, "CBaseEntity", "m_fInAttack")) return
	g_Charging = false
	new id = holder(cannon)
	if (id) reload(cannon, id)
}

public out_of_use(entity)
{
	return HAM_SUPERCEDE
}

public no_drop(id)
{
	return PLUGIN_HANDLED
}

bool:is_cannon(entity)
{
	if (entity <= MaxClients || !pev_valid(entity)) return false
	new name[32]
	pev(entity, pev_classname, name, charsmax(name))
	return bool:equal(name, CANNON)
}

holder(cannon)
{
	new id = get_ent_data_entity(cannon, "CBasePlayerItem", "m_pPlayer")
	return id >= 1 && id <= MaxClients && is_user_alive(id) ? id : 0
}

reload(cannon, id)
{
	set_ent_data_float(cannon, "CBasePlayerWeapon", "m_flNextPrimaryAttack", RELOAD_SECONDS)
	set_ent_data_float(cannon, "CBasePlayerWeapon", "m_flNextSecondaryAttack", RELOAD_SECONDS)
	refill(cannon, id)
}

refill(cannon, id)
{
	new kind = get_ent_data(cannon, "CBasePlayerWeapon", "m_iPrimaryAmmoType")
	if (kind > 0) set_ent_data(id, "CBasePlayer", "m_rgAmmo", URANIUM, kind)
}
