// Realism for Day of Defeat, Nostalgia Server's own. Who falls sees nothing until they are back: the game has this for clan
// matches only (mp_fadetoblack), and leaves the view to watch from there. The rest of the mode is the game's own settings
// (src/games/dod/options.ts) and what our web client leaves out of its HUD once it is told of it here
// (apps/web/lib/game/dod/state.ts).
#include <amxmodx>
#include <fakemeta>
#include <hamsandwich>
#include "nostalgia_hud.inc"

#define SPECTATORS 3

#define TASK_TELL 4800
#define TASK_BLACK 4900
#define TELL_SECONDS 1.0
#define SLOT_REALISM 163

// Long enough to see oneself fall.
#define BLACK_AFTER 0.6
// ScreenFade's units, 4096 a second, and its flags.
#define FADE_TIME 2048
#define FADE_OUT 1
#define FADE_STAY 4

new g_ScreenFade
new bool:g_Told[MAX_PLAYERS + 1], bool:g_Black[MAX_PLAYERS + 1]

public plugin_init()
{
	register_plugin("Realism", "1.0", "Nostalgia Server")
	RegisterHam(Ham_Killed, "player", "killed", 1)
	RegisterHam(Ham_Spawn, "player", "spawned", 1)
	register_event("ResetHUD", "reset_hud", "b")
	register_message(SVC_INTERMISSION, "map_over")
	g_ScreenFade = get_user_msgid("ScreenFade")
	set_task(TELL_SECONDS, "tell", TASK_TELL, _, _, "b")
	server_print("[Nostalgia] Realism ready")
}

public client_disconnected(id)
{
	remove_task(TASK_BLACK + id)
	g_Told[id] = g_Black[id] = false
}

public killed(id)
{
	remove_task(TASK_BLACK + id)
	set_task(BLACK_AFTER, "black", TASK_BLACK + id)
}

public black(task)
{
	new id = task - TASK_BLACK
	if (!is_user_connected(id) || is_user_alive(id) || pev(id, pev_team) == SPECTATORS) return
	g_Black[id] = true
	fade(id, FADE_TIME, 255, FADE_OUT | FADE_STAY)
}

// The game clears the view of one who spawns itself.
public spawned(id)
{
	remove_task(TASK_BLACK + id)
	g_Black[id] = false
}

// The map's last look at the scores is for everyone.
public map_over()
{
	for (new id = 1; id <= MaxClients; id++) {
		remove_task(TASK_BLACK + id)
		if (g_Black[id]) see(id)
	}
}

see(id)
{
	g_Black[id] = false
	if (is_user_connected(id)) fade(id, 1, 0, 0)
}

// Sent so that other plugins see it too, as our numbers for the HUD are.
fade(id, time, alpha, flags)
{
	emessage_begin(MSG_ONE, g_ScreenFade, _, id)
	ewrite_short(time)
	ewrite_short(time)
	ewrite_short(flags)
	ewrite_byte(0)
	ewrite_byte(0)
	ewrite_byte(0)
	ewrite_byte(alpha)
	emessage_end()
}

// What a player still loading was sent is lost, so it goes out again once they are in (nostalgia_admin.sma).
public reset_hud(id)
{
	g_Told[id] = false
}

public tell()
{
	new msg = nostalgia_hud_message()
	for (new id = 1; id <= MaxClients; id++) {
		if (!is_user_connected(id) || is_user_bot(id)) continue
		// One who gave up their side only watches from now on.
		if (g_Black[id] && pev(id, pev_team) == SPECTATORS) see(id)
		if (g_Told[id] || !nostalgia_web_hud(id)) continue
		g_Told[id] = true
		nostalgia_send_slot(id, msg, SLOT_REALISM, 1)
	}
}
