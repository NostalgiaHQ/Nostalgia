// AMX Mod X on our Day of Defeat library: the modules' hooks and natives against a player and weapons of the game's own.
// Its virtual functions and members are where native/library_gamedata.py measured them, so each hook here is from another
// part of the virtual table, up to its end, and each member is one the game itself wrote.
#include <amxmodx>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include "check.inc"
#include "check_dod_player.inc"

// Day of Defeat's cl_dll/dod_shared.h, and the clip of dlls/wpn_shared/garand.cpp.
const WEAPON_GARAND_ID = 5
const GARAND_CLIP = 8

enum {
	FOLDER, WEAPON, SPAWN, TEAM, PRETHINK, LAST, DEPLOY, ACTIVE, CLIP, ATTACK, DAMAGE, HALVED, KILLED, MESSAGE, AGAIN
}
new const CHECKS[][] = {
	"dod game folder",
	"dod weapon member",
	"dod spawn hook",
	"dod player's team",
	"dod player prethink hook",
	"dod last virtual function hook",
	"dod weapon deploy hook",
	"dod player member",
	"dod weapon clip member",
	"dod weapon attack hook",
	"dod damage hook",
	"dod damage changed by a hook",
	"dod killed hook",
	"dod death message",
	"dod spawn again"
}

new g_Bot, g_Enemy, g_Buttons, g_Waited, bool:g_Running
new g_Spawns, g_Deaths, g_Attacker, Float:g_Damage, g_DamageBits
new bool:g_PreThink, bool:g_Deploy, bool:g_Attack, bool:g_Impulse, bool:g_DeathMessage

public plugin_init()
{
	register_plugin("Check: day of defeat", "1.0", "Nostalgia Server")
	for (new i = 0; i < sizeof(CHECKS); i++)
		check_expect(CHECKS[i])
	RegisterHam(Ham_Spawn, "player", "on_spawn", 1)
	RegisterHam(Ham_TakeDamage, "player", "on_damage")
	RegisterHam(Ham_Killed, "player", "on_killed", 1)
	RegisterHam(Ham_Player_PreThink, "player", "on_prethink")
	RegisterHam(Ham_Player_ImpulseCommands, "player", "on_impulse")
	RegisterHam(Ham_Item_Deploy, "weapon_garand", "on_deploy", 1)
	RegisterHam(Ham_Weapon_PrimaryAttack, "weapon_garand", "on_attack")
	register_event("DeathMsg", "on_death_message", "a", "3=0")
	register_event("RoundState", "on_running", "a", "1=1")
	register_forward(FM_StartFrame, "on_frame")
}

public plugin_cfg()
{
	new folder[32]
	get_modname(folder, charsmax(folder))
	check_string(CHECKS[FOLDER], folder, "dod")
	new garand = engfunc(EngFunc_CreateNamedEntity, engfunc(EngFunc_AllocString, "weapon_garand"))
	dllfunc(DLLFunc_Spawn, garand)
	check_int(CHECKS[WEAPON], get_ent_data(garand, "CBasePlayerItem", "m_iId"), WEAPON_GARAND_ID)
	engfunc(EngFunc_RemoveEntity, garand)
	// Players join after the first frames.
	set_task(1.0, "join")
}

public join()
{
	g_Bot = dod_connect("Nostalgia Server check")
	// Nobody can shoot until a round runs, which takes a player on each side.
	g_Enemy = dod_connect("Enemy")
	if (!g_Bot || !g_Enemy) {
		check_fail(CHECKS[SPAWN], "could not create the fake clients")
		return
	}
	// AMX Mod X passes a player's commands on once it counts them, on the next frame.
	set_task(0.5, "choose")
}

public choose()
{
	g_Spawns = 0
	dod_join(g_Bot, DOD_ALLIES, "cls_garand")
	dod_join(g_Enemy, DOD_AXIS, "cls_k98")
	set_task(0.5, "wait_for_wave")
}

public wait_for_wave()
{
	if (!is_user_alive(g_Bot) || !g_Running) {
		if (++g_Waited > 70) check_fail(CHECKS[SPAWN], "after 35 seconds: alive %d, a round runs %d", is_user_alive(g_Bot), g_Running)
		else set_task(0.5, "wait_for_wave")
		return
	}
	if (g_Spawns) check_pass(CHECKS[SPAWN])
	else check_fail(CHECKS[SPAWN], "not called")
	check_int(CHECKS[TEAM], get_user_team(g_Bot), DOD_ALLIES)
	if (g_PreThink) check_pass(CHECKS[PRETHINK])
	else check_fail(CHECKS[PRETHINK], "not called")
	engclient_cmd(g_Bot, "weapon_garand")
	set_task(1.5, "attack")
}

public attack()
{
	g_Buttons = IN_ATTACK
	set_task(1.0, "attacked")
}

public attacked()
{
	g_Buttons = 0
	if (g_Deploy) check_pass(CHECKS[DEPLOY])
	else check_fail(CHECKS[DEPLOY], "not called")
	if (g_Attack) check_pass(CHECKS[ATTACK])
	else check_fail(CHECKS[ATTACK], "not called")
	// The game runs these once a drawn weapon is ready.
	if (g_Impulse) check_pass(CHECKS[LAST])
	else check_fail(CHECKS[LAST], "not called")
	new item = get_ent_data_entity(g_Bot, "CBasePlayer", "m_pActiveItem"), name[32]
	if (pev_valid(item)) pev(item, pev_classname, name, charsmax(name))
	check_string(CHECKS[ACTIVE], name, "weapon_garand")
	new clip = pev_valid(item) ? get_ent_data(item, "CBasePlayerWeapon", "m_iClip") : -1
	if (clip >= 0 && clip < GARAND_CLIP) check_pass(CHECKS[CLIP])
	else check_fail(CHECKS[CLIP], "%d rounds are left after shooting", clip)

	set_pev(g_Bot, pev_health, 100.0)
	g_Attacker = -1
	// The hook halves it.
	ExecuteHamB(Ham_TakeDamage, g_Bot, 0, g_Bot, 40.0, DMG_FALL)
	if (g_Attacker == g_Bot && g_Damage == 40.0 && g_DamageBits == DMG_FALL) check_pass(CHECKS[DAMAGE])
	else check_fail(CHECKS[DAMAGE], "attacker %d, damage %f, bits %d", g_Attacker, g_Damage, g_DamageBits)
	new Float:health
	pev(g_Bot, pev_health, health)
	check_float(CHECKS[HALVED], health, 80.0)

	ExecuteHamB(Ham_TakeDamage, g_Bot, 0, 0, 1000.0, DMG_FALL)
	set_task(0.5, "died")
}

public died()
{
	if (g_Deaths == 1 && !is_user_alive(g_Bot)) check_pass(CHECKS[KILLED])
	else check_fail(CHECKS[KILLED], "%d deaths, alive %d", g_Deaths, is_user_alive(g_Bot))
	if (g_DeathMessage) check_pass(CHECKS[MESSAGE])
	else check_fail(CHECKS[MESSAGE], "not seen")
	new before = g_Spawns
	dod_spawn(g_Bot)
	if (is_user_alive(g_Bot) && g_Spawns == before + 1) check_pass(CHECKS[AGAIN])
	else check_fail(CHECKS[AGAIN], "alive %d, %d spawns after %d", is_user_alive(g_Bot), g_Spawns, before)
}

public on_frame()
{
	if (g_Bot && is_user_connected(g_Bot)) dod_think(g_Bot, g_Buttons)
	if (g_Enemy && is_user_connected(g_Enemy)) dod_think(g_Enemy)
}

public on_running() g_Running = true
public on_spawn(id) if (id == g_Bot) g_Spawns++
public on_prethink(id) g_PreThink = true
public on_impulse(id) g_Impulse = true
public on_deploy(item) g_Deploy = true
public on_attack(item) g_Attack = true
public on_death_message() g_DeathMessage = true
public on_killed(victim, attacker, gib) g_Deaths++

public on_damage(victim, inflictor, attacker, Float:damage, bits)
{
	if (g_Attacker >= 0) return
	g_Attacker = attacker
	g_Damage = damage
	g_DamageBits = bits
	SetHamParamFloat(4, damage / 2.0)
}
