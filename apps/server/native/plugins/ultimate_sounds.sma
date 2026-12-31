/********************************************************************************
*  AMX Mod X script.
*
*   Ultimate Sounds (Ultimate_Sounds.sma)
*   Copyright (C) 2006-2008 Bmann_420 / Dizzy / Hoboman
*
*   This program is free software; you can redistribute it and/or
*   modify it under the terms of the GNU General Public License
*   as published by the Free Software Foundation; either version 2
*   of the License, or (at your option) any later version.
*
*   This program is distributed in the hope that it will be useful,
*   but WITHOUT ANY WARRANTY; without even the implied warranty of
*   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
*   GNU General Public License for more details.
*
*   You should have received a copy of the GNU General Public License
*   along with this program; if not, write to the Free Software
*   Foundation, Inc., 59 Temple Place - Suite 330, Boston, MA  02111-1307, USA.
*
*   In addition, as a special exception, the author gives permission to
*   link the code of this program with the Half-Life Game Engine ("HL
*   Engine") and Modified Game Libraries ("MODs") developed by Valve,
*   L.L.C ("Valve"). You must obey the GNU General Public License in all
*   respects for all of the code used other than the HL Engine and MODs
*   from Valve. If you modify this file, you may extend this exception
*   to your version of the file, but you are not obligated to do so. If
*   you do not wish to do so, delete this exception statement from your
*   version.
*
*********************************************************************************
*
*   AMXX Ultimate Sounds Vers. 1.7
*   Nostalgia Server port, December 2026. Based on the GPL 1.7 source mirrored at
*   https://amxx.pl/topic/80981-ultimate-sounds-b%C5%82%C4%85d/
*   https://forums.alliedmods.net/showthread.php?t=66006
*   Port changes: matching precache names, safe buffer lengths, player checks,
*   user-supplied and mirrored audio and English messages. See licenses/GPLv2.txt.
*   Half-Life Deathmatch gets a build of its own (HALFLIFE, native/build.py): the crowbar
*   for the knife, headshots from where the last bullet hit, and none of the rounds' sounds,
*   as it has no rounds. So does Day of Defeat (DAYOFDEFEAT), whose weapons come as numbers:
*   any blade, spade or rifle butt for the knife. It also tells the web HUD of the killer (nostalgia_killer.inc).
********************************************************************************/
#include <amxmodx>
#include "nostalgia_game.inc"
#if !defined COUNTER_STRIKE
#include <fakemeta>
#endif
#if defined DAYOFDEFEAT
#include "nostalgia_killer.inc"
#endif

// Plugin Info

new const PLUGIN[]  = "Ultimate Sounds"

new const VERSION[] = "1.7"

new const AUTHOR[]  = "Dizzy / Bmann_420"
//Defines
#define KNIFEMESSAGES 5
#define MESSAGESNOHP 5
#define MESSAGESHP 5
#define LEVELS 10
//Pcvars

new streak_mode, knife_mode, hs_mode
#if defined COUNTER_STRIKE
new lastman_mode
#endif

new gmsgHudSync, g_SoundForward

new kills[33] = {0,...};

new deaths[33] = {0,...};

#if defined COUNTER_STRIKE
new alone_ann = 0
#endif

new levels[10] = {2, 3, 4, 5, 6, 7, 8, 9, 10, 11};
//Streak Sounds

new stksounds[10][] =
{
    "nostalgia/multikill9",
    "nostalgia/megakill9",
    "nostalgia/ultrakill9",
    "nostalgia/monsterkill9",
    "nostalgia/killingspree",
    "nostalgia/wickedsick",
    "nostalgia/rampage9",
    "nostalgia/ludacrisskill",
    "nostalgia/godlike9",
    "nostalgia/holyshit"
}

new stkmessages[10][] =
{
    "%s: Multi-Kill!",
    "%s: Mega-Kill!",
    "%s: Ultra-Kill!",
    "%s: Monster-Kill!",
    "%s: Killing Spree!",
    "%s: Wicked Sick!",
    "%s: Rampage!",
    "%s: Ludacriss-Kill",
    "%s: Godlike!",
    "%s: Holy Shit!"
}

new knifemessages[KNIFEMESSAGES][] =
{
    "KNIFE_MSG_1",
    "KNIFE_MSG_2",
    "KNIFE_MSG_3",
    "KNIFE_MSG_4",
    "KNIFE_MSG_5"
}

#if defined COUNTER_STRIKE
new messagesnohp[MESSAGESNOHP][] =
{
    "NOHP_MSG_1",
    "NOHP_MSG_2",
    "NOHP_MSG_3",
    "NOHP_MSG_4",
    "NOHP_MSG_5"
}

new messageshp[MESSAGESHP][] =
{
    "HP_MSG_1",
    "HP_MSG_2",
    "HP_MSG_3",
    "HP_MSG_4",
    "HP_MSG_5"
}
#endif

public plugin_init()
{
    register_plugin(PLUGIN, VERSION, AUTHOR)
    register_cvar("ultimate_sounds",VERSION,FCVAR_SERVER|FCVAR_EXTDLL|FCVAR_UNLOGGED|FCVAR_SPONLY)
    register_dictionary("ultimate_sounds.txt")
    server_print("[Nostalgia] Ultimate Sounds 1.7 ready")
#if defined HALFLIFE
    register_event("DeathMsg","hs","a","1>0")
    register_event("DeathMsg","knife_kill","a","1>0","3=crowbar")
#elseif defined DAYOFDEFEAT
    register_event("DeathMsg","hs","a","1>0")
    register_event("DeathMsg","knife_kill","a","1>0")
    register_event("DeathMsg","tell_killer","a","1>0")
#else
    register_logevent("prepare", 2, "1=Round_Start")
    register_event("DeathMsg","hs","a","3=1")
    register_event("DeathMsg","knife_kill","a","4&kni")
#endif
    register_event("ResetHUD", "reset_hud", "b");
    register_event("DeathMsg", "death_event", "a", "1>0");
#if defined COUNTER_STRIKE
    register_event("DeathMsg","death_msg","a")
    register_event("SendAudio","roundend_msg","a","2=%!MRAD_terwin","2=%!MRAD_ctwin","2=%!MRAD_rounddraw")
    register_event("TextMsg","roundend_msg","a","2&#Game_C","2&#Game_w")
    lastman_mode = register_cvar("lastman_mode","abc")
#endif
    streak_mode = register_cvar("streak_mode","ab")
    knife_mode = register_cvar("knife_mode","ab")
    hs_mode = register_cvar("hs_mode","ab")
    gmsgHudSync = CreateHudSyncObj()
    g_SoundForward = CreateMultiForward("nostalgia_sound", ET_IGNORE, FP_STRING)
    return PLUGIN_CONTINUE
}
// Plays a sound to every player, and tells the plugins that listen (public nostalgia_sound(const sound[])).
play_all(const sound[])
{
    for (new id = 1; id <= get_maxplayers(); id++)
        if (is_user_connected(id) && !is_user_bot(id)) client_cmd(id, "spk %s", sound)
    new ignored
    ExecuteForward(g_SoundForward, ignored, sound)
}

get_streak()
{
    new streak[3]
    get_pcvar_string(streak_mode, streak, charsmax(streak))
    return read_flags(streak)
}

public death_event(id)
{
    new streak = get_streak()
    if ((streak&1) || (streak&2))
    {
        new killer = read_data(1);
        if (!is_user_connected(killer)) return PLUGIN_CONTINUE;
        new victim = read_data(2);
#if defined HALFLIFE
        // The game names a teammate's death so. It is no kill to be proud of.
        new weapon[16];
        read_data(3, weapon, charsmax(weapon));
        if (equal(weapon, "teammate")) {
            kills[victim] = 0;
            return PLUGIN_CONTINUE;
        }
#endif
#if defined DAYOFDEFEAT
        if (teammates(killer, victim)) {
            kills[victim] = 0;
            return PLUGIN_CONTINUE;
        }
#endif
        kills[killer] += 1;
        kills[victim] = 0;
        deaths[killer] = 0;
        deaths[victim] += 1;
        for (new i = 0; i < LEVELS; i++)
        {
            if (kills[killer] == levels[i])
            {
                announce(killer, i);
                return PLUGIN_CONTINUE;
            }
        }
    }
    return PLUGIN_CONTINUE;
}
announce(killer, level)
{
    new streak = get_streak()
    if (streak&1)
    {
        new name[32];
        get_user_name(killer, name, charsmax(name));
        set_hudmessage(0, 100, 200, 0.05, 0.65, 2, 0.02, 6.0, 0.01, 0.1, 2);
        ShowSyncHudMsg(0, gmsgHudSync, stkmessages[level], name);
    }
    if (streak&2)
    {
        play_all(stksounds[level])
    }
}

public reset_hud(id)
{
    new streak = get_streak()
    if (streak&1)
    {
        if (kills[id] > levels[0])
        {
            client_print(id, print_chat,"%L", id, "KILL_STREAK", kills[id]);
        }
        else if (deaths[id] > 1)
        {
            client_print(id, print_chat,"%L", id, "DEATH_STREAK", deaths[id]);
        }
    }
}

public client_connect(id)
{
    new streak = get_streak()
    if ((streak&1) || (streak&2))
    {
        kills[id] = 0;
        deaths[id] = 0;
    }
}

#if defined DAYOFDEFEAT
// The numbers DeathMsg has for blows: the American, German and paratrooper's knives, the spade, the Kar's bayonet, the
// British knife, the Garand's and the K43's butts, and the Enfield's bayonet.
new const BLADES[] = { 1, 2, 35, 19, 37, 40, 42, 43 }
// And for what bursts, whose victim keeps the place an earlier bullet hit: the grenades and the rockets. 0 is the map's.
new const BLASTS[] = { 0, 13, 14, 15, 16, 29, 30, 31, 32, 36 }

bool:among(const numbers[], count, number)
{
    for (new i = 0; i < count; i++)
        if (numbers[i] == number) return true
    return false
}

// A teammate's death is no kill to be proud of, and the message doesn't tell it apart.
bool:teammates(killer, victim)
{
    return killer != victim && pev(killer, pev_team) == pev(victim, pev_team)
}
#endif

#if defined DAYOFDEFEAT
public tell_killer()
{
    nostalgia_tell_killer(read_data(1), read_data(2))
}
#endif

public knife_kill()
{
#if defined DAYOFDEFEAT
    if (!among(BLADES, sizeof(BLADES), read_data(3)) || teammates(read_data(1), read_data(2))) return
#endif
    new knifemode[4]
    get_pcvar_string(knife_mode, knifemode, charsmax(knifemode))
    new knifemode_bit = read_flags(knifemode)
    if (knifemode_bit & 1)
    {
        new killer_id = read_data(1)
        if (!is_user_connected(killer_id)) return
        new victim_id = read_data(2)
        new killer_name[33], victim_name[33]
        get_user_name(killer_id, killer_name, charsmax(killer_name))
        get_user_name(victim_id, victim_name, charsmax(victim_name))
        
        set_hudmessage(200, 100, 0, -1.0, 0.30, 0, 6.0, 6.0, 0.5, 0.15, 1)
        ShowSyncHudMsg(0, gmsgHudSync, "%L", LANG_PLAYER, knifemessages[ random_num(0,KNIFEMESSAGES-1) ],killer_name,victim_name)
    }
    if (knifemode_bit & 2)
    {
        play_all("nostalgia/humiliation")
    }
}


#if defined COUNTER_STRIKE
public roundend_msg(id)
{
    alone_ann = 0
}

public death_msg(id)
{
    new lmmode[8]
    get_pcvar_string(lastman_mode, lmmode, charsmax(lmmode))
    new lmmode_bit = read_flags(lmmode)
    new players_ct[32], players_t[32], ict, ite, last
    get_players(players_ct,ict,"ae","CT")
    get_players(players_t,ite,"ae","TERRORIST")
    if (ict==1&&ite==1)
    {
        new name1[32], name2[32]
        get_user_name(players_ct[0], name1, charsmax(name1))
        get_user_name(players_t[0], name2, charsmax(name2))
        set_hudmessage(200, 100, 0, -1.0, 0.30, 0, 6.0, 6.0, 0.5, 0.15, 1)
        if (lmmode_bit & 1)
        {
            if (lmmode_bit & 2)
            {
                ShowSyncHudMsg(0, gmsgHudSync, "%s (%i hp) vs. %s (%i hp)",name1,get_user_health(players_ct[0]),name2,get_user_health(players_t[0]))
            }
            else
            {
                ShowSyncHudMsg(0, gmsgHudSync, "%s vs. %s",name1,name2)
            }
            if (lmmode_bit & 4)
            {
                play_all("nostalgia/maytheforce9")
            }
        }
    }
    else
    {
        if (ict==1&&ite>1&&alone_ann==0&&(lmmode_bit & 4))
        {
            last=players_ct[0]
            if (!is_user_bot(last)) client_cmd(last,"spk nostalgia/oneandonly9")
        }
        else if (ite==1&&ict>1&&alone_ann==0&&(lmmode_bit & 4))
        {
            last=players_t[0]
            if (!is_user_bot(last)) client_cmd(last,"spk nostalgia/oneandonly9")
        }
        else
        {
            return PLUGIN_CONTINUE
        }
        alone_ann = last
        new name[32]
        get_user_name(last, name, charsmax(name))
        if (lmmode_bit & 1)
        {
            set_hudmessage(200, 100, 0, -1.0, 0.30, 0, 6.0, 6.0, 0.5, 0.15, 1)
            if (lmmode_bit & 2)
            {
                ShowSyncHudMsg(0, gmsgHudSync, "%L", LANG_PLAYER, messageshp[ random_num(0,MESSAGESHP-1) ],ite ,ict ,name,get_user_health(last))
            }
            else
            {
                ShowSyncHudMsg(0, gmsgHudSync, "%L", LANG_PLAYER, messagesnohp[ random_num(0,MESSAGESNOHP-1) ],ite ,ict ,name )
            }
        }
    }
    return PLUGIN_CONTINUE
}
#endif

#if defined HALFLIFE
// The guns whose bullets hit a part of the body, as DeathMsg names them. A blast has no place, so the last bullet's would
// be left from before.
new const BULLETS[][] = { "357", "python", "9mmhandgun", "glock", "9mmAR", "mp5", "shotgun" }

// Whether the kill DeathMsg tells of was a bullet to the head: Half-Life's message doesn't say.
bool:head_shot()
{
    new weapon[16], victim = read_data(2)
    read_data(3, weapon, charsmax(weapon))
    for (new i = 0; i < sizeof(BULLETS); i++)
        if (equal(weapon, BULLETS[i]))
            return read_data(1) != victim && get_ent_data(victim, "CBaseMonster", "m_LastHitGroup") == HIT_HEAD
    return false
}
#endif

#if defined DAYOFDEFEAT
// Whether the kill was a bullet to the head, which the game's message doesn't say either.
bool:head_shot()
{
    new killer = read_data(1), victim = read_data(2), weapon = read_data(3)
    if (killer == victim || teammates(killer, victim)) return false
    if (among(BLADES, sizeof(BLADES), weapon) || among(BLASTS, sizeof(BLASTS), weapon)) return false
    return get_ent_data(victim, "CBaseMonster", "m_LastHitGroup") == HIT_HEAD
}
#endif

public hs()
{
#if !defined COUNTER_STRIKE
    if (!head_shot()) return
#endif
    new hsmode[4]
    get_pcvar_string(hs_mode, hsmode, charsmax(hsmode))
    new hsmode_bit = read_flags(hsmode)
    if (hsmode_bit & 1)
    {
        new killer_id = read_data(1)
        if (!is_user_connected(killer_id)) return
        new victim_id = read_data(2)
        new victim_name[33]
        get_user_name(victim_id, victim_name, charsmax(victim_name))
        set_hudmessage(200, 100, 0, -1.0, 0.30, 0, 3.0, 3.0, 0.15, 0.15, 1)
        ShowSyncHudMsg(killer_id, gmsgHudSync, "::HEADSHOT::^nYou Owned %s !!",victim_name)
    }
    if (hsmode_bit & 2)
    {
        play_all("nostalgia/headshot9")
    }
}

#if defined COUNTER_STRIKE
public prepare()
{
    play_all("nostalgia/prepare")
}
#endif

public plugin_precache()
{
#if defined COUNTER_STRIKE
    precache_sound("nostalgia/prepare.wav")
    precache_sound("nostalgia/maytheforce9.wav")
    precache_sound("nostalgia/oneandonly9.wav")
#endif
    precache_sound("nostalgia/monsterkill9.wav")
    precache_sound("nostalgia/godlike9.wav")
    precache_sound("nostalgia/headshot9.wav")
    precache_sound("nostalgia/humiliation.wav")
    precache_sound("nostalgia/killingspree.wav")
    precache_sound("nostalgia/multikill9.wav")
    precache_sound("nostalgia/ultrakill9.wav")
    precache_sound("nostalgia/rampage9.wav")
    precache_sound("nostalgia/holyshit.wav")
    precache_sound("nostalgia/megakill9.wav")
    precache_sound("nostalgia/wickedsick.wav")
    precache_sound("nostalgia/ludacrisskill.wav")
    
    return PLUGIN_CONTINUE
}
