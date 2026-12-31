// The player's setup as the game takes it: the program's arguments, and console commands for what may change during a
// match. The game keeps nothing between two visits, so all of it goes in at each start. Pure, so it is unit tested.
import { isSayable } from "../game/serverPassword";
import type { Size } from "../shared/pictureSize";
import { bindCommands } from "./keys";
import type { EtSetup } from "./setup";

/** The address the engine sees its server at: the page carries every packet, whatever the address (net_ip.c). */
export const SERVER_ADDRESS = "192.0.2.1:27960";

/** The folder of the game's code, over the game's own files in the packs' base folder. */
export const GAME_CODE = "legacy";
/** Where the engine writes. It is in the page's memory, and gone with it. */
export const HOME = "/home";

/**
 * The size the engine draws at, as it takes it: even, and never below what it starts with. The browser scales the picture
 * to the window.
 */
export const enginePicture = ({ width, height }: Size): Size => ({
  width: Math.max(320, width & ~1),
  height: Math.max(200, height & ~1),
});

/** What shows and turns the view, and how loud it is. */
export const viewCommands = (setup: EtSetup): string[] => [
  `set cg_drawGun ${setup.weapon ? 1 : 0}`,
  `set cg_fov ${setup.fieldOfView}`,
  // As it is: the page tells the game how far the mouse went, whatever the picture's size.
  `set sensitivity ${setup.sensitivity}`,
  `set m_pitch ${setup.inverted ? -0.022 : 0.022}`,
  `set s_volume ${setup.volume / 100}`,
];

export const nameCommand = ({ name }: Pick<EtSetup, "name">): string => `set name "${name}"`;

/**
 * What the engine is told once it runs: who plays, how it looks and what the keys do, and where to join. `adminKey` is
 * how the server knows this browser again (lib/game/adminKey.ts): only the server gets it, not its players.
 * `serverPassword` is what a server with a password asks for, again on each new map. None of this may go in with the
 * arguments, which end at a plus sign and are cut off when they get long.
 */
export const joinCommands = (setup: EtSetup, adminKey?: string, serverPassword?: string): string[] => [
  nameCommand(setup),
  ...(adminKey ? [`setu _oa "${adminKey}"`] : []),
  ...(serverPassword !== undefined && isSayable(serverPassword) ? [`setu password "${serverPassword}"`] : []),
  ...viewCommands(setup),
  ...bindCommands(),
  `connect ${SERVER_ADDRESS}`,
];

/** The player's own wish to leave. The game goes on with its menu, unseen: silence it. */
export const LEAVE = ["set s_volume 0", "set s_musicvolume 0", "disconnect"] as const;

/** Off the ground and to the reinforcements, for a player who lies wounded. */
export const GIVE_UP = "forcetapout";

/** The program's arguments: what it reads before its first frame. It takes 96 settings, and 1,023 letters in all. */
export function engineArguments(size: Size): string[] {
  const settings: [string, string][] = [
    ["fs_basepath", "/"],
    ["fs_homepath", HOME],
    ["fs_game", GAME_CODE],
    ["r_mode", "-1"],
    ["r_customwidth", String(size.width)],
    ["r_customheight", String(size.height)],
    ["r_fullscreen", "0"],
    // Textures as they are in the game's files.
    ["r_picmip", "0"],
    // A frame at each refresh of the screen: the browser calls the engine for each one.
    ["com_maxfps", "125"],
    ["com_hunkMegs", "128"],
    ["com_zoneMegs", "16"],
    // What the game asks and shows at a first start: how fast the computer is, the films, the news.
    ["com_recommendedSet", "1"],
    ["com_introPlayed", "1"],
    ["com_motd", "0"],
    ["com_ansiColor", "0"],
    ["con_fontName", "courbd"],
    // The page brings every pack the server runs, so a missing one is an error to show, not a download to wait for.
    ["cl_allowDownload", "0"],
    ["cl_wwwDownload", "0"],
    // The page knows its server, and asks no list of servers.
    ["sv_master1", ""],
    ["cl_maxpackets", "125"],
    ["rate", "90000"],
    ["snaps", "20"],
    // A server that stops ends the connection itself; this is for one that only goes quiet. The engine waits 200 s.
    ["cl_timeout", "60"],
  ];
  // The arguments are joined by spaces, so an empty one is no argument.
  return settings.flatMap(([name, value]) => (value ? ["+set", name, value] : ["+set", name]));
}
