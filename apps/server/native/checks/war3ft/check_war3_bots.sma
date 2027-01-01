// The server command our bots play War3FT with (plugins/nostalgia_war3_bots.inc), with saved XP on. One fake client chooses
// an orc before it joins a team and must be one in its first life, though it joins during a round, with its own order of skills, and be told so in
// StatusValue slots; the claws it asks for must cost money and end up with it, and what it can't pay must not. Another
// client that chooses nothing gets a race from War3FT and is told nothing. Commands that name no bot do nothing.
#include <amxmodx>
#include <cstrike>
#include <fakemeta>
#include "check.inc"
#include "check_game.inc"

// nostalgia_war3_bots.inc's slots and War3FT's numbers.
#define SLOT_RACE 170
#define SLOT_ITEMS 172
#define SLOT_LAST 173
#define RACE_ORC 3
#define CLAWS 3

new g_Chooser, g_Other
new g_Race, g_Items, g_OtherTold, g_Money

public plugin_init()
{
	register_plugin("Check: War3FT bots", "1.0", "Nostalgia Server")
	check_expect("war3ft gives a bot the race it chose")
	check_expect("war3ft sells a bot what it asks for")
	check_expect("war3ft takes the money for it")
	check_expect("war3ft sells a bot nothing it can't pay")
	check_expect("war3ft tells other bots nothing")
	register_message(get_user_msgid("StatusValue"), "status_value")
	check_bots_init()
}

public plugin_cfg()
{
	// After check_war3_saved.sma's clients, which its checks count.
	set_task(9.0, "join")
}

public join()
{
	g_Chooser = check_add_bot("Nostalgia Server chooser")
	g_Other = check_add_bot("Nostalgia Server dice")
	set_task(0.5, "choose")
}

public choose()
{
	server_cmd("nostalgia_bot %d race %d", g_Chooser, RACE_ORC)
	server_cmd("nostalgia_bot %d skills 3 1 2", g_Chooser)
	server_cmd("nostalgia_bot 0 race 1")
	server_cmd("nostalgia_bot 99 race 1")
	server_cmd("nostalgia_bot")
	set_task(0.5, "teams")
}

public teams()
{
	check_join(g_Chooser, "1")
	check_join(g_Other, "2")
	set_task(5.0, "shop")
}

public status_value(msg, dest, id)
{
	new slot = get_msg_arg_int(1)
	if (slot < SLOT_RACE || slot > SLOT_LAST) return
	if (id == g_Other) g_OtherTold++
	if (id != g_Chooser) return
	if (slot == SLOT_RACE) g_Race = get_msg_arg_int(2) >> 4
	if (slot == SLOT_ITEMS) g_Items = get_msg_arg_int(2)
}

public shop()
{
	check_int("war3ft gives a bot the race it chose", g_Race, RACE_ORC)
	cs_set_user_money(g_Chooser, 1500, 0)
	// War3FT keeps the money the game's message shows, which comes a moment later.
	engfunc(EngFunc_MessageBegin, MSG_ONE, get_user_msgid("Money"), {0.0, 0.0, 0.0}, g_Chooser)
	write_long(1500)
	write_byte(0)
	message_end()
	set_task(0.5, "buy")
}

public buy()
{
	server_cmd("nostalgia_bot %d item mole", g_Chooser)
	server_cmd("nostalgia_bot %d item claws", g_Chooser)
	set_task(1.0, "bought")
}

public bought()
{
	check_int("war3ft sells a bot what it asks for", g_Items & 31, CLAWS)
	check_int("war3ft sells a bot nothing it can't pay", g_Items >> 5, 0)
	g_Money = cs_get_user_money(g_Chooser)
	if (g_Money < 1500 && g_Money >= 500) check_pass("war3ft takes the money for it")
	else check_fail("war3ft takes the money for it", "%d left of 1500", g_Money)
	check_int("war3ft tells other bots nothing", g_OtherTold, 0)
}
