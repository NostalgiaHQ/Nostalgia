// Nostalgia Server's bot marker (plugins/nostalgia_bots.sma): AMXX knows fake clients are bots, and the web scoreboard
// reads that fact from the public *bot userinfo key.
#include <amxmodx>
#include <fakemeta>
#include "check.inc"

new g_Bot

public plugin_init()
{
	register_plugin("Check: Nostalgia Server bots", "1.0", "Nostalgia Server")
	check_expect("bot marker reaches connected fake clients")
}

public plugin_cfg()
{
	set_task(1.0, "join_bot")
}

public join_bot()
{
	g_Bot = engfunc(EngFunc_CreateFakeClient, "Nostalgia bot marker")
	if (!g_Bot) {
		check_fail("bot marker reaches connected fake clients", "could not create a fake client")
		return
	}

	new reject[128]
	dllfunc(DLLFunc_ClientConnect, g_Bot, "Nostalgia bot marker", "127.0.0.1", reject, charsmax(reject))
	dllfunc(DLLFunc_ClientPutInServer, g_Bot)
	set_pev(g_Bot, pev_flags, pev(g_Bot, pev_flags) | FL_FAKECLIENT)
	set_task(0.5, "check_marker")
}

public check_marker()
{
	if (!is_user_bot(g_Bot)) {
		check_fail("bot marker reaches connected fake clients", "AMX Mod X did not recognize the fake client as a bot")
		return
	}

	new marker[2]
	get_user_info(g_Bot, "*bot", marker, charsmax(marker))
	check_string("bot marker reaches connected fake clients", marker, "1")
}
