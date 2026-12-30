// Nostalgia Server's advertisement plugin (plugins/nostalgia_advert.sma): the rules in nostalgia_advert.inc, that the plugin loads,
// and that it hangs one sprite entity at each spot stored for the map. tests/amxx-runtime.ts writes the two spots below
// under [de_dust2], the map the checks run on, into the plugin's file.
#include <amxmodx>
#include <amxmisc>
#include <fakemeta>
#include "check.inc"
#include "nostalgia_advert.inc"

public plugin_init()
{
	register_plugin("Check: advertisement", "1.0", "Nostalgia Server")
	check_expect("advert reads a spot line")
	check_expect("advert reads and writes a spot's light")
	check_expect("advert rejects lines that are not spots")
	check_expect("advert reads sections and the sprite size")
	check_expect("advert fits the picture in its frame")
	check_expect("advert hangs the picture in front of the wall")
	check_expect("advert shows the picture to players in front of it")
	check_expect("advert plugin runs")
	check_expect("advert makes an entity for each spot of the map")
	check_expect("advert entities show the sprite at the spots, to players in front")
	check_expect("advert entities are lit by the engine, or as bright as their spot says")
	check_expect("advert entities fit the sprite in the frame")
}

// The sprite's size in the plugin's file, which the plugin read too.
bool:read_size(&width, &height)
{
	new path[128], line[160]
	get_configsdir(path, charsmax(path))
	format(path, charsmax(path), "%s/nostalgia_advert.ini", path)
	new file = fopen(path, "rt")
	if (!file)
		return false
	new bool:found
	while (!found && fgets(file, line, charsmax(line))) {
		trim(line)
		found = ad_parse_size(line, width, height)
	}
	fclose(file)
	return found
}

// Whether entity angles point straight against the way a spot's picture faces, by the engine's own reading of them.
bool:faces_away(const Float:spot[AD_FIELDS], const Float:angles[3])
{
	new Float:facing[3], Float:forward_[3], Float:along
	ad_facing(spot, facing)
	angle_vector(angles, ANGLEVECTOR_FORWARD, forward_)
	for (new i = 0; i < 3; i++)
		along += facing[i] * forward_[i]
	return along < -0.999
}

public plugin_cfg()
{
	new Float:spot[AD_FIELDS], Float:origin[3], Float:facing[3], name[32]

	new bool:read = ad_parse_spot("-1024 512 128.5  0 90 0  256 128", spot)
	check_int("advert reads a spot line", read && spot[AD_X] == -1024.0 && spot[AD_Y] == 512.0 && spot[AD_Z] == 128.5 && spot[AD_YAW] == 90.0 && spot[AD_WIDTH] == 256.0 && spot[AD_HEIGHT] == 128.0, true)

	// A ninth number is the light, and the editor writes it back.
	new line[128], lit = 0
	if (read && spot[AD_LIGHT] == AD_LIT) lit |= 1
	ad_spot_text(spot, line, charsmax(line))
	if (ad_parse_spot(line, spot) && spot[AD_LIGHT] == AD_LIT) lit |= 2
	if (ad_parse_spot("-1024 512 128.5  0 90 0  256 128  181", spot) && spot[AD_LIGHT] == 181.0) lit |= 4
	ad_spot_text(spot, line, charsmax(line))
	if (ad_parse_spot(line, spot) && spot[AD_LIGHT] == 181.0 && spot[AD_HEIGHT] == 128.0) lit |= 8
	check_int("advert reads and writes a spot's light", lit, 15)

	new bad = 0
	if (ad_parse_spot("1 2 3 0 90 0 256", spot)) bad |= 1
	if (ad_parse_spot("1 2 3 0 90 0 256 128 200 5", spot)) bad |= 2
	if (ad_parse_spot("1 2 3 0 90 0 256 0", spot)) bad |= 4
	if (ad_parse_spot("1 2 3 0 90 0 256 5000", spot)) bad |= 8
	if (ad_parse_spot("a 2 3 0 90 0 256 128", spot)) bad |= 16
	if (ad_parse_spot("[de_dust2]", spot)) bad |= 32
	if (ad_parse_spot("sprite sprites/nostalgia_ad_00000000.spr", spot)) bad |= 64
	if (ad_parse_spot("1 2 3 0 90 0 256 128 0", spot)) bad |= 128
	if (ad_parse_spot("1 2 3 0 90 0 256 128 256", spot)) bad |= 256
	check_int("advert rejects lines that are not spots", bad, 0)

	new width, height, sizes = 0
	if (ad_section("[De_Dust2]", name, charsmax(name)) && equal(name, "de_dust2")) sizes |= 1
	if (!ad_section("de_dust2", name, charsmax(name))) sizes |= 2
	if (ad_parse_size("size 256 128", width, height) && width == 256 && height == 128) sizes |= 4
	if (!ad_parse_size("size 0 128", width, height) && !ad_parse_size("size 256", width, height) && !ad_parse_size("sprite 1 2", width, height)) sizes |= 8
	check_int("advert reads sections and the sprite size", sizes, 15)

	// A 2:1 frame keeps a 2:1 picture whole, and a square one shrinks it to fit across.
	new fits = 0
	if (ad_scale(512.0, 256.0, 256, 128) == 2.0) fits |= 1
	if (ad_scale(128.0, 128.0, 256, 128) == 0.5) fits |= 2
	if (ad_scale(512.0, 64.0, 256, 128) == 0.5) fits |= 4
	if (ad_scale(0.0, 64.0, 256, 128) == 0.0 && ad_scale(64.0, 64.0, 0, 128) == 0.0) fits |= 8
	check_int("advert fits the picture in its frame", fits, 15)

	// Facing east (yaw 0) a picture moves along x, facing north (yaw 90) along y, and facing straight up (pitch -90) up.
	new hung = 0
	ad_parse_spot("100 200 300 0 0 0 256 128", spot)
	ad_origin(spot, origin)
	if (floatabs(origin[0] - 101.0) < 0.001 && floatabs(origin[1] - 200.0) < 0.001) hung |= 1
	ad_parse_spot("100 200 300 0 90 0 256 128", spot)
	ad_origin(spot, origin)
	if (floatabs(origin[0] - 100.0) < 0.001 && floatabs(origin[1] - 201.0) < 0.001) hung |= 2
	ad_parse_spot("100 200 300 -90 0 0 256 128", spot)
	ad_facing(spot, facing)
	ad_origin(spot, origin)
	if (floatabs(facing[2] - 1.0) < 0.001 && floatabs(origin[2] - 301.0) < 0.001) hung |= 4
	check_int("advert hangs the picture in front of the wall", hung, 7)

	// The engine shows a flat sprite only to someone looking the way its angles point, so they point against the way the
	// picture faces.
	new const faces[][] = {"0 0 0 0 0 0 256 128", "0 0 0 0 90 0 256 128", "0 0 0 0 270 0 256 128", "0 0 0 -30 -45 0 256 128"}
	new Float:angles[3], seen = 0
	for (new i = 0; i < sizeof faces; i++) {
		ad_parse_spot(faces[i], spot)
		ad_sprite_angles(spot, angles)
		if (faces_away(spot, angles)) seen |= 1 << i
	}
	check_int("advert shows the picture to players in front of it", seen, 15)

	new plugin = is_plugin_loaded("nostalgia_advert.amxx", true), status[16], unused[2]
	if (plugin < 0) {
		check_fail("advert plugin runs", "nostalgia_advert.amxx isn't loaded")
	} else {
		get_plugin(plugin, unused, 0, unused, 0, unused, 0, unused, 0, status, charsmax(status))
		check_string("advert plugin runs", status, "running")
	}

	// The two spots in tests/amxx-runtime.ts, in the order of the file.
	new ents[4], count
	new ent
	while (count < 4 && (ent = engfunc(EngFunc_FindEntityByString, ent, "classname", "nostalgia_advert")))
		ents[count++] = ent
	check_int("advert makes an entity for each spot of the map", count, 2)
	if (count != 2) {
		check_fail("advert entities show the sprite at the spots, to players in front", "%d entities", count)
		check_fail("advert entities are lit by the engine, or as bright as their spot says", "%d entities", count)
		check_fail("advert entities fit the sprite in the frame", "%d entities", count)
		return
	}

	new model[64], shown = 0
	pev(ents[0], pev_model, model, charsmax(model))
	new bool:sprite = !strncmp(model, "sprites/nostalgia_ad_", 21)
	pev(ents[0], pev_origin, origin)
	pev(ents[0], pev_angles, angles)
	// The first spot has no light, so the engine lights it; the second says 181. Neither is kRenderNormal, in which a
	// picture vanishes while the engine draws players.
	new Float:solid, Float:color[3], bright = 0
	pev(ents[0], pev_renderamt, solid)
	if (solid == 255.0 && pev(ents[0], pev_rendermode) == kRenderTransTexture) bright |= 1
	pev(ents[1], pev_renderamt, solid)
	pev(ents[1], pev_rendercolor, color)
	if (solid == 255.0 && pev(ents[1], pev_rendermode) == kRenderTransColor && color[0] == 181.0 && color[1] == 181.0 && color[2] == 181.0) bright |= 2
	check_int("advert entities are lit by the engine, or as bright as their spot says", bright, 3)
	if (sprite && pev(ents[0], pev_rendermode) == kRenderTransTexture && floatabs(origin[0] - 100.0) < 0.01 && floatabs(origin[1] - 201.0) < 0.01 && floatabs(origin[2] - 300.0) < 0.01 && angles[1] == 270.0) shown |= 1
	pev(ents[1], pev_origin, origin)
	pev(ents[1], pev_angles, angles)
	if (floatabs(origin[0] + 51.0) < 0.01 && floatabs(origin[1] - 20.0) < 0.01 && floatabs(origin[2] - 64.5) < 0.01 && angles[1] == 0.0) shown |= 2
	check_int("advert entities show the sprite at the spots, to players in front", shown, 3)

	new Float:first, Float:second, Float:one, Float:other
	pev(ents[0], pev_scale, first)
	pev(ents[1], pev_scale, second)
	if (read_size(width, height)) {
		one = ad_scale(256.0, 128.0, width, height)
		other = ad_scale(128.0, 128.0, width, height)
		if (floatabs(first - one) < 0.001 && floatabs(second - other) < 0.001) check_pass("advert entities fit the sprite in the frame")
		else check_fail("advert entities fit the sprite in the frame", "scales %f and %f, expected %f and %f", first, second, one, other)
	} else {
		check_fail("advert entities fit the sprite in the frame", "no sprite size in the plugin's file")
	}
}
