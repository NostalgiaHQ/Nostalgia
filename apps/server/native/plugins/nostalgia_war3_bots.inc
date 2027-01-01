// Included by War3FT after its skills and items: how Nostalgia Server's bots play it. A bot has no menus, and AMX Mod X
// never sees the console commands of one, so War3FT rolled dice for it: another race every fourth round, any skill, any
// item, and its ultimate on one hit in ten. Our bots (native/yapb.py) choose for themselves with
//
//   nostalgia_bot <player> race <1-8>          the race: at once for a bot without one, else from the next round on
//   nostalgia_bot <player> skills <1-3> ...    the skills in the order to learn them, by their place in the menu
//   nostalgia_bot <player> item <name>         buys what a player types: "claws", "boots", ...
//   nostalgia_bot <player> ultimate            uses the ultimate
//   nostalgia_bot <player> ability             places a serpent ward
//
// from the server's console, which players can't reach. War3FT's own rules hold as they do for a player's menus: levels,
// prices, waits. A bot which chose is told in StatusValue slots 170 to 173 what a player reads on the screen. Dice are
// still rolled for other bots, but never for an ultimate that kills or moves its user.
#include "nostalgia_bot_command.inc"

enum
{
	WAR3_BOT_RACE = 170,	// race * 16 + level, as in the scoreboard's slots
	WAR3_BOT_ULTIMATE,		// 0 none, 1 not ready, 2 ready
	WAR3_BOT_ITEMS,			// the first item's number from 1 up, and the second's times 32
	WAR3_BOT_WARDS,			// serpent wards left to place
	WAR3_BOT_END
}

#define WAR3_BOT_SKILLS 3

// What a player types to buy each item, in the order of War3FT's shop menus (constants.inl).
new const g_BotItems[][] = { "ankh", "boots", "claws", "cloak", "mask", "necklace", "frost", "health", "tome",
	"scroll", "protectant", "helm", "amulet", "socks", "gloves", "rings", "chameleon", "mole" }

new g_BotRace[33], g_BotSkills[33][WAR3_BOT_SKILLS]
new g_BotSent[33][WAR3_BOT_END - WAR3_BOT_RACE]

nostalgia_war3_bots_init()
{
	nostalgia_bot_command("nostalgia_war3_bot")
	set_task(0.2, "nostalgia_war3_bots_tick", _, _, _, "b")
}

nostalgia_war3_bots_join(id)
{
	g_BotRace[id] = 0
	arrayset(g_BotSkills[id], 0, WAR3_BOT_SKILLS)
	arrayset(g_BotSent[id], -1, sizeof g_BotSent[])
}

// The race this bot chose, or 0 for one that chooses nothing: War3FT decides for that one.
nostalgia_bot_race(id)
{
	return g_BotRace[id]
}

// May War3FT use this bot's ultimate for it? Suicide kills the bot, Vengeance and Blink take it somewhere else.
nostalgia_bot_rolls_ultimate(id)
{
	if (!is_user_bot(id) || g_BotRace[id]) return false
	new ultimate = SM_GetSkillOfType(id, SKILL_TYPE_ULTIMATE)
	return ultimate != ULTIMATE_SUICIDE && ultimate != ULTIMATE_VENGEANCE && ultimate != ULTIMATE_BLINK
}

public nostalgia_war3_bot()
{
	new verb[16], value[16]
	new id = nostalgia_bot_read(verb, charsmax(verb))
	if (!id || !WC3_Check()) return PLUGIN_HANDLED
	read_argv(3, value, charsmax(value))

	if (equal(verb, "race")) {
		new race = str_to_num(value)
		if (race >= 1 && race <= min(get_pcvar_num(CVAR_wc3_races), 8)) g_BotRace[id] = race
	} else if (equal(verb, "skills")) {
		for (new place = 0; place < WAR3_BOT_SKILLS; place++) {
			read_argv(3 + place, value, charsmax(value))
			g_BotSkills[id][place] = clamp(str_to_num(value), 0, WAR3_BOT_SKILLS)
		}
	} else if (equal(verb, "item")) {
		for (new item = 0; item < sizeof g_BotItems; item++) {
			if (equal(value, g_BotItems[item])) bot_buy(id, item)
		}
	} else if (equal(verb, "ultimate")) {
		cmd_Ultimate(id)
	} else if (equal(verb, "ability")) {
		SH_PlaceSerpentWard(id)
	}
	return PLUGIN_HANDLED
}

// Buys as the shop menu does. Nothing when both hands are full, where a player gets a menu to give something up.
bot_buy(id, item)
{
	new bool:more = ITEM_Has(id, item) > ITEM_NONE && ITEM_CheckFlag(item, ITEM_CHARGEABLE)
	if (!more && !ITEM_CheckFlag(item, ITEM_USEONBUY) && ITEM_GetSlot(id) == ITEM_SLOT_FULL) return
	if (ITEM_MenuCanBuyCheck(id)) ITEM_Buy(id, item)
}

// Spends one skill point as the skill menu allows: the ultimate as soon as it can be had, else the first in the bot's
// order that its level is enough for. False when the bot has no order, or nothing it could take.
nostalgia_bot_learn(id)
{
	new level = p_data[id][P_LEVEL]
	new ultimate = SM_GetSkillOfType(id, SKILL_TYPE_ULTIMATE)
	if (!g_BotRace[id]) return false
	if (level >= MIN_ULT_LEVEL && ultimate != -1 && SM_GetSkillLevel(id, ultimate) == 0) {
		SM_SetSkill(id, ultimate)
		return true
	}
	for (new place = 0; place < WAR3_BOT_SKILLS; place++) {
		if (!g_BotSkills[id][place]) continue
		new skill = SM_GetSkillByPos(id, g_BotSkills[id][place] - 1)
		if (skill == -1 || SM_GetSkillType(skill) != SKILL_TYPE_TRAINABLE) continue
		new has = SM_GetSkillLevel(id, skill)
		if (has >= MAX_SKILL_LEVEL || level <= 2 * has) continue
		SM_SetSkill(id, skill)
		return true
	}
	return false
}

public nostalgia_war3_bots_tick()
{
	if (!WC3_Check()) return
	for (new id = 1; id <= MaxClients; id++) {
		if (!g_BotRace[id] || !is_user_connected(id)) continue
		// One that joins during a round has no bot's flag when it spawns, so War3FT gave it no session. As a player who has
		// no race yet, it gets the one it chose at once.
		if (!p_data[id][P_RACE] && is_user_alive(id) && is_user_bot(id)) WC3_SetRace(id, g_BotRace[id])
		new ready = 0, ultimate = SM_GetSkillOfType(id, SKILL_TYPE_ULTIMATE)
		if (ultimate != -1 && SM_GetSkillLevel(id, ultimate) > 0)
			ready = ULT_Available(id) && !p_data_b[id][PB_HEXED] ? 2 : 1
		bot_tell(id, WAR3_BOT_RACE, (p_data[id][P_RACE] << 4) | p_data[id][P_LEVEL])
		bot_tell(id, WAR3_BOT_ULTIMATE, ready)
		bot_tell(id, WAR3_BOT_ITEMS, item_number(id, ITEM_SLOT_ONE) | (item_number(id, ITEM_SLOT_TWO) << 5))
		bot_tell(id, WAR3_BOT_WARDS, max(p_data[id][P_SERPENTCOUNT], 0))
	}
}

item_number(id, slot)
{
	return max(g_iShopMenuItems[id][slot] + 1, 0)
}

bot_tell(id, slot, value)
{
	if (g_BotSent[id][slot - WAR3_BOT_RACE] == value) return
	g_BotSent[id][slot - WAR3_BOT_RACE] = value
	nostalgia_send_slot(id, g_ScoreMessage, slot, value)
}
