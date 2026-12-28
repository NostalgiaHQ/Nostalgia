// AMX Mod X on our Half-Life library: the modules' hooks and natives against a player and weapons of the game's own.
// Its virtual functions and members aren't where upstream's gamedata says (native/halflife_gamedata.py), so each hook
// here is from another part of the virtual table, up to its end, and each member is one the game itself wrote.
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "check.inc"

// hlsdk-portable's dlls/weapons.h.
const WEAPON_PYTHON_ID = 3
const PYTHON_GIVE = 6

new g_Bot, g_Buttons
new g_Spawns, g_Deaths, g_Attacker, Float:g_Damage, g_DamageBits
new bool:g_PreThink, bool:g_Deploy, bool:g_Attack, bool:g_Impulse, bool:g_DeathMessage, bool:g_Respawn

public plugin_init()
{
	register_plugin("Check: halflife", "1.0", "Nostalgia Server")
	check_expect("halflife game folder")
	check_expect("halflife weapon member")
	check_expect("halflife weapon member set by a subclass")
	check_expect("halflife item respawn hook")
	check_expect("halflife spawn hook")
	check_expect("halflife player prethink hook")
	check_expect("halflife last virtual function hook")
	check_expect("halflife weapon deploy hook")
	check_expect("halflife weapon attack hook")
	check_expect("halflife player member")
	check_expect("halflife items given and taken")
	check_expect("halflife damage hook")
	check_expect("halflife damage changed by a hook")
	check_expect("halflife killed hook")
	check_expect("halflife death message")
	check_expect("halflife spawn again")

	RegisterHam(Ham_Spawn, "player", "on_spawn", 1)
	RegisterHam(Ham_TakeDamage, "player", "on_damage")
	RegisterHam(Ham_Killed, "player", "on_killed", 1)
	RegisterHam(Ham_Player_PreThink, "player", "on_prethink")
	RegisterHam(Ham_Player_ImpulseCommands, "player", "on_impulse")
	RegisterHam(Ham_Item_Deploy, "weapon_357", "on_deploy", 1)
	RegisterHam(Ham_Weapon_PrimaryAttack, "weapon_357", "on_attack")
	RegisterHam(Ham_Respawn, "weapon_357", "on_respawn", 1)
	register_event("DeathMsg", "on_death_message", "a")
	register_forward(FM_StartFrame, "on_frame")
}

public plugin_cfg()
{
	new folder[32]
	get_modname(folder, charsmax(folder))
	check_string("halflife game folder", folder, "valve")

	new python = engfunc(EngFunc_CreateNamedEntity, engfunc(EngFunc_AllocString, "weapon_357"))
	dllfunc(DLLFunc_Spawn, python)
	check_int("halflife weapon member", get_ent_data(python, "CBasePlayerItem", "m_iId"), WEAPON_PYTHON_ID)
	check_int("halflife weapon member set by a subclass", get_ent_data(python, "CBasePlayerWeapon", "m_iDefaultAmmo"),
		PYTHON_GIVE)
	// Respawn is the first function upstream has in the wrong place. It makes a copy of the weapon.
	new copy = ExecuteHamB(Ham_Respawn, python)
	new name[32]
	if (pev_valid(copy)) pev(copy, pev_classname, name, charsmax(name))
	if (g_Respawn && copy != python && equal(name, "weapon_357")) check_pass("halflife item respawn hook")
	else check_fail("halflife item respawn hook", "hook %d, entity %d of %d, class ^"%s^"", g_Respawn, copy, python, name)

	// Players join after the first frames.
	set_task(1.0, "join")
}

public join()
{
	g_Bot = engfunc(EngFunc_CreateFakeClient, "Nostalgia Server check")
	if (!g_Bot) {
		check_fail("halflife spawn hook", "could not create a fake client")
		return
	}
	// As bot plugins do: the game builds its player, which clears the fake client flag, so it is set again.
	new reject[128]
	dllfunc(DLLFunc_ClientConnect, g_Bot, "Nostalgia Server check", "127.0.0.1", reject, charsmax(reject))
	dllfunc(DLLFunc_ClientPutInServer, g_Bot)
	set_pev(g_Bot, pev_flags, pev(g_Bot, pev_flags) | FL_FAKECLIENT)
	set_user_info(g_Bot, "model", "gordon")
	set_task(0.5, "joined")
}

public joined()
{
	if (!is_user_alive(g_Bot)) {
		check_fail("halflife spawn hook", "the fake client %d is not alive", g_Bot)
		return
	}
	check_int("halflife spawn hook", g_Spawns, 1)
	if (g_PreThink) check_pass("halflife player prethink hook")
	else check_fail("halflife player prethink hook", "not called")

	strip_user_weapons(g_Bot)
	new none = get_user_weapon(g_Bot)
	give_item(g_Bot, "weapon_357")
	give_item(g_Bot, "ammo_357")
	if (!none && user_has_weapon(g_Bot, WEAPON_PYTHON_ID)) check_pass("halflife items given and taken")
	else check_fail("halflife items given and taken", "weapon %d before, %d after", none, get_user_weapon(g_Bot))
	engclient_cmd(g_Bot, "weapon_357")
	g_Buttons = IN_ATTACK
	set_task(2.0, "attacked")
}

public attacked()
{
	g_Buttons = 0
	if (g_Deploy) check_pass("halflife weapon deploy hook")
	else check_fail("halflife weapon deploy hook", "not called")
	if (g_Attack) check_pass("halflife weapon attack hook")
	else check_fail("halflife weapon attack hook", "not called")
	// The game runs these once a drawn weapon is ready.
	if (g_Impulse) check_pass("halflife last virtual function hook")
	else check_fail("halflife last virtual function hook", "not called")
	new item = get_ent_data_entity(g_Bot, "CBasePlayer", "m_pActiveItem")
	new name[32]
	if (pev_valid(item)) pev(item, pev_classname, name, charsmax(name))
	check_string("halflife player member", name, "weapon_357")

	set_pev(g_Bot, pev_health, 100.0)
	set_pev(g_Bot, pev_armorvalue, 0.0)
	// The hook halves it.
	ExecuteHamB(Ham_TakeDamage, g_Bot, 0, g_Bot, 40.0, DMG_FALL)
	if (g_Attacker == g_Bot && g_Damage == 40.0 && g_DamageBits == DMG_FALL) check_pass("halflife damage hook")
	else check_fail("halflife damage hook", "attacker %d, damage %f, bits %d", g_Attacker, g_Damage, g_DamageBits)
	new Float:health
	pev(g_Bot, pev_health, health)
	check_float("halflife damage changed by a hook", health, 80.0)

	ExecuteHamB(Ham_TakeDamage, g_Bot, 0, g_Bot, 1000.0, DMG_FALL)
	set_task(0.5, "died")
}

public died()
{
	if (g_Deaths == 1 && !is_user_alive(g_Bot)) check_pass("halflife killed hook")
	else check_fail("halflife killed hook", "%d deaths, alive %d", g_Deaths, is_user_alive(g_Bot))
	if (g_DeathMessage) check_pass("halflife death message")
	else check_fail("halflife death message", "not seen")
	new before = g_Spawns
	ExecuteHamB(Ham_Spawn, g_Bot)
	if (is_user_alive(g_Bot) && g_Spawns == before + 1) check_pass("halflife spawn again")
	else check_fail("halflife spawn again", "alive %d, %d spawns after %d", is_user_alive(g_Bot), g_Spawns, before)
}

// A player thinks and shoots only while it runs commands.
public on_frame()
{
	if (!g_Bot || !is_user_connected(g_Bot)) return
	new Float:frame
	global_get(glb_frametime, frame)
	engfunc(EngFunc_RunPlayerMove, g_Bot, Float:{0.0, 0.0, 0.0}, 0.0, 0.0, 0.0, g_Buttons, 0,
		clamp(floatround(frame * 1000.0), 1, 100))
}

public on_spawn(id) if (id == g_Bot || !g_Bot) g_Spawns++
public on_prethink(id) g_PreThink = true
public on_impulse(id) g_Impulse = true
public on_deploy(item) g_Deploy = true
public on_attack(item) g_Attack = true
public on_respawn(item) g_Respawn = true
public on_death_message() g_DeathMessage = true
public on_killed(victim, attacker, gib) g_Deaths++

public on_damage(victim, inflictor, attacker, Float:damage, bits)
{
	if (g_Attacker) return
	g_Attacker = attacker
	g_Damage = damage
	g_DamageBits = bits
	SetHamParamFloat(4, damage / 2.0)
}
