// Snipers Only on a Day of Defeat server: the game takes a player who chooses the sniper, refuses every other class, and
// makes one who leaves the choice to it a sniper too, on either side.
#define DAYOFDEFEAT
#include <amxmodx>
#include <fakemeta>
#include <hamsandwich>
#include "check.inc"
#include "check_dod_player.inc"

// The game's numbers for them (dlls/player.h).
#define SPRINGFIELD 5
#define SCOPED_KAR 14

enum { CHOSEN, REFUSED, RANDOM }
new const CHECKS[][] = {
	"snipers only takes a sniper",
	"snipers only refuses the other classes",
	"snipers only makes snipers of those who leave it to the game"
}
new const OTHERS[][] = {
	"cls_garand", "cls_carbine", "cls_tommy", "cls_grease", "cls_bar", "cls_30cal", "cls_bazooka"
}

new g_Ann, g_Ben, g_Cid

public plugin_init()
{
	register_plugin("Check: day of defeat snipers", "1.0", "Nostalgia Server")
	for (new i = 0; i < sizeof(CHECKS); i++)
		check_expect(CHECKS[i])
	set_task(1.0, "start")
}

public start()
{
	g_Ann = dod_connect("Ann")
	g_Ben = dod_connect("Ben")
	g_Cid = dod_connect("Cid")
	set_task(0.5, "choose")
}

public choose()
{
	new number[2]
	num_to_str(DOD_ALLIES, number, charsmax(number))
	engclient_cmd(g_Ann, "jointeam", number)
	new taken
	for (new i = 0; i < sizeof(OTHERS); i++) {
		engclient_cmd(g_Ann, OTHERS[i])
		if (next_class(g_Ann) > 0) taken++
	}
	check_int(CHECKS[REFUSED], taken, 0)
	engclient_cmd(g_Ann, "cls_spring")
	check_int(CHECKS[CHOSEN], next_class(g_Ann), SPRINGFIELD)
	dod_join(g_Ben, DOD_AXIS, "cls_random")
	dod_join(g_Cid, DOD_ALLIES, "cls_random")
	dod_spawn(g_Ben)
	dod_spawn(g_Cid)
	if (pev(g_Ben, pev_playerclass) == SCOPED_KAR && pev(g_Cid, pev_playerclass) == SPRINGFIELD) check_pass(CHECKS[RANDOM])
	else check_fail(CHECKS[RANDOM], "Axis %d, Allies %d", pev(g_Ben, pev_playerclass), pev(g_Cid, pev_playerclass))
}

next_class(id)
	return get_ent_data(id, "CBasePlayer", "m_iNextClass")
