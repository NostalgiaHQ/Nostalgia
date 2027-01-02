// Tower Defence, Nostalgia Server's own. Creatures come in at one end of a map made for it and walk to the other. Players
// stop them by shooting, and by building turrets on the map's squares between waves. From level 3 a turret stands on a
// rampart with a ladder, and ramparts side by side make a walkway. Clearing the last wave wins.
//
// The numbers are td_rules.inc's, which the simulator (tools/td-maps) balances; the creatures' way is td_paths.inc's. The
// map carries its own plan: an entity named "td_grid" with a row of it in each key, and one of each turret base and
// ladder, in a sealed store, which this copies. On another map the plugin does nothing.
//
// Building: look at a square and press N (nightvision) for the menu. Nostalgia's page shows its own screens instead: there
// N takes a tablet in hand (td_tool) in the place of the gun, and the page builds with td_build, td_upgrade, td_sell and
// td_ready, which take a square.
#include <amxmodx>
#include <cstrike>
#include <engine>
#include <fakemeta>
#include <fun>
#include <hamsandwich>
#include <xs>
#include "nostalgia_hud.inc"
#include "td_rules.inc"
#include "td_paths.inc"

#define MAXPLAYERS 32
#define TICK 0.1
#define MAX_CREATURES 24
// How near a player has to be to build, and how far a creature bites.
#define REACH 260.0
// Places beside the way are further off, with nothing but air before them (PLACE_REACH in the page's build.ts).
#define PLACE_REACH 420.0
#define GUN_TALL 30.0
// How solid the crystal looks, of 255, and the game's number for pieces of glass.
#define CRYSTAL_CLEAR 225.0
#define BREAKS_GLASS 1
#define BITE_RANGE 52.0
#define BITE_EVERY 0.5
// A player takes this much of what a turret takes.
#define BITE_PLAYER 0.15
// Soldiers' shots: how often, and the height they leave from.
#define SHOOT_EVERY 0.5
#define SHOOT_HIGH 46.0
// How far from the exit, in path steps, those who fly come down, and how fast they rise and sink.
#define LANDS_FROM 40
#define CLIMB 90.0
// A player who pushes this long without moving is told how to get out: on the ground it may be just a wall, in the air it
// never is. Told for this long after they stop pushing. Without being told they can ask this often.
#define HELD_SECONDS 3.0
#define HUNG_SECONDS 1.0
#define HINT_SECONDS 4.0
#define UNSTUCK_EVERY 10.0
#define RESTART_SECONDS 12.0
#define PARTY_SECONDS 20.0

// The builder's tablet, in the game's own hands. The host makes it from its own game files (native/tablet).
new const TABLET_MODEL[] = "models/nostalgia/v_tablet.mdl"
#define TABLET_HOLDS 0
#define TABLET_TAKEN 1

enum { PHASE_WAITING, PHASE_BUILD, PHASE_FIGHT, PHASE_WON, PHASE_LOST }

// How creatures look is in td_rules.inc's LOOK_ lists, written out for every kind. A list here may only end in "..." when all
// of it is one value: with two before it, Pawn counts on by their difference.
new const GUNSHOT_SOUND[] = "hgrunt/gr_mgun1.wav"
new const BUILT_SOUND[] = "turret/tu_deploy.wav"
new const ZAP_SOUND[] = "debris/zap4.wav"
// Our own, each with a look for every level (native/turrets).
new const TURRET_MODEL[][] = { "models/nostalgia/td_gun.mdl", "models/nostalgia/td_cannon.mdl", "models/nostalgia/td_frost.mdl", "models/nostalgia/td_coil.mdl", "models/nostalgia/td_rail.mdl", "models/nostalgia/td_flamer.mdl" }
// How high over its base each shoots from.
new const Float:TURRET_MUZZLE[] = { 34.0, 34.0, 34.0, 58.0, 30.0, 26.0 }
new const TURRET_SOUND[][] = { "turret/tu_fire1.wav", "weapons/explode3.wav", "debris/beamstart2.wav", "debris/zap1.wav", "weapons/gauss2.wav", "ambience/flameburst1.wav" }
// How loud a shot is. Dozens of turrets shoot at once, so each one is quiet, and heard only from near by.
new const Float:TURRET_LOUD[] = { 0.12, 0.17, 0.13, 0.15, 0.2, 0.06 }
new const BASE_NAME[][] = { "td_base1", "td_base2", "td_rampart" }
new const Float:BASE_TALL[] = { 32.0, 56.0, 96.0 }

// The supply crate (td_rules.inc's CRATE_ and PRIZE_ numbers): our own model, which has its parachute only in the air, a
// siren on its way down, and the wood it lands and breaks with.
new const CRATE_MODEL[] = "models/nostalgia/td_crate.mdl"
new const CRATE_COMES[] = "ambience/siren.wav"
new const CRATE_LANDS[] = "debris/wood2.wav"
new const CRATE_OPENS[] = "debris/bustcrate1.wav"
#define CRATE_LOUD 0.35
#define CRATE_IN_AIR 0
#define CRATE_ON_GROUND 1
#define PARACHUTE_TALL 150.0
#define CRATE_HALF 18.0
enum { CRATE_NONE, CRATE_FALLS, CRATE_STANDS }
new const CRATE_RIFLE[][] = { "weapon_ak47", "weapon_m4a1", "weapon_aug", "weapon_sg552", "weapon_awp" }
new const CRATE_RIFLE_NAME[][] = { "an AK-47", "an M4A1", "an AUG", "an SG 552", "an AWP" }
new const CRATE_GRENADE[][] = { "weapon_hegrenade", "weapon_flashbang", "weapon_smokegrenade" }
new const CRATE_GRENADE_ID[] = { CSW_HEGRENADE, CSW_FLASHBANG, CSW_SMOKEGRENADE }
#define CRATE_GRENADES 2
// What a player can carry for each gun, by the game's numbers for them.
new const MOST_ROUNDS[] = { 0, 52, 0, 90, 0, 32, 0, 100, 90, 0, 120, 100, 100, 90, 90, 90, 100, 120, 30, 120, 200, 32, 90, 120, 90, 0, 35, 90, 90, 0, 100 }

// The map.
new bool:g_Made, g_GridEntity, Float:g_Square, Float:g_CornerX, Float:g_CornerY
new g_BaseModel[3][8], g_LadderModel[4][8]
// Which of the rule sets the map plays by.
new g_Rules
// Puddles lie on the way for a match, each kind a piece of the map (td_rules.inc's PUDDLE_COLS and PUDDLE_ROWS).
new g_PuddleModel[sizeof PUDDLE_COLS][8], g_Puddle[PUDDLE_MOST], g_PuddleCvar, bool:g_PuddlesDue
new bool:g_Wet[MAX_SQUARES], g_PuddleShape[PUDDLE_MOST], g_PuddleSquare[PUDDLE_MOST]
// A rampart's sides, in the order of AROUND_X and AROUND_Y: where its one ladder can be.
new const LADDER_NAME[][] = { "td_ladder_e", "td_ladder_s", "td_ladder_w", "td_ladder_n" }

// Turrets, each in a slot, by the square it stands on.
new g_TurretAt[MAX_SQUARES] = { -1, ... }
new bool:g_TurretUsed[MATCH_MAX_TURRETS]
new g_TurretKind[MATCH_MAX_TURRETS], g_TurretLevel[MATCH_MAX_TURRETS], g_TurretSquare[MATCH_MAX_TURRETS]
new g_TurretOwner[MATCH_MAX_TURRETS], g_TurretPaid[MATCH_MAX_TURRETS]
new g_TurretBase[MATCH_MAX_TURRETS], g_TurretGun[MATCH_MAX_TURRETS], g_TurretLadder[MATCH_MAX_TURRETS], g_TurretSide[MATCH_MAX_TURRETS]
new Float:g_TurretHealth[MATCH_MAX_TURRETS], Float:g_TurretReady[MATCH_MAX_TURRETS]

// Creatures, each in a slot.
new g_Creature[MAX_CREATURES], g_CreatureOf[2048] = { -1, ... }
new g_CreatureKind[MAX_CREATURES], g_CreaturePowers[MAX_CREATURES], Float:g_CreatureSpeed[MAX_CREATURES], Float:g_CreatureBounty[MAX_CREATURES]
new g_CreatureAt[MAX_CREATURES], g_CreatureTo[MAX_CREATURES]
new Float:g_CreatureHealth[MAX_CREATURES], Float:g_CreatureFull[MAX_CREATURES]
new Float:g_CreatureSlow[MAX_CREATURES], Float:g_CreatureSlowUntil[MAX_CREATURES], Float:g_CreatureBiteAt[MAX_CREATURES]
new Float:g_CreatureShootAt[MAX_CREATURES], g_CreatureRifle[MAX_CREATURES]
// The fire it is in: its damage a second, until when, and who set it.
new Float:g_CreatureBurn[MAX_CREATURES], Float:g_CreatureBurnUntil[MAX_CREATURES], g_CreatureBurnBy[MAX_CREATURES]
new Float:g_Share[MAX_CREATURES][MAXPLAYERS + 1]

// The wave.
// Which of its looks the crystal has: -1 before the first.
new g_CrystalLook = -1, g_GlassModel
// The server's rotation: the map to go on with, and since when (td_next). A match is played to its end first.
new g_NextMap[32], g_NextDue, bool:g_Leaving
// The supply crate: where it is, and the wave after which it is gone.
new g_Crate, g_CrateState, g_CrateSquare, g_CrateUntil
new g_Phase, g_Wave, g_Lives, Float:g_PhaseEnds, g_Coming, Float:g_NextCreature, g_Crowd

new Float:g_Experience[MAXPLAYERS + 1], g_Level[MAXPLAYERS + 1], bool:g_Ready[MAXPLAYERS + 1]
new g_MenuSquare[MAXPLAYERS + 1] = { -1, ... }, Float:g_MarkUntil[MAXPLAYERS + 1]
new g_Sync, g_Thinker, g_LastTick
// Who holds the tablet, the turret they have picked, and the see-through one that shows them where it would stand.
new bool:g_HasTablet, bool:g_Tool[MAXPLAYERS + 1], g_Picked[MAXPLAYERS + 1], g_GhostGun[MAXPLAYERS + 1], g_GhostBase[MAXPLAYERS + 1]
new g_GhostAt[MAXPLAYERS + 1] = { -1, ... }, g_GhostOf[2048]
// For Unstuck: since when a player pushes without moving, from where, when they were last let out, and until when they are
// told how.
new Float:g_HeldSince[MAXPLAYERS + 1], Float:g_HeldAt[MAXPLAYERS + 1][3], Float:g_FreedAt[MAXPLAYERS + 1], g_StuckFor[MAXPLAYERS + 1], Float:g_HintUntil[MAXPLAYERS + 1]
// Nostalgia's page shows the match itself: what it was last told, and who has to hear of the turrets again.
new bool:g_Tell[MAXPLAYERS + 1], g_TextMessage, g_Told[32], g_ToldMe[MAXPLAYERS + 1][16]
// Whether players of the game itself hear the music. The page plays its own.
new g_MusicCvar
new g_BeamSprite, g_BoomSprite, g_FireworkSprite, g_SmokeSprite, g_FlameSprite

public plugin_precache()
{
	register_forward(FM_KeyValue, "key_value", 1)
	for (new i = 0; i < sizeof LOOK_MODEL; i++) precache_model(LOOK_MODEL[i])
	for (new i = 0; i < CREATURES; i++) {
		precache_sound(LOOK_DIES[i])
		if (LOOK_RIFLE[i][0]) precache_model(LOOK_RIFLE[i])
	}
	precache_sound(GUNSHOT_SOUND)
	precache_sound(ZAP_SOUND)
	for (new i = 0; i < TURRETS; i++) {
		precache_model(TURRET_MODEL[i])
		precache_sound(TURRET_SOUND[i])
	}
	g_HasTablet = bool:file_exists(TABLET_MODEL)
	if (g_HasTablet) precache_model(TABLET_MODEL)
	g_MusicCvar = register_cvar("td_music", "1")
	precache_sound(BUILT_SOUND)
	precache_sound("ambience/siren.wav")
	precache_sound("ambience/goal_1.wav")
	precache_sound("debris/glass2.wav")
	precache_sound("debris/bustglass2.wav")
	precache_model(CRATE_MODEL)
	precache_sound(CRATE_LANDS)
	precache_sound(CRATE_OPENS)
	g_GlassModel = precache_model("models/glassgibs.mdl")
	g_BeamSprite = precache_model("sprites/lgtning.spr")
	g_BoomSprite = precache_model("sprites/zerogxplode.spr")
	g_FireworkSprite = precache_model("sprites/blueflare2.spr")
	g_SmokeSprite = precache_model("sprites/zbeam4.spr")
	g_FlameSprite = precache_model("sprites/xfireball3.spr")
}

public plugin_init()
{
	register_plugin("Tower Defence", "0.1", "Nostalgia Server")
	g_Sync = CreateHudSyncObj()
	new usual[4]
	num_to_str(PUDDLE_USUAL, usual, charsmax(usual))
	g_PuddleCvar = register_cvar("td_puddles", usual)
	g_Made = g_GridEntity && g_Cols && find_models()
	if (!g_Made) {
		server_print("[Nostalgia] Tower Defence: this map has no plan")
		return
	}
	new map[32]
	get_mapname(map, charsmax(map))
	for (new i = 0; i < sizeof RULES_MAP; i++) if (equali(map, RULES_MAP[i])) g_Rules = RULES_OF_MAP[i]
	RegisterHam(Ham_TakeDamage, "info_target", "creature_hurt")
	RegisterHam(Ham_TakeDamage, "player", "player_hurt")
	RegisterHam(Ham_Spawn, "player", "player_spawned", 1)
	RegisterHam(Ham_CS_Player_ResetMaxSpeed, "player", "player_speed", 1)
	register_forward(FM_AddToFullPack, "ghost_seen_by")
	register_forward(FM_AddToFullPack, "seen_by", 1)
	register_think("td_think", "tick")
	register_clcmd("nightvision", "open_menu")
	register_clcmd("td_build", "command_build")
	register_clcmd("td_upgrade", "command_upgrade")
	register_clcmd("td_sell", "command_sell")
	register_clcmd("td_ready", "command_ready")
	register_clcmd("say /ready", "command_ready")
	register_clcmd("td_tool", "command_tool")
	register_clcmd("td_pick", "command_pick")
	register_clcmd("td_unstuck", "command_unstuck")
	register_clcmd("say /unstuck", "command_unstuck")
	register_clcmd("chooseteam", "command_team")
	register_clcmd("jointeam", "command_team")
	register_event("ResetHUD", "reset_hud", "b")
	g_TextMessage = get_user_msgid("StatusText")
	register_menucmd(register_menuid("TowerDefence"), 1023, "menu_chosen")
	register_srvcmd("td_next", "server_next")
	// A server's own: for tests, and for an admin who wants to see a later wave.
	register_srvcmd("td_wave", "server_wave")
	register_srvcmd("td_place", "server_place")
	register_srvcmd("td_clear", "server_clear")
	register_srvcmd("td_lives", "server_lives")
	register_srvcmd("td_go", "server_go")
	register_srvcmd("td_respawn", "server_respawn")
	register_srvcmd("td_crate", "server_crate")
	register_srvcmd("td_status", "server_status")
	g_Thinker = create_entity("info_target")
	entity_set_string(g_Thinker, EV_SZ_classname, "td_think")
	entity_set_float(g_Thinker, EV_FL_nextthink, get_gametime() + 1.0)
	new_match()
	server_print("[Nostalgia] Tower Defence ready")
}

public plugin_cfg()
{
	if (!g_Made) return
	// Everyone on one side, no rounds, back a few seconds after dying, and guns for sale anywhere.
	set_cvar_string("mp_round_infinite", "1")
	set_cvar_string("mp_forcerespawn", "4")
	set_cvar_string("mp_freezetime", "0")
	set_cvar_string("mp_give_player_c4", "0")
	set_cvar_string("mp_buytime", "-1")
	set_cvar_string("mp_buy_anywhere", "1")
	set_cvar_string("mp_friendlyfire", "0")
	set_cvar_string("mp_limitteams", "0")
	// The game has read that one by now, and would turn the third player away from a side with nobody against it.
	set_gamerules_int("CHalfLifeMultiplay", "m_iLimitTeams", 0)
	set_cvar_string("mp_autoteambalance", "0")
	set_cvar_string("humans_join_team", "CT")
	// Whoever connects is on that side and in the game at once, with no menu for the team or the looks.
	set_cvar_string("mp_auto_join_team", "1")
	set_cvar_string("bot_join_team", "CT")
	set_cvar_num("mp_startmoney", RULES_MONEY[g_Rules])
}

// The map's plan, as its entity carries it.

public key_value(entity, data)
{
	if (!pev_valid(entity)) return FMRES_IGNORED
	static key[32], value[128]
	get_kvd(data, KV_KeyName, key, charsmax(key))
	if (!equal(key, "td_", 3)) return FMRES_IGNORED
	get_kvd(data, KV_Value, value, charsmax(value))
	g_GridEntity = entity
	if (equal(key, "td_cell")) g_Square = str_to_float(value)
	else if (equal(key, "td_corner")) {
		new x[16], y[16]
		parse(value, x, charsmax(x), y, charsmax(y))
		g_CornerX = str_to_float(x)
		g_CornerY = str_to_float(y)
	}
	else if (equal(key, "td_size")) {
		new cols[8], rows[8]
		parse(value, cols, charsmax(cols), rows, charsmax(rows))
		g_Cols = str_to_num(cols)
		g_Rows = str_to_num(rows)
		if (g_Cols > PLAN_COLS || g_Rows > PLAN_ROWS || g_Cols * g_Rows > MAX_SQUARES) g_Cols = 0
		place_rows()
	}
	else if (equal(key, "td_row", 6)) keep_row(str_to_num(key[6]), value)
	else if (equal(key, "td_high", 7)) keep_levels(str_to_num(key[7]), value)
	return FMRES_IGNORED
}

// Rows can come before the size that says where each belongs.
new g_RowText[PLAN_ROWS][PLAN_COLS + 1], g_RowCount
// Each square's level as a letter, only of a map that goes up and down (levels.ts).
new g_LevelText[PLAN_ROWS][PLAN_COLS + 1], bool:g_Hilly
keep_row(row, const text[])
{
	if (row < 0 || row >= sizeof g_RowText) return
	copy(g_RowText[row], charsmax(g_RowText[]), text)
	g_RowCount = max(g_RowCount, row + 1)
	place_rows()
}

place_rows()
{
	if (!g_Cols) return
	for (new row = 0; row < g_RowCount && row < g_Rows; row++)
		for (new col = 0; col < g_Cols; col++) {
			g_Marks[row * g_Cols + col] = g_RowText[row][col]
			if (g_RowText[row][col] == '+') g_Places = true
		}
}

keep_levels(row, const text[])
{
	if (row < 0 || row >= sizeof g_LevelText) return
	copy(g_LevelText[row], charsmax(g_LevelText[]), text)
	g_Hilly = true
}

// A square's level: 0 to 35, each GROUND_STEP higher than the one before.
level_at(at)
{
	if (!g_Hilly) return 0
	new letter = g_LevelText[at / g_Cols][at % g_Cols]
	return letter >= 'a' ? letter - 'a' + 10 : max(0, letter - '0')
}

// How high the ground is at a square's middle.
Float:square_z(at) return float(level_at(at)) * GROUND_STEP

// How much a ramp's square rises from its middle to the next one's, a step of `dx` and `dy` squares away.
Float:ramp_rise(at, dx, dy)
{
	new step = dx + dy * g_Cols, Float:here = square_z(at)
	new Float:before = is_floor(at - step) ? here - square_z(at - step) : 0.0
	new Float:after = is_floor(at + step) ? square_z(at + step) - here : 0.0
	return floatabs(before) > floatabs(after) ? before : after
}

// How high the ground is at any place, the same as groundAt in packages/protocol's levels.ts.
Float:ground_at(Float:x, Float:y)
{
	if (!g_Hilly) return 0.0
	new Float:across = (x - g_CornerX) / g_Square, Float:down = (g_CornerY - y) / g_Square
	new col = floatround(across, floatround_floor), row = floatround(down, floatround_floor)
	if (col < 0 || row < 0 || col >= g_Cols || row >= g_Rows) return 0.0
	new at = row * g_Cols + col, Float:high = square_z(at)
	if (g_Marks[at] != '/') return high
	return high + (across - float(col) - 0.5) * ramp_rise(at, 1, 0) + (down - float(row) - 0.5) * ramp_rise(at, 0, 1)
}

bool:find_models()
{
	new entity
	for (new i = 0; i < sizeof BASE_NAME; i++) {
		entity = find_ent_by_tname(-1, BASE_NAME[i])
		if (!entity) return false
		entity_get_string(entity, EV_SZ_model, g_BaseModel[i], charsmax(g_BaseModel[]))
	}
	for (new i = 0; i < sizeof LADDER_NAME; i++) {
		entity = find_ent_by_tname(-1, LADDER_NAME[i])
		if (!entity) return false
		entity_get_string(entity, EV_SZ_model, g_LadderModel[i], charsmax(g_LadderModel[]))
		ladder_room(entity)
	}
	for (new i = 0, name[12]; i < sizeof g_PuddleModel; i++) {
		formatex(name, charsmax(name), "td_puddle%d", i + 1)
		entity = find_ent_by_tname(-1, name)
		if (!entity) return false
		entity_get_string(entity, EV_SZ_model, g_PuddleModel[i], charsmax(g_PuddleModel[]))
	}
	return true
}

Float:square_x(at) return g_CornerX + (float(at % g_Cols) + 0.5) * g_Square
Float:square_y(at) return g_CornerY - (float(at / g_Cols) + 0.5) * g_Square

square_under(const Float:point[3])
{
	new col = floatround((point[0] - g_CornerX) / g_Square, floatround_floor)
	new row = floatround((g_CornerY - point[1]) / g_Square, floatround_floor)
	return col < 0 || row < 0 || col >= g_Cols || row >= g_Rows ? -1 : row * g_Cols + col
}

// The match.

new_match()
{
	for (new i = 0; i < MATCH_MAX_TURRETS; i++) if (g_TurretUsed[i]) turret_gone(i)
	for (new i = 0; i < MAX_CREATURES; i++) if (g_Creature[i]) creature_gone(i)
	crate_gone()
	g_Wave = 0
	g_Coming = 0
	g_Lives = MATCH_LIVES
	crystal_shows()
	g_Phase = PHASE_WAITING
	// At the next tick: the server's settings aren't read yet when the map has just loaded.
	g_PuddlesDue = true
	for (new id = 1; id <= MaxClients; id++) {
		g_Experience[id] = 0.0
		g_Level[id] = 1
		g_Ready[id] = false
		if (is_user_connected(id)) cs_set_user_money(id, RULES_MONEY[g_Rules])
	}
}

// This match's puddles, by the rules of packages/protocol's puddles.ts: each of any kind, in any place that still fits.
puddles_fall()
{
	g_PuddlesDue = false
	// They take room from turrets on the way, where such a map has none.
	if (g_Places) return
	for (new i = 0; i < PUDDLE_MOST; i++) if (g_Puddle[i]) {
		remove_entity(g_Puddle[i])
		g_Puddle[i] = 0
	}
	arrayset(g_Wet, false, sizeof g_Wet)
	new shapes[PUDDLE_MOST], squares[PUDDLE_MOST], lying, count = clamp(get_pcvar_num(g_PuddleCvar), 0, PUDDLE_MOST)
	for (new i = 0; i < count; i++) {
		new shape = random(sizeof PUDDLE_COLS), places, chosen = -1
		for (new at = 0; at < g_Cols * g_Rows; at++)
			if (puddle_fits(shape, at, shapes, squares, lying) && !random(++places)) chosen = at
		if (chosen < 0) continue
		shapes[lying] = shape
		squares[lying] = chosen
		new entity = brush_entity("func_illusionary", g_PuddleModel[shape], chosen), Float:origin[3]
		origin[0] = square_x(chosen) + float(PUDDLE_COLS[shape] - 1) * g_Square / 2.0
		origin[1] = square_y(chosen) - float(PUDDLE_ROWS[shape] - 1) * g_Square / 2.0
		origin[2] = square_z(chosen)
		entity_set_origin(entity, origin)
		entity_set_int(entity, EV_INT_rendermode, kRenderTransAlpha)
		entity_set_float(entity, EV_FL_renderamt, 255.0)
		g_PuddleShape[lying] = shape
		g_PuddleSquare[lying] = chosen
		g_Puddle[lying++] = entity
		for (new r = 0; r < PUDDLE_ROWS[shape]; r++)
			for (new c = 0; c < PUDDLE_COLS[shape]; c++) g_Wet[chosen + c + r * g_Cols] = true
	}
	tell_turrets()
}

bool:puddle_fits(shape, at, const shapes[], const squares[], lying)
{
	new col = at % g_Cols, row = at / g_Cols, cols = PUDDLE_COLS[shape], rows = PUDDLE_ROWS[shape]
	// Most squares are walls: the first look is enough for them.
	if (g_Marks[at] != '.') return false
	for (new r = row - PUDDLE_CLEAR; r < row + rows + PUDDLE_CLEAR; r++)
		for (new c = col - PUDDLE_CLEAR; c < col + cols + PUDDLE_CLEAR; c++) {
			new mark = r < 0 || c < 0 || r >= g_Rows || c >= g_Cols ? '#' : g_Marks[r * g_Cols + c]
			if (r >= row && r < row + rows && c >= col && c < col + cols) {
				if (mark != '.') return false
			}
			else if (mark == 'S' || mark == 'E' || mark == 'P' || mark == 'w') return false
		}
	for (new i = 0; i < lying; i++) {
		new c = squares[i] % g_Cols, r = squares[i] / g_Cols
		new across = max(c - (col + cols), col - (c + PUDDLE_COLS[shapes[i]]))
		new along = max(r - (row + rows), row - (r + PUDDLE_ROWS[shapes[i]]))
		if (max(across, along) < PUDDLE_APART) return false
	}
	return true
}

start_build()
{
	g_Phase = PHASE_BUILD
	g_Wave++
	g_PhaseEnds = get_gametime() + float(g_Wave == 1 ? MATCH_FIRST_BUILD : MATCH_BUILD)
	for (new id = 1; id <= MaxClients; id++) g_Ready[id] = false
	for (new i = 0; i < MATCH_MAX_TURRETS; i++) if (g_TurretUsed[i]) g_TurretHealth[i] = turret_health(i)
	plan_wave()
}

// What the wave brings: td_rules.inc's list of its turn in the round. The simulator's waveOf says the same.
plan_wave() g_Crowd = max(1, players_in())

wave_turn() return g_Wave == MATCH_WAVES ? ROUND_WAVES : (max(1, g_Wave) - 1) % ROUND_WAVES

Float:crowd() return 1.0 + MATCH_PER_PLAYER * float(g_Crowd - 1)

Float:growth(wave) return floatpower(1.0 + MATCH_STEP * float(wave - 1), MATCH_POWER)

powers_of(wave)
{
	if (wave > 70) return POWER_FAINT | POWER_SHINE | POWER_LEAP
	new const ONE[] = { POWER_SHINE, POWER_LEAP, POWER_FAINT }
	new const ALL = POWER_FAINT | POWER_SHINE | POWER_LEAP
	// Two powers: all but one.
	new const BUT[] = { POWER_FAINT, POWER_SHINE, POWER_LEAP }
	new turn = (wave / 3) % 3
	return wave > 30 ? ALL & ~BUT[turn] : ONE[turn]
}

start_fight()
{
	plan_wave()
	g_Phase = PHASE_FIGHT
	g_Coming = WAVE_COUNT[wave_turn()]
	g_NextCreature = get_gametime()
	for (new id = 1; id <= MaxClients; id++) put_away(id)
	music_starts()
	for (new id = 1; id <= MaxClients; id++) {
		if (g_MenuSquare[id] < 0) continue
		g_MenuSquare[id] = -1
		show_menu(id, 0, "^n", 1)
	}
}

// Players of the game itself hear a siren and the wave's music. Nostalgia's page plays the same music itself.
music_starts()
{
	new bool:boss, turn = wave_turn()
	for (new i = 0; i < WAVE_COUNT[turn]; i++) if (CREATURE_LIVES[WAVE_KIND[turn][i]] >= BOSS_LIVES) boss = true
	new bool:plays = get_pcvar_num(g_MusicCvar) != 0
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_connected(id) || is_user_bot(id) || nostalgia_web_hud(id)) continue
		client_cmd(id, "spk ambience/siren")
		if (plays) client_cmd(id, "mp3 loop sound/nostalgia/td_%s.mp3", boss ? "boss" : "walk")
	}
	set_task(2.0, "hush")
}

public hush() for (new id = 1; id <= MaxClients; id++) if (is_user_connected(id) && !is_user_bot(id) && !nostalgia_web_hud(id)) client_cmd(id, "stopsound")

music_stops() for (new id = 1; id <= MaxClients; id++) if (is_user_connected(id) && !is_user_bot(id) && !nostalgia_web_hud(id)) client_cmd(id, "mp3 stop")

end_fight()
{
	music_stops()
	new money = MATCH_CLEAR + MATCH_CLEAR_GROWTH * g_Wave
	for (new id = 1; id <= MaxClients; id++) if (is_user_connected(id)) give_money(id, money)
	if (g_Wave < MATCH_WAVES) {
		client_print(0, print_chat, "[TD] Wave %d cleared: $%d each.", g_Wave, money)
		if (g_Crate && g_Wave >= g_CrateUntil) crate_gone()
		if (g_Wave % CRATE_EVERY == 0) crate_comes(-1)
		start_build()
		return
	}
	g_Phase = PHASE_WON
	g_PhaseEnds = get_gametime() + PARTY_SECONDS
	client_cmd(0, "spk ambience/goal_1")
}

lose()
{
	music_stops()
	g_Phase = PHASE_LOST
	g_PhaseEnds = get_gametime() + RESTART_SECONDS
	g_Coming = 0
	for (new i = 0; i < MAX_CREATURES; i++) if (g_Creature[i]) creature_gone(i)
}

players_in()
{
	new count
	for (new id = 1; id <= MaxClients; id++) if (is_user_connected(id) && 1 <= get_user_team(id) <= 2) count++
	return count
}

bool:all_ready()
{
	new count
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_connected(id) || is_user_bot(id) || !(1 <= get_user_team(id) <= 2)) continue
		if (!g_Ready[id]) return false
		count++
	}
	return count > 0
}

public tick(thinker)
{
	// The match is over and the map about to change.
	if (g_Leaving) return
	new Float:now = get_gametime()
	entity_set_float(thinker, EV_FL_nextthink, now + TICK)
	g_LastTick++
	if (g_PuddlesDue) puddles_fall()
	switch (g_Phase) {
		case PHASE_WAITING: {
			if (rotation_due()) next_map()
			else if (players_in()) start_build()
		}
		case PHASE_BUILD: if (now >= g_PhaseEnds || all_ready()) start_fight()
		case PHASE_FIGHT: {
			if (g_Coming && now >= g_NextCreature) pack_comes(now)
			new left
			for (new i = 0; i < MAX_CREATURES; i++) {
				if (!g_Creature[i]) continue
				creature_burns(i, now)
				if (!g_Creature[i]) continue
				creature_moves(i, now)
				if (g_Phase != PHASE_FIGHT) break
				if (g_Creature[i]) left++
			}
			if (g_Phase == PHASE_FIGHT) {
				turrets_fire(now)
				if (!left && !g_Coming) end_fight()
			}
		}
		case PHASE_WON: {
			if (!(g_LastTick % 4)) firework()
			if (now >= g_PhaseEnds) next_map()
		}
		case PHASE_LOST: if (now >= g_PhaseEnds) {
			if (rotation_due()) next_map()
			else new_match()
		}
	}
	for (new id = 1; id <= MaxClients; id++) if (g_Tool[id]) tool_moves(id)
	if (g_Crate) crate_moves()
	if (!(g_LastTick % 5)) {
		show_state(now)
		for (new id = 1; id <= MaxClients; id++) {
			if (g_MenuSquare[id] >= 0 && now < g_MarkUntil[id]) mark_square(id, g_MenuSquare[id])
			if (is_user_alive(id)) watch_stuck(id, now)
		}
	}
	tell_pages()
}

// An admin's new game (nostalgia_admin.sma): the match starts over at its first wave. The map's time starts over too, so a
// change that is due waits until the server sends the new time.
public nostalgia_new_game()
{
	if (!g_Made || g_Leaving) return
	g_NextMap[0] = 0
	new_match()
}

next_map()
{
	new map[32]
	if (g_NextMap[0]) copy(map, charsmax(map), g_NextMap)
	else get_mapname(map, charsmax(map))
	copy(g_NextMap, charsmax(g_NextMap), map)
	g_Leaving = true
	// As nostalgia_mapchange.sma tells them: the players' pages then get the map's files before they join it.
	client_print(0, print_console, "[nostalgia-map] change %s", map)
	set_task(1.0, "change_level")
}

public change_level() server_cmd("changelevel %s", g_NextMap)

bool:rotation_due() return g_NextMap[0] && get_systime() >= g_NextDue

// td_next <map> <time>: the server's rotation goes on to that map after the match that runs at that time, or after one that
// is won before it. Without them there is no next map.
public server_next()
{
	if (g_Leaving) return
	g_NextMap[0] = 0
	if (read_argc() != 3) return
	new map[32], due[16]
	read_argv(1, map, charsmax(map))
	read_argv(2, due, charsmax(due))
	if (!is_map_valid(map)) {
		server_print("[TD] no map %s", map)
		return
	}
	copy(g_NextMap, charsmax(g_NextMap), map)
	g_NextDue = str_to_num(due)
}

// Creatures.

// As many as the wave sends at once. Whoever finds no room by the portal waits for it, and the rest with them.
pack_comes(Float:now)
{
	new turn = wave_turn(), Float:gap
	for (new i = 0; i < WAVE_TOGETHER[turn] && g_Coming; i++) {
		new next = WAVE_COUNT[turn] - g_Coming
		if (!creature_comes(WAVE_KIND[turn][next], WAVE_SUPER[turn][next] ? powers_of(g_Wave) : 0, now)) return
		g_Coming--
		gap += MATCH_GAP * float(CREATURE_SIZE[WAVE_KIND[turn][next]])
	}
	g_NextCreature = now + gap
}

bool:creature_comes(kind, powers, Float:now)
{
	new slot = -1
	for (new i = 0; i < MAX_CREATURES && slot < 0; i++) if (!g_Creature[i]) slot = i
	if (slot < 0) return false
	g_CreatureKind[slot] = kind
	g_CreaturePowers[slot] = powers
	// A square of the plan's start it fits on, with nobody there.
	new walker = walker_by(slot), spots[32], count, Float:origin[3]
	path_ready(walker)
	for (new at = 0; at < g_Cols * g_Rows && count < sizeof spots; at++) {
		if (g_Marks[at] != 'S' || g_Field[walker][at] == NO_WAY) continue
		creature_spot(slot, at, origin)
		if (crowded(slot, origin) < 0) spots[count++] = at
	}
	if (!count) return false
	new entity = create_entity("info_target")
	if (!entity) return false
	new at = spots[random(count)]
	g_Creature[slot] = entity
	g_CreatureOf[entity] = slot
	g_CreatureAt[slot] = at
	g_CreatureTo[slot] = at
	g_CreatureSpeed[slot] = CREATURE_SPEED[kind] * floatmin(MATCH_QUICKEST, 1.0 + MATCH_QUICKER * float(g_Wave - 1))
	g_CreatureBounty[slot] = CREATURE_BOUNTY[kind] * crowd() * (powers ? SUPER_BOUNTY : 1.0) * RULES_BOUNTY[g_Rules]
	g_CreatureFull[slot] = CREATURE_HEALTH[kind] * growth(g_Wave) * crowd() * (powers & POWER_SHINE ? SHINE_HEALTH : 1.0) * RULES_HEALTH[g_Rules]
	g_CreatureHealth[slot] = g_CreatureFull[slot]
	g_CreatureSlowUntil[slot] = 0.0
	g_CreatureBurnUntil[slot] = 0.0
	g_CreatureShootAt[slot] = now + random_float(0.5, 1.5)
	arrayset(_:g_Share[slot], _:0.0, sizeof g_Share[])

	entity_set_string(entity, EV_SZ_classname, "td_creature")
	entity_set_model(entity, LOOK_MODEL[LOOK_MODEL_FROM[kind] + g_Coming % LOOK_MODELS[kind]])
	entity_set_int(entity, EV_INT_body, LOOK_HEADS[kind] ? random(LOOK_HEADS[kind]) : LOOK_BODY[kind])
	if (LOOK_SKINS[kind]) entity_set_int(entity, EV_INT_skin, random(LOOK_SKINS[kind]))
	new Float:low[3], Float:high[3], Float:wide = LOOK_WIDE[kind]
	xs_vec_set(low, -wide, -wide, -LOOK_RAISED[kind])
	xs_vec_set(high, wide, wide, LOOK_TALL[kind] - LOOK_RAISED[kind])
	entity_set_size(entity, low, high)
	entity_set_int(entity, EV_INT_solid, SOLID_BBOX)
	entity_set_int(entity, EV_INT_movetype, MOVETYPE_NOCLIP)
	entity_set_int(entity, EV_INT_flags, entity_get_int(entity, EV_INT_flags) | FL_MONSTER)
	entity_set_float(entity, EV_FL_takedamage, 1.0)
	entity_set_float(entity, EV_FL_health, 100000.0)
	entity_set_int(entity, EV_INT_sequence, LOOK_WALK[kind])
	// Heads and waists straight: at 0 they are turned as far as they go.
	for (new i = EV_BYTE_controller1; i <= EV_BYTE_controller4; i++) entity_set_byte(entity, i, 127)
	entity_set_float(entity, EV_FL_animtime, now)
	entity_set_float(entity, EV_FL_framerate, LOOK_STRIDE[kind] * g_CreatureSpeed[slot] / CREATURE_SPEED[kind])
	// Powers show: armour shines, a leaper glows green, and a faint one is hard to see.
	if (powers & POWER_SHINE) set_rendering(entity, kRenderFxGlowShell, 255, 190, 40, kRenderNormal, 20)
	else if (powers & POWER_LEAP) set_rendering(entity, kRenderFxGlowShell, 60, 255, 90, kRenderNormal, 12)
	if (powers & POWER_FAINT) {
		entity_set_int(entity, EV_INT_rendermode, kRenderTransAlpha)
		entity_set_float(entity, EV_FL_renderamt, 55.0)
		if (!(powers & ~POWER_FAINT)) entity_set_int(entity, EV_INT_renderfx, kRenderFxNone)
	}
	creature_spot(slot, at, origin)
	// Those who fly come out of the portal like everyone, and rise from there.
	if (CREATURE_FLIES[kind]) origin[2] = square_z(at) + 1.0 + LOOK_RAISED[kind]
	entity_set_origin(entity, origin)
	if (LOOK_RIFLE[kind][0]) g_CreatureRifle[slot] = rifle(entity, LOOK_RIFLE[kind])
	if (LOOK_TRAILS[kind]) trail(entity, powers, LOOK_TRAIL[kind][0], LOOK_TRAIL[kind][1], LOOK_TRAIL[kind][2])
	return true
}

// A rifle in the hands of a player's model, as hard to see as whoever holds it.
rifle(holder, const model[])
{
	new entity = create_entity("info_target")
	if (!entity) return 0
	entity_set_string(entity, EV_SZ_classname, "td_rifle")
	entity_set_model(entity, model)
	entity_set_int(entity, EV_INT_solid, SOLID_NOT)
	entity_set_int(entity, EV_INT_movetype, MOVETYPE_FOLLOW)
	entity_set_edict(entity, EV_ENT_aiment, holder)
	entity_set_int(entity, EV_INT_rendermode, entity_get_int(holder, EV_INT_rendermode))
	entity_set_float(entity, EV_FL_renderamt, entity_get_float(holder, EV_FL_renderamt))
	return entity
}

// Runners have a streak of light behind them: their own side's, or the colour of their power.
trail(entity, powers, red, green, blue)
{
	message_begin(MSG_BROADCAST, SVC_TEMPENTITY)
	write_byte(TE_BEAMFOLLOW)
	write_short(entity)
	write_short(g_SmokeSprite)
	write_byte(6)
	write_byte(7)
	write_byte(powers & POWER_LEAP ? 60 : powers & POWER_SHINE ? 255 : red)
	write_byte(powers & POWER_LEAP ? 255 : powers & POWER_SHINE ? 190 : green)
	write_byte(powers & POWER_LEAP ? 90 : powers & POWER_SHINE ? 40 : blue)
	write_byte(powers & POWER_FAINT ? 60 : 160)
	message_end()
}

// Which of td_paths.inc's walkers a creature is.
walker_by(i) return CREATURE_FLIES[g_CreatureKind[i]] ? WALKER_FLIES : walker_of(CREATURE_SIZE[g_CreatureKind[i]], g_CreaturePowers[i] & POWER_LEAP)

// Where a creature stands on a square: a big one between it and those east and south of it, a leaper on top of what it leaps,
// one that flies over all of it until it comes down to the crystal.
creature_spot(i, at, Float:origin[3])
{
	new Float:shift = float(CREATURE_SIZE[g_CreatureKind[i]] - 1) * g_Square / 2.0
	origin[0] = square_x(at) + shift
	origin[1] = square_y(at) - shift
	origin[2] = ground_at(origin[0], origin[1]) + 1.0 + LOOK_RAISED[g_CreatureKind[i]]
	if (CREATURE_FLIES[g_CreatureKind[i]]) {
		if (g_Field[WALKER_FLIES][at] > LANDS_FROM) origin[2] += LOOK_HOVER[g_CreatureKind[i]]
		return
	}
	if (!(g_CreaturePowers[i] & POWER_LEAP)) return
	new size = CREATURE_SIZE[g_CreatureKind[i]]
	for (new r = 0; r < size; r++)
		for (new c = 0; c < size; c++)
			if (g_Standing[at + c + r * g_Cols] == STANDS_LOW) origin[2] = square_z(at) + 88.0 + LOOK_RAISED[g_CreatureKind[i]]
}

// The crystal shows how many lives are left (packages/protocol's crystal.ts): the map has a piece for each look, all at the
// same place, of which one is seen. A map without them keeps the whole crystal.
crystal_shows()
{
	new look
	while (look < sizeof CRYSTAL_STAGES && g_Lives <= CRYSTAL_STAGES[look]) look++
	if (look == g_CrystalLook) return
	new bool:worse = g_CrystalLook >= 0 && look > g_CrystalLook, name[16], entity
	crystal_name(look, name, charsmax(name))
	if (!find_ent_by_tname(-1, name)) return
	g_CrystalLook = look
	for (new i = 0; i <= sizeof CRYSTAL_STAGES; i++) {
		crystal_name(i, name, charsmax(name))
		entity = -1
		while ((entity = find_ent_by_tname(entity, name))) {
			new effects = entity_get_int(entity, EV_INT_effects)
			entity_set_int(entity, EV_INT_effects, i == look ? effects & ~EF_NODRAW : effects | EF_NODRAW)
			entity_set_float(entity, EV_FL_renderamt, i == look ? CRYSTAL_CLEAR : 0.0)
		}
	}
	engfunc(EngFunc_LightStyle, CRYSTAL_STYLE, CRYSTAL_LIGHT[look])
	if (worse) crystal_breaks(look == sizeof CRYSTAL_STAGES)
}

crystal_name(look, name[], size)
{
	if (look) formatex(name, size, "td_crystal%d", look)
	else copy(name, size, "td_crystal")
}

// Splinters fly off it, and everyone hears it crack, or break for good.
crystal_breaks(bool:whole)
{
	client_cmd(0, whole ? "spk debris/bustglass2" : "spk debris/glass2")
	new name[16], Float:low[3], Float:high[3], Float:at[3]
	crystal_name(g_CrystalLook, name, charsmax(name))
	new entity = find_ent_by_tname(-1, name)
	entity_get_vector(entity, EV_VEC_absmin, low)
	entity_get_vector(entity, EV_VEC_absmax, high)
	for (new i = 0; i < 3; i++) at[i] = (low[i] + high[i]) / 2.0
	message_begin_f(MSG_PVS, SVC_TEMPENTITY, at)
	write_byte(TE_BREAKMODEL)
	for (new i = 0; i < 3; i++) write_coord_f(at[i])
	write_coord_f(40.0)
	write_coord_f(40.0)
	write_coord_f(60.0)
	for (new i = 0; i < 3; i++) write_coord_f(i == 2 ? 90.0 : 0.0)
	write_byte(14)
	write_short(g_GlassModel)
	write_byte(whole ? 28 : 10)
	write_byte(25)
	write_byte(BREAKS_GLASS)
	message_end()
}

creature_moves(i, Float:now)
{
	new entity = g_Creature[i], walker = walker_by(i), kind = g_CreatureKind[i], powers = g_CreaturePowers[i]
	path_ready(walker)
	if (!g_Field[walker][g_CreatureAt[i]]) {
		g_Lives -= CREATURE_LIVES[kind]
		client_cmd(0, "spk buttons/button10")
		crystal_shows()
		creature_gone(i)
		if (g_Lives <= 0) lose()
		return
	}
	new Float:origin[3], Float:spot[3], Float:velocity[3]
	entity_get_vector(entity, EV_VEC_origin, origin)
	new Float:speed = g_CreatureSpeed[i]
	if (now < g_CreatureSlowUntil[i]) speed *= 1.0 - g_CreatureSlow[i]
	creature_spot(i, g_CreatureTo[i], spot)
	if (get_distance_2d(origin, spot) <= speed * TICK * 0.6) g_CreatureAt[i] = g_CreatureTo[i]
	if (g_CreatureAt[i] == g_CreatureTo[i]) {
		g_CreatureTo[i] = path_next(walker, g_CreatureAt[i])
		creature_spot(i, g_CreatureTo[i], spot)
	}
	creature_bites_players(i, entity, origin, now)
	if (CREATURE_SHOT[kind] > 0.0) creature_shoots(i, entity, origin, now)
	new blocker = turret_in_way(i)
	if (blocker >= 0) {
		g_TurretHealth[blocker] -= CREATURE_BITE[kind] * growth(g_Wave) * TICK
		if (!(g_LastTick % 5)) sparks(g_TurretSquare[blocker])
		if (g_TurretHealth[blocker] <= 0.0) turret_breaks(blocker)
	}
	new bool:waits = blocker >= 0
	if (!waits && someone_ahead(i, origin, spot)) {
		// Round whoever is in front, if there is a free square beside them that is on the way too.
		new beside = g_CreatureTo[i] == g_CreatureAt[i] ? -1 : square_beside(i, walker)
		if (beside < 0) waits = true
		else {
			g_CreatureTo[i] = beside
			creature_spot(i, beside, spot)
			waits = someone_ahead(i, origin, spot)
		}
	}
	// Who walks keeps to the ground under their feet, not to the next square's, which a ramp has lower or higher.
	new Float:ground = ground_at(origin[0], origin[1])
	if (!CREATURE_FLIES[kind]) spot[2] += ground - ground_at(spot[0], spot[1])
	if (waits) {
		velocity[2] = (spot[2] - origin[2]) * 4.0
		if (blocker >= 0) velocity[2] = 0.0
		entity_set_vector(entity, EV_VEC_velocity, velocity)
		return
	}
	xs_vec_sub(spot, origin, velocity)
	new Float:rise = velocity[2]
	velocity[2] = 0.0
	new Float:far = floatmax(1.0, vector_length(velocity))
	new Float:angles[3]
	vector_to_angle(velocity, angles)
	angles[0] = 0.0
	angles[1] -= LOOK_FACES[kind]
	entity_set_vector(entity, EV_VEC_angles, angles)
	xs_vec_mul_scalar(velocity, speed / far, velocity)
	// The chicken has no walk: it hops along.
	if (kind == CREATURE_CHICKEN && !(powers & POWER_LEAP && spot[2] > ground + 1.5)) rise = ground + ((g_LastTick + i) % 4 < 2 ? 12.0 : 1.0) - origin[2]
	// And goes as steeply as the ground does until the next tick.
	new Float:slope = CREATURE_FLIES[kind] ? 0.0 : (ground_at(origin[0] + velocity[0] * TICK, origin[1] + velocity[1] * TICK) - ground) / TICK
	velocity[2] = CREATURE_FLIES[kind] ? floatclamp(rise * 3.0, -CLIMB, CLIMB) : slope + floatclamp(rise * 6.0, -400.0, 400.0)
	entity_set_vector(entity, EV_VEC_velocity, velocity)
}

Float:get_distance_2d(const Float:a[3], const Float:b[3])
{
	return floatsqroot((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]))
}

// The turret a creature has to break: one where it steps next, unless it can leap it.
turret_in_way(i)
{
	if (CREATURE_FLIES[g_CreatureKind[i]]) return -1
	new size = CREATURE_SIZE[g_CreatureKind[i]]
	for (new r = 0; r < size; r++)
		for (new c = 0; c < size; c++) {
			new at = g_CreatureTo[i] + c + r * g_Cols
			if (g_Standing[at] == STANDS_NOTHING || (g_Standing[at] == STANDS_LOW && g_CreaturePowers[i] & POWER_LEAP)) continue
			return g_TurretAt[at]
		}
	return -1
}

// Creatures don't walk through each other: one waits while another, nearer the exit, stands where it is going.
bool:someone_ahead(i, const Float:origin[3], const Float:spot[3])
{
	new Float:other[3], far = g_Field[walker_by(i)][g_CreatureAt[i]]
	for (new j = 0; j < MAX_CREATURES; j++) {
		if (j == i || !g_Creature[j]) continue
		new theirs = g_Field[walker_by(j)][g_CreatureAt[j]]
		if (theirs > far || (theirs == far && j > i)) continue
		entity_get_vector(g_Creature[j], EV_VEC_origin, other)
		if (get_distance_2d(origin, other) >= room_for(i, j)) continue
		// Only those on the side it walks to.
		if ((other[0] - origin[0]) * (spot[0] - origin[0]) + (other[1] - origin[1]) * (spot[1] - origin[1]) > 0.0) return true
	}
	return false
}

// How far apart two creatures keep. Those who fly and those who walk don't meet.
Float:room_for(i, j)
{
	new one = g_CreatureKind[i], other = g_CreatureKind[j]
	return CREATURE_FLIES[one] == CREATURE_FLIES[other] ? LOOK_WIDE[one] + LOOK_WIDE[other] + 4.0 : 0.0
}

// Who stands too near a place for a creature to be there too, or -1.
crowded(i, const Float:spot[3])
{
	new Float:other[3]
	for (new j = 0; j < MAX_CREATURES; j++) {
		if (j == i || !g_Creature[j]) continue
		entity_get_vector(g_Creature[j], EV_VEC_origin, other)
		if (get_distance_2d(spot, other) < room_for(i, j)) return j
	}
	return -1
}

// Another square next to a creature's own that is nearer the exit, with nobody and no turret on it: -1 when there is none.
square_beside(i, walker)
{
	new at = g_CreatureAt[i], col = at % g_Cols, row = at / g_Cols, best = -1, Float:spot[3]
	for (new k = 0; k < sizeof AROUND_X; k++) {
		new c = col + AROUND_X[k], r = row + AROUND_Y[k]
		if (c < 0 || r < 0 || c >= g_Cols || r >= g_Rows) continue
		new to = r * g_Cols + c
		if (to == g_CreatureTo[i] || g_Field[walker][to] >= g_Field[walker][at] || path_toll(walker, c, r)) continue
		// Diagonally, both squares it would cut across have to be free of walls and turrets too.
		if (AROUND_X[k] && AROUND_Y[k] && (path_toll(walker, c, row) || path_toll(walker, col, r))) continue
		creature_spot(i, to, spot)
		if (crowded(i, spot) >= 0) continue
		if (best < 0 || g_Field[walker][to] < g_Field[walker][best]) best = to
	}
	return best
}

creature_bites_players(i, entity, const Float:origin[3], Float:now)
{
	if (now < g_CreatureBiteAt[i]) return
	new Float:other[3]
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_alive(id)) continue
		entity_get_vector(id, EV_VEC_origin, other)
		if (floatabs(other[2] - 36.0 - origin[2] + LOOK_RAISED[g_CreatureKind[i]]) > 60.0 || get_distance_2d(origin, other) > BITE_RANGE + LOOK_WIDE[g_CreatureKind[i]]) continue
		g_CreatureBiteAt[i] = now + BITE_EVERY
		ExecuteHamB(Ham_TakeDamage, id, entity, entity, CREATURE_BITE[g_CreatureKind[i]] * BITE_PLAYER * BITE_EVERY * 2.0, DMG_SLASH)
	}
}

// A soldier shoots as it walks: at the nearest turret it sees, or at the nearest player when there is none.
creature_shoots(i, entity, const Float:origin[3], Float:now)
{
	if (now < g_CreatureShootAt[i]) return
	g_CreatureShootAt[i] = now + SHOOT_EVERY
	new kind = g_CreatureKind[i], turret = -1, player, Float:near = CREATURE_REACH[kind], Float:from[3], Float:spot[3], Float:aim[3]
	xs_vec_copy(origin, from)
	from[2] += SHOOT_HIGH
	for (new t = 0; t < MATCH_MAX_TURRETS; t++) {
		if (!g_TurretUsed[t]) continue
		entity_get_vector(g_TurretGun[t], EV_VEC_origin, spot)
		spot[2] += 20.0
		new Float:far = get_distance_2d(from, spot)
		if (far > near || !clear_line(from, spot)) continue
		near = far
		turret = t
		xs_vec_copy(spot, aim)
	}
	if (turret < 0) for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_alive(id)) continue
		entity_get_vector(id, EV_VEC_origin, spot)
		new Float:far = get_distance_2d(from, spot)
		if (far > near || !clear_line(from, spot)) continue
		near = far
		player = id
		xs_vec_copy(spot, aim)
	}
	if (turret < 0 && !player) return
	new bool:zaps = kind == CREATURE_VORTIGAUNT || kind == CREATURE_CONTROLLER
	if (zaps) {
		beam(from, aim, 2, 20, 90, 255, 90)
		emit_sound(entity, CHAN_WEAPON, ZAP_SOUND, 0.5, ATTN_NORM, 0, PITCH_NORM)
	}
	else {
		tracer(from, aim)
		emit_sound(entity, CHAN_WEAPON, GUNSHOT_SOUND, 0.5, ATTN_NORM, 0, PITCH_NORM)
	}
	if (player) {
		ExecuteHamB(Ham_TakeDamage, player, entity, entity, CREATURE_SHOT[kind] * SHOOT_EVERY, zaps ? DMG_SHOCK : DMG_BULLET)
		return
	}
	g_TurretHealth[turret] -= CREATURE_SHOT[kind] * growth(g_Wave) * SHOOT_EVERY
	if (g_TurretHealth[turret] <= 0.0) turret_breaks(turret)
}

// Shots at a creature: the game's own damage, more for a player's level.
public creature_hurt(entity, inflictor, attacker, Float:damage, bits)
{
	new slot = slot_of(entity)
	if (slot < 0) return HAM_IGNORED
	if (1 <= attacker <= MaxClients) hurt(slot, attacker, damage * (1.0 + LEVEL_DAMAGE * float(g_Level[attacker] - 1)))
	return HAM_SUPERCEDE
}

slot_of(entity) return 0 < entity < sizeof g_CreatureOf ? g_CreatureOf[entity] : -1

hurt(i, player, Float:damage)
{
	damage = floatmin(damage, g_CreatureHealth[i])
	g_CreatureHealth[i] -= damage
	if (1 <= player <= MaxClients) g_Share[i][player] += damage
	if (g_CreatureHealth[i] > 0.0) return
	// Each player gets the part of its bounty that they and their turrets earned.
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_connected(id) || g_Share[i][id] <= 0.0) continue
		new Float:part = g_CreatureBounty[i] * g_Share[i][id] / g_CreatureFull[i]
		give_money(id, floatround(part))
		gain(id, part / crowd())
	}
	new entity = g_Creature[i], Float:origin[3]
	entity_get_vector(entity, EV_VEC_origin, origin)
	emit_sound(entity, CHAN_VOICE, LOOK_DIES[g_CreatureKind[i]], 0.8, ATTN_NORM, 0, PITCH_NORM)
	message_begin_f(MSG_PVS, SVC_TEMPENTITY, origin)
	write_byte(TE_PARTICLEBURST)
	write_coord_f(origin[0])
	write_coord_f(origin[1])
	write_coord_f(origin[2] + 20.0)
	write_short(40)
	write_byte(70)
	write_byte(5)
	message_end()
	creature_gone(i)
}

creature_gone(i)
{
	g_CreatureOf[g_Creature[i]] = -1
	remove_entity(g_Creature[i])
	g_Creature[i] = 0
	if (g_CreatureRifle[i]) remove_entity(g_CreatureRifle[i])
	g_CreatureRifle[i] = 0
}

// Players walk through creatures, which would otherwise hold them fast. Shots still hit: they are fired after the move.
public client_PreThink(id) creatures_solid(SOLID_NOT)
public client_PostThink(id) creatures_solid(SOLID_BBOX)

creatures_solid(solid)
{
	if (g_Phase != PHASE_FIGHT) return
	for (new i = 0; i < MAX_CREATURES; i++) if (g_Creature[i]) entity_set_int(g_Creature[i], EV_INT_solid, solid)
}

public seen_by(es, number, entity, host, flags, player, set)
{
	if (!player && slot_of(entity) >= 0 && get_orig_retval()) set_es(es, ES_Solid, SOLID_NOT)
}

// Turrets.

Float:turret_health(i) return TURRET_HEALTH[g_TurretKind[i]] * floatpower(UPGRADE_HEALTH, float(g_TurretLevel[i] - 1))
Float:turret_damage(i) return TURRET_DAMAGE[g_TurretKind[i]] * floatpower(UPGRADE_DAMAGE, float(g_TurretLevel[i] - 1))
Float:turret_range(i) return TURRET_RANGE[g_TurretKind[i]] + UPGRADE_RANGE * float(g_TurretLevel[i] - 1)

// What a level costs, rounded to 50.
turret_cost(kind, level)
{
	return floatround(float(TURRET_COST[kind]) * floatpower(UPGRADE_COST, float(level - 1)) / 50.0) * 50
}

// Whether this map has a turret, by its rules.
bool:has_turret(kind) return 0 <= kind < RULES_TURRETS[g_Rules]

// A turret's model at a level: which of its four shapes, and the level's own lamps (bodyOf in native/turrets/turrets.ts).
body_of(level) return (level - 1) / 3 + 4 * (level - 1)

// Which base a level stands on.
look_of(level) return level >= UPGRADE_RAMPART ? 2 : level - 1

// Why a turret can't stand on a square, or an empty text when it can.
why_not(at, reason[], size)
{
	copy(reason, size, "")
	if (at < 0 || !is_buildable(at)) return copy(reason, size, "Nothing can be built there.")
	if (g_Wet[at]) return copy(reason, size, "Nothing can be built in a puddle.")
	if (g_Standing[at] != STANDS_NOTHING) return copy(reason, size, "Something stands there already.")
	if (g_Crate && g_CrateSquare == at) return copy(reason, size, g_CrateState == CRATE_FALLS ? "A crate is coming down there." : "Open the crate first.")
	new Float:origin[3]
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_alive(id)) continue
		entity_get_vector(id, EV_VEC_origin, origin)
		if (floatabs(origin[0] - square_x(at)) < g_Square / 2.0 + 17.0 && floatabs(origin[1] - square_y(at)) < g_Square / 2.0 + 17.0 && origin[2] < square_z(at) + 80.0)
			return copy(reason, size, "Someone is standing there.")
	}
	return 0
}

build(at, kind, owner)
{
	new i = -1
	for (new slot = 0; slot < MATCH_MAX_TURRETS && i < 0; slot++) if (!g_TurretUsed[slot]) i = slot
	if (i < 0) return -1
	g_TurretUsed[i] = true
	g_TurretKind[i] = kind
	g_TurretLevel[i] = 1
	g_TurretSquare[i] = at
	g_TurretOwner[i] = owner
	g_TurretPaid[i] = 0
	g_TurretReady[i] = 0.0
	g_TurretLadder[i] = 0
	g_TurretAt[at] = i
	g_TurretBase[i] = brush_entity("func_wall", g_BaseModel[0], at)
	g_TurretGun[i] = create_entity("info_target")
	entity_set_string(g_TurretGun[i], EV_SZ_classname, "td_gun")
	entity_set_model(g_TurretGun[i], TURRET_MODEL[kind])
	entity_set_int(g_TurretGun[i], EV_INT_solid, SOLID_NOT)
	entity_set_int(g_TurretGun[i], EV_INT_movetype, MOVETYPE_NONE)
	turret_looks(i)
	return i
}

brush_entity(const class[], const model[], at)
{
	new entity = create_entity(class), Float:origin[3]
	entity_set_string(entity, EV_SZ_model, model)
	DispatchSpawn(entity)
	origin[0] = square_x(at)
	origin[1] = square_y(at)
	origin[2] = square_z(at)
	entity_set_origin(entity, origin)
	return entity
}

// The base a turret's level stands on, its gun on top, and from a rampart up, its ladder.
turret_looks(i)
{
	new look = look_of(g_TurretLevel[i]), at = g_TurretSquare[i], Float:origin[3]
	origin[0] = square_x(at)
	origin[1] = square_y(at)
	origin[2] = square_z(at)
	entity_set_model(g_TurretBase[i], g_BaseModel[look])
	entity_set_origin(g_TurretBase[i], origin)
	origin[2] += BASE_TALL[look]
	entity_set_origin(g_TurretGun[i], origin)
	entity_set_int(g_TurretGun[i], EV_INT_body, body_of(g_TurretLevel[i]))
	g_Standing[at] = look == 2 ? STANDS_HIGH : STANDS_LOW
	place_ladders()
	g_TurretHealth[i] = turret_health(i)
	paths_changed()
	lift_players(at, BASE_TALL[look])
	tell_turrets()
}

// A ladder's model has a plate far behind it (tools/td-maps, LADDERS). Only the rungs count as where it is: the game looks
// through at most 64 ladders near a player, and with the plates every one would be near.
ladder_room(entity) entity_set_size(entity, Float:{ -40.0, -40.0, 0.0 }, Float:{ 40.0, 40.0, 96.0 })

// How well a side faces the nearest player, who is most likely the one who built it: 1 to 200.
side_faces(at, side)
{
	new Float:spot[3], Float:origin[3], Float:near = 99999.0, Float:x, Float:y
	spot[0] = square_x(at)
	spot[1] = square_y(at)
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_alive(id)) continue
		entity_get_vector(id, EV_VEC_origin, origin)
		new Float:far = floatmax(1.0, get_distance_2d(spot, origin))
		if (far >= near) continue
		near = far
		x = (origin[0] - spot[0]) / far
		y = (origin[1] - spot[1]) / far
	}
	return floatround(100.5 + 99.0 * (x * float(AROUND_X[side]) - y * float(AROUND_Y[side])))
}

// Each rampart's ladder is on a side players can get to: the floor first, then a low turret. It stays on the side it is on
// while nothing is better, and starts on the one that faces its builder. One between others has none: its neighbours lead to it.
place_ladders()
{
	for (new i = 0; i < MATCH_MAX_TURRETS; i++) {
		if (!g_TurretUsed[i]) continue
		new at = g_TurretSquare[i], best = -1, most = 0
		if (g_Standing[at] == STANDS_HIGH) {
			for (new side = 0; side < 4; side++) {
				new beside = at + AROUND_X[side] + AROUND_Y[side] * g_Cols
				if (!is_floor(beside) || g_Standing[beside] == STANDS_HIGH) continue
				new good = g_Standing[beside] == STANDS_NOTHING ? 4000 : 2000
				if (g_TurretLadder[i]) good += g_TurretSide[i] == side ? 1000 : 0
				else good += side_faces(at, side)
				if (good <= most) continue
				most = good
				best = side
			}
		}
		if (g_TurretLadder[i] && best == g_TurretSide[i]) continue
		if (g_TurretLadder[i]) remove_entity(g_TurretLadder[i])
		g_TurretLadder[i] = 0
		g_TurretSide[i] = best
		if (best < 0) continue
		g_TurretLadder[i] = brush_entity("func_ladder", g_LadderModel[best], at)
		ladder_room(g_TurretLadder[i])
		// The game hides its ladders. These are the rungs too.
		entity_set_int(g_TurretLadder[i], EV_INT_rendermode, kRenderTransAlpha)
		entity_set_float(g_TurretLadder[i], EV_FL_renderamt, 255.0)
	}
}

// Whoever stands on a base that grows comes up with it.
lift_players(at, Float:tall)
{
	new Float:origin[3]
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_alive(id)) continue
		entity_get_vector(id, EV_VEC_origin, origin)
		if (floatabs(origin[0] - square_x(at)) > g_Square / 2.0 + 17.0 || floatabs(origin[1] - square_y(at)) > g_Square / 2.0 + 17.0) continue
		if (origin[2] < square_z(at) + 40.0 || origin[2] > square_z(at) + tall + 37.0) continue
		origin[2] = square_z(at) + tall + 38.0
		entity_set_origin(id, origin)
	}
}

turret_gone(i)
{
	g_TurretUsed[i] = false
	g_TurretAt[g_TurretSquare[i]] = -1
	g_Standing[g_TurretSquare[i]] = STANDS_NOTHING
	remove_entity(g_TurretBase[i])
	remove_entity(g_TurretGun[i])
	if (g_TurretLadder[i]) remove_entity(g_TurretLadder[i])
	g_TurretLadder[i] = 0
	place_ladders()
	paths_changed()
	tell_turrets()
}

turret_breaks(i)
{
	new Float:origin[3]
	entity_get_vector(g_TurretGun[i], EV_VEC_origin, origin)
	explosion(origin, 20)
	turret_gone(i)
	client_print(0, print_chat, "[TD] The creatures broke a turret.")
}

// How far a creature still has to go.
way_left(i)
{
	new walker = walker_by(i)
	path_ready(walker)
	return g_Field[walker][g_CreatureAt[i]]
}

// Each turret shoots the creature in its sight that is nearest the exit.
turrets_fire(Float:now)
{
	new Float:muzzle[3], Float:origin[3]
	for (new i = 0; i < MATCH_MAX_TURRETS; i++) {
		if (!g_TurretUsed[i] || now < g_TurretReady[i]) continue
		entity_get_vector(g_TurretGun[i], EV_VEC_origin, muzzle)
		muzzle[2] += TURRET_MUZZLE[g_TurretKind[i]]
		new target = -1, least = NO_WAY, Float:range = turret_range(i)
		for (new c = 0; c < MAX_CREATURES; c++) {
			if (!g_Creature[c] || way_left(c) >= least) continue
			entity_get_vector(g_Creature[c], EV_VEC_origin, origin)
			origin[2] += LOOK_TALL[g_CreatureKind[c]] / 2.0 - LOOK_RAISED[g_CreatureKind[c]]
			if (get_distance_2d(muzzle, origin) > range || !clear_line(muzzle, origin)) continue
			target = c
			least = way_left(c)
		}
		if (target < 0) continue
		g_TurretReady[i] = now + TURRET_EVERY[g_TurretKind[i]] - 0.01
		entity_get_vector(g_Creature[target], EV_VEC_origin, origin)
		origin[2] += LOOK_TALL[g_CreatureKind[target]] / 2.0 - LOOK_RAISED[g_CreatureKind[target]]
		turret_shoots(i, target, muzzle, origin, now)
	}
}

// Walls stop shots. Turrets don't: each would hide the next.
bool:clear_line(const Float:from[3], const Float:to[3])
{
	new Float:end[3]
	trace_line(-1, from, to, end)
	if (get_distance_f(end, to) < 8.0) return true
	new hit = traceresult(TR_Hit)
	return pev_valid(hit) && hit > MaxClients
}

turret_shoots(i, target, const Float:muzzle[3], const Float:origin[3], Float:now)
{
	new kind = g_TurretKind[i], owner = g_TurretOwner[i], Float:damage = turret_damage(i)
	new Float:angles[3], Float:way[3], gun = g_TurretGun[i]
	xs_vec_sub(origin, muzzle, way)
	vector_to_angle(way, angles)
	angles[0] = 0.0
	entity_set_vector(gun, EV_VEC_angles, angles)
	emit_sound(gun, CHAN_WEAPON, TURRET_SOUND[kind], TURRET_LOUD[kind], ATTN_IDLE, 0, PITCH_NORM)
	switch (kind) {
		case TURRET_GUN: tracer(muzzle, origin)
		case TURRET_CANNON: explosion(origin, 10)
		case TURRET_FROST: beam(muzzle, origin, 2, 12, 80, 170, 255)
	}
	if (TURRET_JUMPS[kind]) {
		lightning(i, target, muzzle, origin)
		return
	}
	if (TURRET_PIERCE[kind] > 0.0 || TURRET_CONE[kind] > 0.0) {
		sweep(i, muzzle, origin, now)
		return
	}
	if (TURRET_SLOW[kind] > 0.0) {
		g_CreatureSlow[target] = TURRET_SLOW[kind]
		g_CreatureSlowUntil[target] = now + TURRET_SLOW_FOR[kind]
	}
	if (TURRET_SPLASH[kind] <= 0.0) {
		hurt(target, owner, damage)
		return
	}
	new Float:other[3]
	for (new c = 0; c < MAX_CREATURES; c++) {
		if (!g_Creature[c]) continue
		entity_get_vector(g_Creature[c], EV_VEC_origin, other)
		if (get_distance_2d(origin, other) <= TURRET_SPLASH[kind]) hurt(c, owner, damage)
	}
}

// The middle of a creature, which is what is shot at.
creature_middle(c, Float:origin[3])
{
	entity_get_vector(g_Creature[c], EV_VEC_origin, origin)
	origin[2] += LOOK_TALL[g_CreatureKind[c]] / 2.0 - LOOK_RAISED[g_CreatureKind[c]]
}

// Lightning jumps from its target to the nearest one it hasn't hit, and on from there. The same as struck in
// packages/protocol's shots.ts, and so is sweep.
lightning(i, target, const Float:muzzle[3], const Float:origin[3])
{
	new kind = g_TurretKind[i], bool:hit[MAX_CREATURES], Float:from[3], Float:at[3], Float:other[3]
	xs_vec_copy(muzzle, from)
	xs_vec_copy(origin, at)
	for (new jumps = 0; target >= 0; jumps++) {
		beam(from, at, 3, 26, 190, 140, 255)
		hit[target] = true
		hurt(target, g_TurretOwner[i], turret_damage(i))
		if (jumps >= TURRET_JUMPS[kind]) break
		target = -1
		new Float:least = TURRET_JUMP[kind]
		for (new c = 0; c < MAX_CREATURES; c++) {
			if (!g_Creature[c] || hit[c]) continue
			creature_middle(c, other)
			new Float:far = get_distance_2d(at, other)
			if (far > least || !clear_line(at, other)) continue
			least = far
			target = c
		}
		if (target < 0) break
		xs_vec_copy(at, from)
		creature_middle(target, at)
	}
}

// A shot that hits everyone ahead of the turret: in a line as wide as it pierces, or in a cone. Fire burns on.
sweep(i, const Float:muzzle[3], const Float:origin[3], Float:now)
{
	new kind = g_TurretKind[i], Float:range = turret_range(i), Float:far = floatmax(1.0, get_distance_2d(muzzle, origin))
	new Float:dx = (origin[0] - muzzle[0]) / far, Float:dy = (origin[1] - muzzle[1]) / far, Float:other[3]
	if (TURRET_PIERCE[kind] > 0.0) {
		new Float:end[3]
		for (new k = 0; k < 3; k++) end[k] = muzzle[k] + (origin[k] - muzzle[k]) * range / far
		trace_line(-1, muzzle, end, end)
		beam(muzzle, end, 4, 40, 110, 255, 190)
	}
	else flames(muzzle, origin)
	for (new c = 0; c < MAX_CREATURES; c++) {
		if (!g_Creature[c]) continue
		creature_middle(c, other)
		new Float:x = other[0] - muzzle[0], Float:y = other[1] - muzzle[1]
		new Float:ahead = x * dx + y * dy, Float:aside = floatabs(x * dy - y * dx)
		if (ahead <= 0.0 || get_distance_2d(muzzle, other) > range) continue
		if (aside > (TURRET_PIERCE[kind] > 0.0 ? TURRET_PIERCE[kind] : ahead * floattan(TURRET_CONE[kind], degrees))) continue
		if (!clear_line(muzzle, other)) continue
		if (TURRET_BURN[kind] > 0.0) {
			new Float:burn = TURRET_BURN[kind] * floatpower(UPGRADE_DAMAGE, float(g_TurretLevel[i] - 1))
			if (now >= g_CreatureBurnUntil[c] || burn >= g_CreatureBurn[c]) {
				g_CreatureBurn[c] = burn
				g_CreatureBurnBy[c] = g_TurretOwner[i]
			}
			g_CreatureBurnUntil[c] = now + TURRET_BURN_FOR[kind]
		}
		hurt(c, g_TurretOwner[i], turret_damage(i))
	}
}

// A creature on fire loses health all the while, and shows it twice a second.
creature_burns(i, Float:now)
{
	if (now >= g_CreatureBurnUntil[i]) return
	if (!((g_LastTick + i) % 5)) {
		new Float:origin[3]
		creature_middle(i, origin)
		flame(origin, 4)
	}
	hurt(i, g_CreatureBurnBy[i], g_CreatureBurn[i] * TICK)
}

// Building, by menu or by command.

// The square a player looks at: the turret itself, or the floor.
looked_at(id)
{
	new Float:eye[3], Float:view[3], Float:end[3], Float:ahead[3]
	entity_get_vector(id, EV_VEC_origin, eye)
	entity_get_vector(id, EV_VEC_view_ofs, view)
	xs_vec_add(eye, view, eye)
	if (g_Places) return place_looked_at(id, eye)
	velocity_by_aim(id, floatround(REACH), ahead)
	xs_vec_add(eye, ahead, end)
	trace_line(id, eye, end, end)
	// A little further, to be inside what was hit and not on its face.
	xs_vec_normalize(ahead, ahead)
	xs_vec_add(end, ahead, end)
	return square_under(end)
}

// On a map with places for turrets: the last one the look passes over, or the one it meets; else the floor. The same as
// lookedAt on the page.
place_looked_at(id, const Float:eye[3])
{
	new Float:way[3], Float:at[3], passed = -1, square = -1
	velocity_by_aim(id, 1000, way)
	for (new Float:far = 4.0; far <= PLACE_REACH; far += 4.0) {
		for (new k = 0; k < 3; k++) at[k] = eye[k] + way[k] * far / 1000.0
		square = square_under(at)
		if (square < 0) return passed
		if (is_floor(square)) {
			if (at[2] <= ground_at(at[0], at[1])) return passed >= 0 ? passed : square
			continue
		}
		new mark = g_Marks[square], place = place_near(square)
		if (mark != '+' && mark != '_') return passed
		if (!is_buildable(place)) continue
		passed = place
		new turret = g_TurretAt[place]
		if (at[2] <= square_z(place) + (turret < 0 ? 0.0 : BASE_TALL[look_of(g_TurretLevel[turret])] + GUN_TALL)) return place
	}
	return passed >= 0 ? passed : square
}

// Beside the way a look needs only to be close to a place: the squares around it are nothing but air.
place_near(at)
{
	if (at < 0 || is_buildable(at)) return at
	for (new i = 0; i < 8; i++) {
		new beside = at + AROUND_X[i] + AROUND_Y[i] * g_Cols
		if (0 <= beside < g_Cols * g_Rows && is_buildable(beside)) return beside
	}
	return at
}

public open_menu(id)
{
	if (!is_user_alive(id)) return PLUGIN_HANDLED
	if (nostalgia_web_hud(id)) {
		if (g_Tool[id]) put_away(id)
		else take_out(id)
		return PLUGIN_HANDLED
	}
	if (g_Phase != PHASE_BUILD) {
		client_print(id, print_center, "Turrets are built between waves.")
		return PLUGIN_HANDLED
	}
	new at = looked_at(id)
	g_MenuSquare[id] = at
	g_MarkUntil[id] = get_gametime() + 15.0
	new text[512], length, keys = MENU_KEY_9 | MENU_KEY_0, money = cs_get_user_money(id), i = at < 0 ? -1 : g_TurretAt[at]
	if (i >= 0) {
		new kind = g_TurretKind[i], level = g_TurretLevel[i]
		length = formatex(text, charsmax(text), "\y%s turret\w, level %d of %d^n^n", TURRET_NAME[kind], level, UPGRADE_LEVELS)
		if (level < UPGRADE_LEVELS) {
			new cost = turret_cost(kind, level + 1)
			if (money >= cost) keys |= MENU_KEY_1
			length += formatex(text[length], charsmax(text) - length, "%s1. Upgrade to level %d%s  $%d^n", money >= cost ? "\w" : "\d", level + 1, level + 1 == UPGRADE_RAMPART ? " (rampart)" : "", cost)
		}
		if (g_TurretOwner[i] == id) {
			keys |= MENU_KEY_2
			length += formatex(text[length], charsmax(text) - length, "\w2. Sell  $%d^n", refund(i))
		}
	}
	else {
		new reason[64]
		why_not(at, reason, charsmax(reason))
		length = formatex(text, charsmax(text), "\yBuild a turret^n\d%s^n", reason)
		for (new kind = 0; kind < RULES_TURRETS[g_Rules]; kind++) {
			if (!has_turret(kind)) continue
			new bool:can = !reason[0] && money >= TURRET_COST[kind]
			if (can) keys |= 1 << kind
			length += formatex(text[length], charsmax(text) - length, "%s%d. %s  $%d^n", can ? "\w" : "\d", kind + 1, TURRET_NAME[kind], TURRET_COST[kind])
		}
	}
	formatex(text[length], charsmax(text) - length, "^n\w9. Ready for the wave^n0. Close")
	show_menu(id, keys, text, 15, "TowerDefence")
	return PLUGIN_HANDLED
}

public menu_chosen(id, key)
{
	new at = g_MenuSquare[id]
	g_MenuSquare[id] = -1
	if (key == 9) return PLUGIN_HANDLED
	if (key == 8) return command_ready(id)
	if (at < 0) return PLUGIN_HANDLED
	if (g_TurretAt[at] < 0) try_build(id, key, at)
	else if (key == 0) try_upgrade(id, at)
	else if (key == 1) try_sell(id, at)
	return PLUGIN_HANDLED
}

// The tablet: in hand from td_tool 1 to td_tool 0, a wave or a death. The gun can't be used meanwhile.

public command_tool(id)
{
	new on[4]
	read_argv(1, on, charsmax(on))
	if (str_to_num(on)) take_out(id)
	else put_away(id)
	return PLUGIN_HANDLED
}

// td_pick <kind>: what the see-through turret is, or nothing for a number that is none.
public command_pick(id)
{
	new kind[8]
	read_argv(1, kind, charsmax(kind))
	g_Picked[id] = is_str_num(kind) ? str_to_num(kind) : -1
	ghost_gone(id)
	return PLUGIN_HANDLED
}

take_out(id)
{
	if (g_Tool[id] || !is_user_alive(id) || !may_build(id)) return
	g_Tool[id] = true
	cs_set_user_zoom(id, CS_RESET_ZOOM, 1)
	hold_tablet(id, TABLET_TAKEN)
}

hold_tablet(id, sequence)
{
	// Without its model there is nothing in hand: everything else works as well.
	entity_set_string(id, EV_SZ_viewmodel, g_HasTablet ? TABLET_MODEL : "")
	entity_set_string(id, EV_SZ_weaponmodel, "")
	entity_set_int(id, EV_INT_weaponanim, sequence)
	message_begin(MSG_ONE, SVC_WEAPONANIM, _, id)
	write_byte(sequence)
	write_byte(0)
	message_end()
}

put_away(id)
{
	if (!g_Tool[id]) return
	g_Tool[id] = false
	ghost_gone(id)
	if (!is_user_alive(id)) return
	set_ent_data_float(id, "CBaseMonster", "m_flNextAttack", 0.0)
	new weapon = get_ent_data_entity(id, "CBasePlayer", "m_pActiveItem")
	if (weapon > 0 && pev_valid(weapon)) ExecuteHamB(Ham_Item_Deploy, weapon)
}

// Ten times a second while the tablet is in hand: the gun stays still, and the see-through turret is where they look.
tool_moves(id)
{
	if (!is_user_alive(id) || g_Phase != PHASE_BUILD) {
		put_away(id)
		return
	}
	set_ent_data_float(id, "CBaseMonster", "m_flNextAttack", 1.0)
	// A gun just bought has come up in the tablet's place.
	new model[48]
	entity_get_string(id, EV_SZ_viewmodel, model, charsmax(model))
	if (!equal(model, g_HasTablet ? TABLET_MODEL : "")) hold_tablet(id, TABLET_HOLDS)
	new at = looked_at(id), reason[64]
	if (!has_turret(g_Picked[id])) at = -1
	if (at >= 0) why_not(at, reason, charsmax(reason))
	if (at < 0 || reason[0]) {
		ghost_gone(id)
		return
	}
	if (at == g_GhostAt[id]) return
	g_GhostAt[id] = at
	if (!g_GhostGun[id]) ghost_comes(id, at)
	if (!g_GhostGun[id]) return
	new Float:origin[3]
	origin[0] = square_x(at)
	origin[1] = square_y(at)
	origin[2] = square_z(at)
	entity_set_origin(g_GhostBase[id], origin)
	origin[2] += BASE_TALL[0]
	entity_set_origin(g_GhostGun[id], origin)
}

ghost_comes(id, at)
{
	new base = brush_entity("func_illusionary", g_BaseModel[0], at), gun = create_entity("info_target")
	if (!base || !gun || base >= sizeof g_GhostOf || gun >= sizeof g_GhostOf) return
	entity_set_string(gun, EV_SZ_classname, "td_ghost")
	entity_set_model(gun, TURRET_MODEL[g_Picked[id]])
	entity_set_int(gun, EV_INT_solid, SOLID_NOT)
	entity_set_int(gun, EV_INT_movetype, MOVETYPE_NONE)
	set_rendering(gun, kRenderFxGlowShell, 70, 255, 180, kRenderTransAlpha, 150)
	entity_set_int(base, EV_INT_rendermode, kRenderTransTexture)
	entity_set_float(base, EV_FL_renderamt, 130.0)
	g_GhostGun[id] = gun
	g_GhostBase[id] = base
	g_GhostOf[gun] = g_GhostOf[base] = id
}

ghost_gone(id)
{
	g_GhostAt[id] = -1
	if (!g_GhostGun[id]) return
	g_GhostOf[g_GhostGun[id]] = g_GhostOf[g_GhostBase[id]] = 0
	remove_entity(g_GhostGun[id])
	remove_entity(g_GhostBase[id])
	g_GhostGun[id] = g_GhostBase[id] = 0
}

// Only its builder sees a see-through turret.
public ghost_seen_by(es, number, entity, host, flags, player, set)
{
	if (player || !(0 < entity < sizeof g_GhostOf) || !g_GhostOf[entity] || g_GhostOf[entity] == host) return FMRES_IGNORED
	forward_return(FMV_CELL, 0)
	return FMRES_SUPERCEDE
}

refund(i) return floatround(float(g_TurretPaid[i]) * UPGRADE_REFUND)

bool:may_build(id)
{
	return is_user_connected(id) && g_Phase == PHASE_BUILD && 1 <= get_user_team(id) <= 2
}

bool:pay(id, cost)
{
	new money = cs_get_user_money(id)
	if (money < cost) {
		client_print(id, print_center, "You need $%d more.", cost - money)
		return false
	}
	cs_set_user_money(id, money - cost)
	return true
}

bool:try_build(id, kind, at)
{
	new reason[64]
	if (!may_build(id) || !has_turret(kind)) return false
	why_not(at, reason, charsmax(reason))
	if (reason[0]) {
		client_print(id, print_center, "%s", reason)
		return false
	}
	new count
	for (new i = 0; i < MATCH_MAX_TURRETS; i++) if (g_TurretUsed[i]) count++
	if (count >= MATCH_MAX_TURRETS) {
		client_print(id, print_center, "There are %d turrets, the most there can be.", MATCH_MAX_TURRETS)
		return false
	}
	if (!pay(id, TURRET_COST[kind])) return false
	new i = build(at, kind, id)
	g_TurretPaid[i] = TURRET_COST[kind]
	emit_sound(g_TurretGun[i], CHAN_BODY, BUILT_SOUND, 0.7, ATTN_NORM, 0, PITCH_NORM)
	return true
}

bool:try_upgrade(id, at)
{
	new i = at < 0 || at >= g_Cols * g_Rows ? -1 : g_TurretAt[at]
	if (!may_build(id) || i < 0 || g_TurretLevel[i] >= UPGRADE_LEVELS) return false
	new cost = turret_cost(g_TurretKind[i], g_TurretLevel[i] + 1)
	if (!pay(id, cost)) return false
	g_TurretPaid[i] += cost
	g_TurretLevel[i]++
	turret_looks(i)
	emit_sound(g_TurretGun[i], CHAN_BODY, BUILT_SOUND, 0.7, ATTN_NORM, 0, PITCH_HIGH)
	return true
}

bool:try_sell(id, at)
{
	new i = at < 0 || at >= g_Cols * g_Rows ? -1 : g_TurretAt[at]
	if (!may_build(id) || i < 0 || g_TurretOwner[i] != id) return false
	give_money(id, refund(i))
	turret_gone(i)
	return true
}

read_square(first)
{
	new col[8], row[8]
	read_argv(first, col, charsmax(col))
	read_argv(first + 1, row, charsmax(row))
	if (!is_str_num(col) || !is_str_num(row)) return -1
	new c = str_to_num(col), r = str_to_num(row)
	return c >= g_Cols || r >= g_Rows ? -1 : r * g_Cols + c
}

// td_build <kind> <column> <row>
public command_build(id)
{
	new kind[8]
	read_argv(1, kind, charsmax(kind))
	try_build(id, str_to_num(kind), read_square(2))
	return PLUGIN_HANDLED
}

public command_upgrade(id)
{
	try_upgrade(id, read_square(1))
	return PLUGIN_HANDLED
}

public command_sell(id)
{
	try_sell(id, read_square(1))
	return PLUGIN_HANDLED
}

public command_ready(id)
{
	if (g_Phase == PHASE_BUILD) g_Ready[id] = !g_Ready[id]
	return PLUGIN_HANDLED
}

// Out of where a player can't move. Turrets may stand where players come back to life, and ramparts can close someone in.

public command_unstuck(id)
{
	new Float:now = get_gametime()
	if (!is_user_alive(id)) return PLUGIN_HANDLED
	if (now < g_FreedAt[id] + UNSTUCK_EVERY && now >= g_HintUntil[id] && !is_stuck(id)) {
		client_print(id, print_center, "Unstuck works again in %d s.", floatround(g_FreedAt[id] + UNSTUCK_EVERY - now, floatround_ceil))
		return PLUGIN_HANDLED
	}
	g_FreedAt[id] = now
	set_free(id)
	return PLUGIN_HANDLED
}

// Whether the player's own room is inside a wall or a turret. Creatures walk through players, so they don't count.
bool:is_stuck(id)
{
	new Float:origin[3]
	entity_get_vector(id, EV_VEC_origin, origin)
	engfunc(EngFunc_TraceHull, origin, origin, IGNORE_MONSTERS, entity_get_int(id, EV_INT_flags) & FL_DUCKING ? HULL_HEAD : HULL_HUMAN, id, 0)
	return bool:(get_tr2(0, TR_StartSolid) || get_tr2(0, TR_AllSolid))
}

// To the nearest square with nothing on it that is open to the rest of the way, but not the one they are on. With none
// left, on top of the nearest turret.
set_free(id)
{
	new Float:origin[3], Float:spot[3], Float:near = 999999.0, Float:roof = 999999.0, best = -1, top = -1, own, walker
	entity_get_vector(id, EV_VEC_origin, origin)
	own = square_under(origin)
	// The first walker is the smallest and leaps nothing: wherever it gets to, a player does.
	walker = 0
	path_ready(walker)
	for (new at = 0; at < g_Cols * g_Rows; at++) {
		// Where turrets have places of their own, those are out of anyone's reach.
		if (at == own || !(g_Places ? g_Marks[at] == '.' : is_buildable(at))) continue
		spot[0] = square_x(at)
		spot[1] = square_y(at)
		new Float:far = get_distance_2d(origin, spot)
		if (g_Standing[at] != STANDS_NOTHING) {
			if (far < roof) {
				roof = far
				top = at
			}
		}
		else if (far < near && g_Field[walker][at] < PATH_BREAK && !someone_on(id, spot)) {
			near = far
			best = at
		}
	}
	if (best < 0) best = top
	if (best < 0) return
	spot[0] = square_x(best)
	spot[1] = square_y(best)
	spot[2] = square_z(best) + 38.0 + (g_TurretAt[best] < 0 ? 0.0 : BASE_TALL[look_of(g_TurretLevel[g_TurretAt[best]])])
	entity_set_origin(id, spot)
	entity_set_vector(id, EV_VEC_velocity, Float:{ 0.0, 0.0, 0.0 })
	g_HeldSince[id] = 0.0
	g_HintUntil[id] = 0.0
	g_StuckFor[id] = 0
}

bool:someone_on(id, const Float:spot[3])
{
	new Float:other[3]
	for (new each = 1; each <= MaxClients; each++) {
		if (each == id || !is_user_alive(each)) continue
		entity_get_vector(each, EV_VEC_origin, other)
		if (floatabs(other[0] - spot[0]) < 34.0 && floatabs(other[1] - spot[1]) < 34.0) return true
	}
	return false
}

// Twice a second: whoever is inside something solid comes out by themselves; whoever pushes and gets nowhere is told how.
watch_stuck(id, Float:now)
{
	g_StuckFor[id] = is_stuck(id) ? g_StuckFor[id] + 1 : 0
	if (g_StuckFor[id] > 1) {
		set_free(id)
		return
	}
	new Float:origin[3]
	entity_get_vector(id, EV_VEC_origin, origin)
	new bool:pushes = bool:(get_user_button(id) & (IN_FORWARD | IN_BACK | IN_MOVELEFT | IN_MOVERIGHT))
	new bool:moved = get_distance_f(origin, g_HeldAt[id]) > 8.0
	if (moved) g_HintUntil[id] = 0.0
	if (!pushes || g_HeldSince[id] <= 0.0 || moved) {
		g_HeldSince[id] = pushes ? now : 0.0
		xs_vec_copy(origin, g_HeldAt[id])
		return
	}
	if (now < g_HeldSince[id] + (entity_get_int(id, EV_INT_flags) & FL_ONGROUND ? HELD_SECONDS : HUNG_SECONDS)) return
	// The page shows it itself, with a key for it (tell_me).
	if (now >= g_HintUntil[id] && !nostalgia_web_hud(id)) client_print(id, print_center, "Stuck? Say /unstuck.")
	g_HintUntil[id] = now + HINT_SECONDS
}

// What Nostalgia's page draws itself, in the game's status text on lines no game uses: numbers as letters, two for a place.
// The other side is apps/web/lib/game/td/feed.ts.
#define LINE_MATCH 20
#define LINE_TURRETS 21
#define LINE_CREATURES 22
#define LINE_ME 23
#define LINE_PLAN 24
#define LINE_PUDDLES 25
#define LINE_LEVELS 26
#define LINE_CRATE 27
// How long a text of runs, or of turrets, gets.
#define RUNS_A_TEXT 150
#define FIRST_LETTER 35
#define LETTERS 90
#define TURRETS_A_TEXT 36

public reset_hud(id) g_Tell[id] = true

tell_turrets() for (new id = 1; id <= MaxClients; id++) g_Tell[id] = true

letter(text[], &length, value) text[length++] = FIRST_LETTER + clamp(value, 0, LETTERS - 1)

// A place along the map from its north-west corner, in units.
letters(text[], &length, Float:place)
{
	new whole = clamp(floatround(place), 0, LETTERS * LETTERS - 1)
	letter(text, length, whole / LETTERS)
	letter(text, length, whole % LETTERS)
}

tell(id, line, const text[], bool:sure)
{
	message_begin(sure ? MSG_ONE : MSG_ONE_UNRELIABLE, g_TextMessage, _, id)
	write_byte(line)
	write_string(text)
	message_end()
}

// The middle of the squares with a mark: the portal's S, the crystal's E.
mark_middle(mark, text[], &length)
{
	new count, Float:x, Float:y
	for (new at = 0; at < g_Cols * g_Rows; at++) if (g_Marks[at] == mark) {
		x += square_x(at)
		y += square_y(at)
		count++
	}
	letters(text, length, x / float(count) - g_CornerX)
	letters(text, length, g_CornerY - y / float(count))
}

tell_pages()
{
	static creatures[MAX_CREATURES * 7 + 1], bool:had
	new length, match[32], bool:news
	if (g_LastTick % 2) return
	letter(match, length, g_Phase)
	letter(match, length, g_Wave / 10)
	letter(match, length, g_Wave % 10)
	letter(match, length, max(0, g_Lives))
	mark_middle('S', match, length)
	mark_middle('E', match, length)
	letters(match, length, g_CornerX + 4000.0)
	letters(match, length, g_CornerY + 4000.0)
	match[length] = 0
	news = !equal(match, g_Told)
	copy(g_Told, charsmax(g_Told), match)
	length = 0
	for (new i = 0, Float:origin[3]; i < MAX_CREATURES; i++) {
		if (!g_Creature[i]) continue
		entity_get_vector(g_Creature[i], EV_VEC_origin, origin)
		letter(creatures, length, i)
		letter(creatures, length, g_CreatureKind[i])
		letter(creatures, length, g_CreaturePowers[i] * 10 + clamp(floatround(g_CreatureHealth[i] * 9.0 / g_CreatureFull[i], floatround_ceil), 0, 9))
		letters(creatures, length, origin[0] - g_CornerX)
		letters(creatures, length, g_CornerY - origin[1])
	}
	creatures[length] = 0
	// Once more when the last one is gone, for sure this time.
	new bool:empty = !length
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_connected(id) || is_user_bot(id) || !nostalgia_web_hud(id)) continue
		if (g_Tell[id] || news) tell(id, LINE_MATCH, match, true)
		if (g_Tell[id]) {
			send_plan(id)
			send_turrets(id)
			send_crate(id)
			g_ToldMe[id][0] = 0
		}
		tell_me(id)
		if (!empty || had || g_Tell[id]) tell(id, LINE_CREATURES, creatures, empty)
		g_Tell[id] = false
	}
	had = !empty
}

// What is a player's own, when it changes: the seconds left to build, whether they are ready, hold the tablet and are stuck,
// their experience, and how many are ready and of how many. Which turrets are theirs is in the turrets' own text.
tell_me(id)
{
	new text[16], length, ready, count, experience = floatround(g_Experience[id], floatround_floor)
	for (new each = 1; each <= MaxClients; each++) {
		if (!is_user_connected(each) || is_user_bot(each) || !(1 <= get_user_team(each) <= 2)) continue
		count++
		if (g_Ready[each]) ready++
	}
	letter(text, length, g_Phase == PHASE_BUILD ? floatround(g_PhaseEnds - get_gametime(), floatround_ceil) : 0)
	letter(text, length, (g_Ready[id] ? 1 : 0) | (g_Tool[id] ? 2 : 0) | (is_user_alive(id) && get_gametime() < g_HintUntil[id] ? 4 : 0))
	letter(text, length, experience / (LETTERS * LETTERS))
	letter(text, length, experience / LETTERS % LETTERS)
	letter(text, length, experience % LETTERS)
	letter(text, length, ready)
	letter(text, length, count)
	text[length] = 0
	if (equal(text, g_ToldMe[id])) return
	copy(g_ToldMe[id], charsmax(g_ToldMe[]), text)
	tell(id, LINE_ME, text, true)
}

// The map's plan, in runs along it: how many squares, and what they are (plan_here). The first text begins with the plan's
// width and the map's rules. Then the puddles: each one's kind and square.
send_plan(id)
{
	new text[PUDDLE_MOST * 3 + 1], length
	send_runs(id, LINE_PLAN)
	if (g_Hilly) send_runs(id, LINE_LEVELS)
	for (new i = 0; i < PUDDLE_MOST; i++) {
		if (!g_Puddle[i]) continue
		letter(text, length, g_PuddleShape[i])
		letter(text, length, g_PuddleSquare[i] % g_Cols)
		letter(text, length, g_PuddleSquare[i] / g_Cols)
	}
	text[length] = 0
	tell(id, LINE_PUDDLES, text, true)
}

// What a square is to the page: a wall, floor that stays clear, floor for turrets, a place beside the way, and open air.
plan_here(at)
{
	if (is_floor(at)) return is_buildable(at) ? 2 : 1
	if (is_buildable(at)) return 3
	return g_Marks[at] == '_' ? 4 : 0
}

// The plan, or the squares' levels with RAMP_LETTER added for a ramp's, in as many texts as it takes: the first letter is the
// text's number, and 0 starts afresh.
#define RAMP_LETTER 36
send_runs(id, line)
{
	static text[RUNS_A_TEXT + 1]
	new length, part, squares = g_Cols * g_Rows
	letter(text, length, part++)
	if (line == LINE_PLAN) {
		letter(text, length, g_Cols)
		letter(text, length, g_Rules)
	}
	for (new at = 0, run; at < squares; at += run) {
		new what = line == LINE_PLAN ? plan_here(at) : level_here(at)
		for (run = 1; run < LETTERS - 1 && at + run < squares && (line == LINE_PLAN ? plan_here(at + run) : level_here(at + run)) == what; run++) {}
		if (length + 2 > RUNS_A_TEXT) {
			text[length] = 0
			tell(id, line, text, true)
			length = 0
			letter(text, length, part++)
		}
		letter(text, length, run)
		letter(text, length, what)
	}
	text[length] = 0
	tell(id, line, text, true)
}

level_here(at) return level_at(at) + (g_Marks[at] == '/' ? RAMP_LETTER : 0)

// Every turret, in as many texts as it takes: the first letter says which text it is, and 0 starts afresh.
send_turrets(id)
{
	static text[TURRETS_A_TEXT * 4 + 2]
	new length, count, part
	letter(text, length, part)
	for (new i = 0; i < MATCH_MAX_TURRETS; i++) {
		if (!g_TurretUsed[i]) continue
		if (count == TURRETS_A_TEXT) {
			text[length] = 0
			tell(id, LINE_TURRETS, text, true)
			length = count = 0
			letter(text, length, ++part)
		}
		letter(text, length, g_TurretSquare[i] % g_Cols)
		letter(text, length, g_TurretSquare[i] / g_Cols)
		letter(text, length, g_TurretKind[i] * 2 + (g_TurretOwner[i] == id ? 1 : 0))
		letter(text, length, g_TurretLevel[i])
		count++
	}
	text[length] = 0
	tell(id, LINE_TURRETS, text, true)
}

// Supply crates.

// Where one can come down: a square that is still on the creatures' way, so players get there too, with nothing standing on
// it, and nothing but sky over it. A map with a roof has none.
bool:crate_fits(at, &Float:room)
{
	if (!is_floor(at) || g_Marks[at] == 'S' || g_Marks[at] == 'E' || g_Marks[at] == '/' || g_Standing[at] != STANDS_NOTHING) return false
	path_ready(WALKER_SMALL)
	if (g_Field[WALKER_SMALL][at] >= PATH_BREAK) return false
	// Straight up from its middle and its corners: nothing may hang over any of them.
	new const X[] = { 0, -1, 1, 1, -1 }, Y[] = { 0, -1, -1, 1, 1 }
	new Float:from[3], Float:to[3], Float:end[3]
	room = CRATE_FROM + PARACHUTE_TALL
	for (new i = 0; i < sizeof X; i++) {
		from[0] = to[0] = square_x(at) + CRATE_HALF * float(X[i])
		from[1] = to[1] = square_y(at) + CRATE_HALF * float(Y[i])
		from[2] = square_z(at) + 8.0
		to[2] = from[2] + 4000.0
		trace_line(-1, from, to, end)
		if (point_contents(end) != CONTENTS_SKY) return false
		room = floatmin(room, end[2] - square_z(at))
	}
	return true
}

// A crate over the square, or over one of chance for -1.
bool:crate_comes(at)
{
	crate_gone()
	new Float:room, Float:origin[3]
	if (at < 0) for (new square = 0, places; square < g_Cols * g_Rows; square++)
		if (crate_fits(square, room) && !random(++places)) at = square
	if (at < 0 || !crate_fits(at, room)) return false
	new entity = create_entity("info_target")
	if (!entity) return false
	g_Crate = entity
	g_CrateSquare = at
	g_CrateState = CRATE_FALLS
	g_CrateUntil = g_Wave + CRATE_LASTS
	entity_set_string(entity, EV_SZ_classname, "td_crate")
	entity_set_model(entity, CRATE_MODEL)
	entity_set_size(entity, Float:{ -40.0, -40.0, 0.0 }, Float:{ 40.0, 40.0, PARACHUTE_TALL })
	entity_set_int(entity, EV_INT_solid, SOLID_NOT)
	entity_set_int(entity, EV_INT_movetype, MOVETYPE_NOCLIP)
	entity_set_int(entity, EV_INT_body, CRATE_IN_AIR)
	origin[0] = square_x(at)
	origin[1] = square_y(at)
	origin[2] = square_z(at) + floatclamp(room - PARACHUTE_TALL, 0.0, CRATE_FROM)
	entity_set_origin(entity, origin)
	new Float:falls[3], Float:turns[3]
	falls[2] = -CRATE_SINKS
	turns[1] = 25.0
	entity_set_vector(entity, EV_VEC_velocity, falls)
	entity_set_vector(entity, EV_VEC_avelocity, turns)
	emit_sound(entity, CHAN_STATIC, CRATE_COMES, CRATE_LOUD, ATTN_NONE, 0, PITCH_NORM)
	client_print(0, print_chat, "[TD] A supply crate is coming down. Whoever gets to it first keeps what is in it.")
	tell_crate()
	return true
}

crate_gone()
{
	if (!g_Crate) return
	crate_quiet()
	remove_entity(g_Crate)
	g_Crate = 0
	g_CrateState = CRATE_NONE
	tell_crate()
}

crate_quiet() if (g_CrateState == CRATE_FALLS) emit_sound(g_Crate, CHAN_STATIC, CRATE_COMES, 0.0, ATTN_NONE, SND_STOP, PITCH_NORM)

// Ten times a second: whether it is down, and who is near enough to open it.
crate_moves()
{
	new Float:origin[3], Float:ground = square_z(g_CrateSquare), Float:player[3]
	entity_get_vector(g_Crate, EV_VEC_origin, origin)
	if (g_CrateState == CRATE_FALLS) {
		if (origin[2] > ground + CRATE_SINKS * TICK / 2.0) return
		crate_quiet()
		origin[2] = ground
		entity_set_vector(g_Crate, EV_VEC_velocity, Float:{ 0.0, 0.0, 0.0 })
		entity_set_vector(g_Crate, EV_VEC_avelocity, Float:{ 0.0, 0.0, 0.0 })
		entity_set_origin(g_Crate, origin)
		entity_set_int(g_Crate, EV_INT_body, CRATE_ON_GROUND)
		emit_sound(g_Crate, CHAN_BODY, CRATE_LANDS, 1.0, ATTN_NORM, 0, PITCH_LOW)
		g_CrateState = CRATE_STANDS
		tell_crate()
	}
	new Float:near = CRATE_NEAR, opener
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_alive(id) || is_user_bot(id)) continue
		entity_get_vector(id, EV_VEC_origin, player)
		new Float:far = get_distance_2d(player, origin)
		if (far > near || floatabs(player[2] - 36.0 - ground) > 64.0) continue
		near = far
		opener = id
	}
	if (opener) crate_opens(opener)
}

crate_opens(id)
{
	new name[32], prize, chance = random(100), what[64]
	while (prize < sizeof PRIZE_SHARE - 1 && chance >= PRIZE_SHARE[prize]) chance -= PRIZE_SHARE[prize++]
	emit_sound(g_Crate, CHAN_BODY, CRATE_OPENS, 1.0, ATTN_NORM, 0, PITCH_NORM)
	sparks(g_CrateSquare)
	switch (prize) {
		case PRIZE_GRENADES: {
			for (new i = 0; i < sizeof CRATE_GRENADE; i++) {
				if (!user_has_weapon(id, CRATE_GRENADE_ID[i])) give_item(id, CRATE_GRENADE[i])
				cs_set_user_bpammo(id, CRATE_GRENADE_ID[i], CRATE_GRENADES)
			}
			copy(what, charsmax(what), "two grenades of each kind")
		}
		case PRIZE_MACHINE_GUN: {
			give_gun(id, "weapon_m249")
			cs_set_user_armor(id, 100, CS_ARMOR_VESTHELM)
			copy(what, charsmax(what), "an M249 and armour")
		}
		default: {
			// One they don't hold, so that it is always something new.
			new gun, count
			for (new i = 0; i < sizeof CRATE_RIFLE; i++)
				if (!user_has_weapon(id, get_weaponid(CRATE_RIFLE[i])) && !random(++count)) gun = i
			give_gun(id, CRATE_RIFLE[gun])
			copy(what, charsmax(what), CRATE_RIFLE_NAME[gun])
		}
	}
	// And all the rounds they can carry, for every gun they have.
	for (new weapon = 1; weapon < sizeof MOST_ROUNDS; weapon++)
		if (MOST_ROUNDS[weapon] && user_has_weapon(id, weapon)) cs_set_user_bpammo(id, weapon, max(cs_get_user_bpammo(id, weapon), MOST_ROUNDS[weapon]))
	get_user_name(id, name, charsmax(name))
	client_print(0, print_chat, "[TD] %s opened the crate: %s.", name, what)
	client_print(id, print_center, "You got %s", what)
	crate_gone()
}

// A gun in the place of the one they carry, which they drop, and it is in their hands at once.
give_gun(id, const gun[])
{
	new guns[32], count, name[24]
	get_user_weapons(id, guns, count)
	for (new i = 0; i < count; i++) {
		if (!(CSW_ALL_GUNS & ~CSW_ALL_PISTOLS & (1 << guns[i]))) continue
		get_weaponname(guns[i], name, charsmax(name))
		engclient_cmd(id, "drop", name)
	}
	give_item(id, gun)
	if (!g_Tool[id]) engclient_cmd(id, gun)
}

// To the page: whether there is one, and where.
tell_crate() for (new id = 1; id <= MaxClients; id++) if (is_user_connected(id) && !is_user_bot(id) && nostalgia_web_hud(id)) send_crate(id)

send_crate(id)
{
	new text[6], length
	letter(text, length, g_CrateState)
	if (g_Crate) {
		letter(text, length, g_CrateSquare % g_Cols)
		letter(text, length, g_CrateSquare / g_Cols)
	}
	text[length] = 0
	tell(id, LINE_CRATE, text, true)
}

// td_crate [column row]: one comes down at once, for tests.
public server_crate()
{
	if (crate_comes(read_argc() == 3 ? read_square(1) : -1)) server_print("[TD] a crate comes down on %d %d", g_CrateSquare % g_Cols, g_CrateSquare / g_Cols)
	else server_print("[TD] no crate can come down there")
}

// Players.

public client_putinserver(id) forget(id)
public client_disconnected(id) forget(id)

forget(id)
{
	g_Experience[id] = 0.0
	g_Level[id] = 1
	g_Ready[id] = false
	g_MenuSquare[id] = -1
	g_Tool[id] = false
	g_Picked[id] = 0
	ghost_gone(id)
	for (new i = 0; i < MATCH_MAX_TURRETS; i++) if (g_TurretUsed[i] && g_TurretOwner[i] == id) g_TurretOwner[i] = 0
	for (new i = 0; i < MAX_CREATURES; i++) g_Share[i][id] = 0.0
}

// Nobody has a team to choose. The game's own check of humans_join_team is off while it joins players by itself.
public command_team(id)
{
	client_print(id, print_center, "In Tower Defence everyone is on the same team.")
	return PLUGIN_HANDLED
}

// Players can't hurt each other, whatever the server's friendly fire says. Their own grenades still hurt themselves.
public player_hurt(id, inflictor, attacker)
	return attacker != id && 1 <= attacker <= MaxClients ? HAM_SUPERCEDE : HAM_IGNORED

public player_spawned(id)
{
	if (!is_user_alive(id)) return
	set_user_health(id, 100 + LEVEL_HEALTH * (g_Level[id] - 1))
	if (is_stuck(id)) set_free(id)
}

public player_speed(id)
{
	if (!is_user_alive(id)) return
	new Float:speed = get_user_maxspeed(id)
	if (speed > 1.0) set_user_maxspeed(id, speed * (1.0 + LEVEL_SPEED * float(g_Level[id] - 1)))
}

give_money(id, amount) cs_set_user_money(id, min(16000, cs_get_user_money(id) + amount))

gain(id, Float:experience)
{
	g_Experience[id] += experience
	new before = g_Level[id]
	while (g_Level[id] < LEVEL_MOST && g_Experience[id] >= float(LEVEL_NEED * (g_Level[id] + 1) * g_Level[id] / 2)) g_Level[id]++
	if (g_Level[id] == before) return
	if (!nostalgia_web_hud(id)) client_print(id, print_center, "Level %d: more damage, speed and health", g_Level[id])
	if (is_user_alive(id)) set_user_health(id, 100 + LEVEL_HEALTH * (g_Level[id] - 1))
}

// The wave's creatures in words: each kind once, and what makes the super ones special.
wave_words(words[], size)
{
	new turn = wave_turn(), length, bool:told[CREATURES], powers = powers_of(g_Wave)
	words[0] = 0
	for (new i = 0; i < WAVE_COUNT[turn]; i++) {
		new kind = WAVE_KIND[turn][i]
		if (told[kind]) continue
		told[kind] = true
		length += formatex(words[length], size - length, "%s", length ? ", " : " ")
		if (WAVE_SUPER[turn][i]) length += formatex(words[length], size - length, "%s%s%s", powers & POWER_FAINT ? "faint " : "", powers & POWER_SHINE ? "armoured " : "", powers & POWER_LEAP ? "leaping " : "")
		length += formatex(words[length], size - length, "%s", CREATURE_NAME[kind])
	}
}

show_state(Float:now)
{
	new line[192], words[128]
	wave_words(words, charsmax(words))
	for (new id = 1; id <= MaxClients; id++) {
		// Nostalgia's page shows all of this itself.
		if (!is_user_connected(id) || is_user_bot(id) || nostalgia_web_hud(id)) continue
		switch (g_Phase) {
			case PHASE_BUILD: formatex(line, charsmax(line), "Wave %d of %d in %d s:%s^nN builds turrets%s", g_Wave, MATCH_WAVES, floatround(g_PhaseEnds - now), words, g_Ready[id] ? "  -  Ready" : "")
			case PHASE_FIGHT: formatex(line, charsmax(line), "Wave %d of %d:%s", g_Wave, MATCH_WAVES, words)
			case PHASE_WON: formatex(line, charsmax(line), "VICTORY!^nAll %d waves held", MATCH_WAVES)
			case PHASE_LOST: formatex(line, charsmax(line), "The creatures got through^nWave %d of %d", g_Wave, MATCH_WAVES)
			default: continue
		}
		if (g_Phase == PHASE_WON) set_hudmessage(255, 210, 60, -1.0, 0.28, 0, 0.0, 2.0, 0.0, 0.0, -1)
		else set_hudmessage(230, 235, 240, -1.0, 0.08, 0, 0.0, 2.0, 0.0, 0.0, -1)
		ShowSyncHudMsg(id, g_Sync, "%s^nLives %d   Level %d", line, max(0, g_Lives), g_Level[id])
	}
}

// Effects.

explosion(const Float:at[3], scale)
{
	message_begin_f(MSG_PVS, SVC_TEMPENTITY, at)
	write_byte(TE_EXPLOSION)
	for (new k = 0; k < 3; k++) write_coord_f(at[k])
	write_short(g_BoomSprite)
	write_byte(scale)
	write_byte(20)
	write_byte(TE_EXPLFLAG_NOSOUND | TE_EXPLFLAG_NODLIGHTS)
	message_end()
}

// One flame that burns out where it is, and a jet of them from a turret to its target.
flame(const Float:at[3], scale)
{
	message_begin_f(MSG_PVS, SVC_TEMPENTITY, at)
	write_byte(TE_SPRITE)
	for (new k = 0; k < 3; k++) write_coord_f(at[k])
	write_short(g_FlameSprite)
	write_byte(scale)
	write_byte(170)
	message_end()
}

flames(const Float:from[3], const Float:to[3])
{
	// A new one each time it fires, further along, so that the jet moves and stays cheap.
	new Float:at[3], Float:part = 0.25 + 0.25 * float(g_LastTick / 2 % 4)
	for (new k = 0; k < 3; k++) at[k] = from[k] + (to[k] - from[k]) * part
	flame(at, floatround(2.0 + part * 5.0))
}

tracer(const Float:from[3], const Float:to[3])
{
	message_begin_f(MSG_PVS, SVC_TEMPENTITY, from)
	write_byte(TE_TRACER)
	for (new k = 0; k < 3; k++) write_coord_f(from[k])
	for (new k = 0; k < 3; k++) write_coord_f(to[k])
	message_end()
}

beam(const Float:from[3], const Float:to[3], life, width, red, green, blue, id = 0)
{
	if (id) message_begin(MSG_ONE_UNRELIABLE, SVC_TEMPENTITY, _, id)
	else message_begin_f(MSG_PVS, SVC_TEMPENTITY, from)
	write_byte(TE_BEAMPOINTS)
	for (new k = 0; k < 3; k++) write_coord_f(from[k])
	for (new k = 0; k < 3; k++) write_coord_f(to[k])
	write_short(id ? g_SmokeSprite : g_BeamSprite)
	write_byte(0)
	write_byte(0)
	write_byte(life)
	write_byte(width)
	write_byte(0)
	write_byte(red)
	write_byte(green)
	write_byte(blue)
	write_byte(200)
	write_byte(0)
	message_end()
}

sparks(at)
{
	message_begin(MSG_BROADCAST, SVC_TEMPENTITY)
	write_byte(TE_SPARKS)
	write_coord_f(square_x(at))
	write_coord_f(square_y(at))
	write_coord_f(40.0)
	message_end()
}

// The square a player's menu is about, drawn on the floor for them: green where a turret can stand, else red.
mark_square(id, at)
{
	new reason[64], Float:half = g_Square / 2.0 - 2.0, Float:a[3], Float:b[3]
	new const X[] = { -1, 1, 1, -1, -1 }, Y[] = { -1, -1, 1, 1, -1 }
	if (g_TurretAt[at] < 0) why_not(at, reason, charsmax(reason))
	a[2] = b[2] = square_z(at) + (g_TurretAt[at] < 0 ? 3.0 : BASE_TALL[look_of(g_TurretLevel[g_TurretAt[at]])] + 2.0)
	for (new i = 0; i < 4; i++) {
		a[0] = square_x(at) + half * float(X[i])
		a[1] = square_y(at) + half * float(Y[i])
		b[0] = square_x(at) + half * float(X[i + 1])
		b[1] = square_y(at) + half * float(Y[i + 1])
		beam(a, b, 6, 8, reason[0] ? 255 : 60, reason[0] ? 60 : 255, 80, id)
	}
}

// Winning: bursts of colour over the floor, all along the tunnel.
firework()
{
	new at
	for (new tries = 0; tries < 50; tries++) {
		at = random(g_Cols * g_Rows)
		if (is_buildable(at)) break
	}
	new Float:origin[3]
	origin[0] = square_x(at)
	origin[1] = square_y(at)
	origin[2] = square_z(at) + random_float(90.0, 200.0)
	message_begin_f(MSG_BROADCAST, SVC_TEMPENTITY, origin)
	write_byte(TE_SPRITETRAIL)
	for (new k = 0; k < 3; k++) write_coord_f(origin[k])
	for (new k = 0; k < 3; k++) write_coord_f(origin[k] + (k == 2 ? 30.0 : 0.0))
	write_short(g_FireworkSprite)
	write_byte(24)
	write_byte(12)
	write_byte(3)
	write_byte(40)
	write_byte(40)
	message_end()
	message_begin_f(MSG_BROADCAST, SVC_TEMPENTITY, origin)
	write_byte(TE_DLIGHT)
	for (new k = 0; k < 3; k++) write_coord_f(origin[k])
	write_byte(40)
	write_byte(random_num(80, 255))
	write_byte(random_num(80, 255))
	write_byte(random_num(80, 255))
	write_byte(8)
	write_byte(20)
	message_end()
}

// For tests and admins at the server's own console.

public server_wave()
{
	new number[8]
	read_argv(1, number, charsmax(number))
	for (new i = 0; i < MAX_CREATURES; i++) if (g_Creature[i]) creature_gone(i)
	g_Wave = clamp(str_to_num(number), 1, MATCH_WAVES)
	start_fight()
}

// Ends the wave as if every creature had been killed.
public server_clear()
{
	g_Coming = 0
	for (new i = 0; i < MAX_CREATURES; i++) if (g_Creature[i]) creature_gone(i)
}

public server_lives()
{
	new number[8]
	read_argv(1, number, charsmax(number))
	g_Lives = clamp(str_to_num(number), 1, MATCH_LIVES)
	crystal_shows()
}

// td_go <column> <row> <yaw> [pitch] [height]: puts the first living player there, to look at a place or measure it. With a
// height they hang there in the air.
public server_go()
{
	new at = read_square(1), turn[8], tilt[8], height[8], Float:origin[3], Float:angles[3], players[32], count
	get_players(players, count, "a")
	if (at < 0 || !count) return
	read_argv(3, turn, charsmax(turn))
	read_argv(4, tilt, charsmax(tilt))
	read_argv(5, height, charsmax(height))
	origin[0] = square_x(at)
	origin[1] = square_y(at)
	origin[2] = square_z(at) + (height[0] ? str_to_float(height) : 40.0)
	angles[0] = str_to_float(tilt)
	angles[1] = str_to_float(turn)
	entity_set_origin(players[0], origin)
	entity_set_vector(players[0], EV_VEC_angles, angles)
	entity_set_vector(players[0], EV_VEC_v_angle, angles)
	entity_set_int(players[0], EV_INT_fixangle, 1)
	entity_set_int(players[0], EV_INT_movetype, height[0] ? MOVETYPE_NOCLIP : MOVETYPE_WALK)
	entity_set_vector(players[0], EV_VEC_velocity, Float:{0.0, 0.0, 0.0})
}

// td_respawn: brings the first living player back to life where players start, as after dying.
public server_respawn()
{
	new players[32], count
	get_players(players, count, "a")
	if (count) ExecuteHamB(Ham_CS_RoundRespawn, players[0])
}

// td_place <kind> <column> <row> <level>
public server_place()
{
	new kind[8], level[8]
	read_argv(1, kind, charsmax(kind))
	read_argv(4, level, charsmax(level))
	new at = read_square(2), reason[64]
	why_not(at, reason, charsmax(reason))
	if (reason[0]) {
		server_print("[TD] %s", reason)
		return
	}
	if (!has_turret(str_to_num(kind))) {
		server_print("[TD] This map has no turret %s", kind)
		return
	}
	new i = build(at, str_to_num(kind), 0)
	if (i < 0) return
	g_TurretLevel[i] = clamp(str_to_num(level), 1, UPGRADE_LEVELS)
	turret_looks(i)
}

public server_status()
{
	new creatures, turrets, nearest = NO_WAY
	for (new i = 0; i < MAX_CREATURES; i++) if (g_Creature[i]) {
		creatures++
		nearest = min(nearest, way_left(i))
	}
	for (new i = 0; i < MATCH_MAX_TURRETS; i++) if (g_TurretUsed[i]) turrets++
	for (new at = 0; at < g_Cols * g_Rows; at++) if (g_Wet[at]) server_print("[TD] puddle at %d,%d", at % g_Cols, at / g_Cols)
	server_print("[TD] phase %d wave %d lives %d creatures %d coming %d turrets %d nearest %d", g_Phase, g_Wave, g_Lives, creatures, g_Coming, turrets, nearest)
	new Float:origin[3]
	// Where each creature and turret is, and how far its feet are over the ground there.
	for (new i = 0; i < MAX_CREATURES; i++) if (g_Creature[i]) {
		entity_get_vector(g_Creature[i], EV_VEC_origin, origin)
		new at = square_under(origin), Float:ground = ground_at(origin[0], origin[1])
		server_print("[TD] creature %d of kind %d at %d,%d ground %d over it %d", i, g_CreatureKind[i], at % g_Cols, at / g_Cols, floatround(ground), floatround(origin[2] - LOOK_RAISED[g_CreatureKind[i]] - ground))
	}
	for (new i = 0; i < MATCH_MAX_TURRETS; i++) if (g_TurretUsed[i]) {
		entity_get_vector(g_TurretGun[i], EV_VEC_origin, origin)
		new at = g_TurretSquare[i]
		server_print("[TD] turret %d at %d,%d ground %d gun over it %d", i, at % g_Cols, at / g_Cols, floatround(square_z(at)), floatround(origin[2] - square_z(at)))
	}
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_alive(id)) continue
		entity_get_vector(id, EV_VEC_origin, origin)
		new at = square_under(origin)
		server_print("[TD] player %d at %d,%d (%d %d) move %d ground %d height %d health %d money %d level %d experience %d", id, at % g_Cols, at / g_Cols, floatround(origin[0]), floatround(origin[1]), entity_get_int(id, EV_INT_movetype), entity_get_int(id, EV_INT_flags) & FL_ONGROUND ? 1 : 0, floatround(origin[2]), get_user_health(id), cs_get_user_money(id), g_Level[id], floatround(g_Experience[id]))
	}
}
