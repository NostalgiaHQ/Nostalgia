// Realism on a Day of Defeat server: a bullet hurts a team mate, no message names who killed whom, a fallen player's view
// goes black and is clear again once they are back or only watch, and the web HUD is told of the mode.
#define DAYOFDEFEAT
#include <amxmodx>
#include <engine>
#include <fakemeta>
#include <hamsandwich>
#include "check.inc"
#include "check_dod_player.inc"
#include "nostalgia_hud.inc"

#define ANN 0
#define BEN 1
#define MATE 2
#define SLOT_REALISM 163
#define TASK_IN 100

new const NAMES[][] = { "Ann", "Ben", "Mate" }
new const TEAMS[] = { DOD_ALLIES, DOD_AXIS, DOD_ALLIES }
new const CLASSES[][] = { "", "cls_garand", "cls_k98" }

enum { TOLD, HURTS, QUIET, BLACK, CLEAR, WATCHER }
new const CHECKS[][] = {
	"realism tells the web HUD of itself",
	"a bullet hurts a team mate in realism",
	"realism tells nobody who killed whom",
	"a fallen player sees black in realism",
	"a player who is back sees again",
	"a fallen player who leaves their side sees again"
}

new g_Players[3], g_Tries, g_Told, g_Deaths
// How black each player's view was made last.
new g_Alpha[MAX_PLAYERS + 1]

public plugin_init()
{
	register_plugin("Check: day of defeat realism", "1.0", "Nostalgia Server")
	for (new i = 0; i < sizeof(CHECKS); i++)
		check_expect(CHECKS[i])
	register_message(nostalgia_hud_message(), "told")
	register_event("ScreenFade", "faded", "b")
	register_event("DeathMsg", "death", "a")
	register_forward(FM_StartFrame, "on_frame")
	set_task(1.0, "start")
}

public start()
{
	for (new i = 0; i < sizeof(NAMES); i++) {
		g_Players[i] = dod_connect(NAMES[i])
		set_user_info(g_Players[i], "_hud", "web")
	}
	set_task(0.5, "people")
}

public people()
{
	for (new i = 0; i < sizeof(NAMES); i++) {
		dod_join(g_Players[i], TEAMS[i], CLASSES[TEAMS[i]])
		// The plugin tells people only.
		set_pev(g_Players[i], pev_flags, pev(g_Players[i], pev_flags) & ~FL_FAKECLIENT)
	}
	set_task(0.25, "all_in", TASK_IN, _, _, "b")
}

public all_in()
{
	new in
	for (new i = 0; i < sizeof(NAMES); i++)
		in += is_user_alive(g_Players[i])
	if (in < sizeof(NAMES) && ++g_Tries < 120) return
	remove_task(TASK_IN)
	set_task(1.5, "play")
}

public play()
{
	check_int(CHECKS[TOLD], g_Told, 1)
	new Float:before, Float:after, mate = g_Players[MATE]
	pev(mate, pev_health, before)
	ExecuteHamB(Ham_TakeDamage, mate, g_Players[ANN], g_Players[ANN], 20.0, DMG_BULLET)
	pev(mate, pev_health, after)
	if (after < before) check_pass(CHECKS[HURTS])
	else check_fail(CHECKS[HURTS], "health %f, then %f", before, after)
	ExecuteHamB(Ham_TakeDamage, g_Players[BEN], g_Players[ANN], g_Players[ANN], 900.0, DMG_BULLET)
	// Late enough for the game to have let the fallen watch, and before the next wave.
	set_task(4.5, "fallen")
}

public fallen()
{
	check_int(CHECKS[QUIET], g_Deaths, 0)
	new ben = g_Players[BEN]
	check_int(CHECKS[BLACK], g_Alpha[ben], 255)
	dod_spawn(ben)
	set_task(0.2, "returned")
}

public returned()
{
	check_int(CHECKS[CLEAR], g_Alpha[g_Players[BEN]], 0)
	ExecuteHamB(Ham_TakeDamage, g_Players[BEN], g_Players[ANN], g_Players[ANN], 900.0, DMG_BULLET)
	set_task(2.0, "leave")
}

public leave()
{
	new ben = g_Players[BEN], was = g_Alpha[ben]
	engclient_cmd(ben, "jointeam", "3")
	g_Tries = was
	set_task(1.5, "left")
}

public left()
{
	new ben = g_Players[BEN]
	if (g_Tries == 255 && !g_Alpha[ben] && pev(ben, pev_team) == DOD_SPECTATORS) check_pass(CHECKS[WATCHER])
	else check_fail(CHECKS[WATCHER], "black %d, then %d, team %d", g_Tries, g_Alpha[ben], pev(ben, pev_team))
}

// Its last byte is how much of the colour covers the view.
public faded(id)
{
	g_Alpha[id] = read_data(7)
}

public death()
{
	g_Deaths++
}

public told(msg, dest, id)
{
	if (id == g_Players[ANN] && get_msg_arg_int(1) == SLOT_REALISM) g_Told = get_msg_arg_int(2)
}

public on_frame()
{
	for (new i = 0; i < sizeof(g_Players); i++)
		if (g_Players[i] && is_user_connected(g_Players[i])) dod_think(g_Players[i])
}
