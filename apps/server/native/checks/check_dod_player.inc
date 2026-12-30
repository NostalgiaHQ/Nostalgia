// Players for the checks on a Day of Defeat server: fake clients that join a team and choose a class as people do, by the
// game's own commands, and then wait for its next wave.
#if defined _nostalgia_check_dod_player_included
	#endinput
#endif
#define _nostalgia_check_dod_player_included

#include <amxmodx>
#include <fakemeta>
#include <hamsandwich>

#define DOD_ALLIES 1
#define DOD_AXIS 2
#define DOD_SPECTATORS 3

// A fake client the game has made a player of, or 0. As bot plugins do: that clears the fake client flag, so it is set
// again. `password` goes in its userinfo before it connects.
stock dod_connect(const name[], const password[] = "")
{
	new id = engfunc(EngFunc_CreateFakeClient, name), reject[128]
	if (!id)
		return 0
	if (password[0])
		engfunc(EngFunc_SetClientKeyValue, id, engfunc(EngFunc_GetInfoKeyBuffer, id), "_pw", password)
	dllfunc(DLLFunc_ClientConnect, id, name, "127.0.0.1", reject, charsmax(reject))
	dllfunc(DLLFunc_ClientPutInServer, id)
	set_pev(id, pev_flags, pev(id, pev_flags) | FL_FAKECLIENT)
	// The change of a key makes AMX Mod X count the client.
	set_user_info(id, "topcolor", "30")
	return id
}

stock dod_join(id, team, const class[])
{
	new number[2]
	num_to_str(team, number, charsmax(number))
	engclient_cmd(id, "jointeam", number)
	engclient_cmd(id, class)
}

// Brings a player back to life now, not with the next wave. The dead watch, and the game leaves a player who does.
stock dod_spawn(id)
{
	set_pev(id, pev_iuser1, 0)
	set_pev(id, pev_iuser2, 0)
	set_ent_data(id, "CBasePlayer", "m_bIsObserver", 0)
	ExecuteHamB(Ham_Spawn, id)
}

// Runs a player's commands for this frame: only then does it think, shoot, die and come back.
stock dod_think(id, buttons = 0)
{
	new Float:frame
	global_get(glb_frametime, frame)
	engfunc(EngFunc_RunPlayerMove, id, Float:{ 0.0, 0.0, 0.0 }, 0.0, 0.0, 0.0, buttons, 0,
		clamp(floatround(frame * 1000.0), 1, 100))
}
