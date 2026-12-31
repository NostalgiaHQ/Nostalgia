// Every game's modes, by the ids a server's status reply names them with. Servers since 0.1.0 send these, so an id is never
// renamed or reused; a new mode is added at the end. Plain lists, for those who can't bring a schema along.

/** Counter-Strike's: classic, Zombie Plague, Warcraft 3 Frozen Throne, deathmatch and GunGame. */
export const GAME_MODES = ["classic", "zombie", "war3", "csdm", "gungame"] as const;
/** Quake III Arena's: free for all, team deathmatch, tournament and flags. */
export const QUAKE3_MODES = ["q3ffa", "q3tdm", "q3duel", "q3ctf"] as const;
/** Half-Life's: deathmatch, deathmatch in teams, Instagib, Last Man Standing and Capture the Flag. */
export const HLDM_MODES = ["hlffa", "hltdm", "hlinstagib", "hllms", "hlctf"] as const;
/** Day of Defeat's: its own objectives, deathmatch in teams, snipers only, and Realism. */
export const DOD_MODES = ["dodobj", "dodtdm", "dodsnipers", "dodrealism"] as const;
/** OpenArena's: free for all, tournament, team deathmatch, flags and Elimination. The site doesn't list its servers. */
export const OPENARENA_MODES = ["oaffa", "oaduel", "oatdm", "oactf", "oaelim"] as const;

/** The games on the site's list, by the ids a server registers with. */
export const LISTED_GAMES = ["cs16", "quake3", "hldm", "dod"] as const;
