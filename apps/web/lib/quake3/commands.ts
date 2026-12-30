// The player's setup as ioquake3 takes it: the program's arguments, and console commands for what may change during a
// game. Pure, so it is unit tested.
import { drawSize } from "../game/setup/graphics";
import { isSayable } from "../game/serverPassword";
import type { Quake3Setup } from "./setup";

/** The address the engine sees its server at: the page carries every packet, whatever the address (net_ip.c). */
export const SERVER_ADDRESS = "192.0.2.1:27960";

/** The box the canvas fills, in CSS pixels, and the screen's device pixels per CSS pixel. */
export type Box = { width: number; height: number; ratio: number };
export type Size = { width: number; height: number };

/** The picture the engine draws in `box`, which the browser then scales to it. Never without a pixel. */
export function pictureSize(setup: Pick<Quake3Setup, "size">, box: Box): Size {
  const { width, height } = drawSize(setup.size, box.width, box.height, box.ratio);
  return { width: Math.max(1, width), height: Math.max(1, height) };
}

/**
 * The engine's own `sensitivity` for the player's. SDL gives the engine a mouse move in the picture's pixels, not the
 * page's, so without this a 720p picture in a large window would halve the mouse's speed and a Retina one double it.
 */
export function engineSensitivity(sensitivity: number, box: Box, picture: Size): number {
  if (!(box.width > 0)) return sensitivity;
  return Number(((sensitivity * box.width) / picture.width).toFixed(4));
}

/** What shows and turns the view. `set` works before the game's code has made these settings, too. */
export function viewCommands(setup: Quake3Setup, box: Box): string[] {
  return [
    `set cg_drawGun ${setup.weapon ? 1 : 0}`,
    `set cg_fov ${setup.fieldOfView}`,
    `set sensitivity ${engineSensitivity(setup.sensitivity, box, pictureSize(setup, box))}`,
  ];
}

const pictureSettings = ({ width, height }: Size): [string, string][] => [
  ["r_mode", "-1"],
  ["r_customwidth", String(width)],
  ["r_customheight", String(height)],
];

/** Draws at another size: the renderer starts again on the same canvas, which takes a moment. */
export const resizeCommands = (size: Size): string[] => [
  ...pictureSettings(size).map(([name, value]) => `set ${name} ${value}`),
  "vid_restart",
];

/**
 * What the engine is told once it runs: who plays, how it looks, and where to join. `adminKey` is how the server knows
 * this browser again (lib/game/adminKey.ts): only the server gets it, not its players. `serverPassword` is what a server
 * with a password asks for, again on each new map.
 */
export const joinCommands = (setup: Quake3Setup, box: Box, adminKey?: string, serverPassword?: string): string[] => [
  `set name "${setup.name}"`,
  ...(adminKey ? [`setu _oa "${adminKey}"`] : []),
  ...(serverPassword !== undefined && isSayable(serverPassword) ? [`setu password "${serverPassword}"`] : []),
  ...viewCommands(setup, box),
  `connect ${SERVER_ADDRESS}`,
];

/** The program's arguments: what it reads before its first frame. `base` is the folder its packs are in. */
export function engineArguments(base: string, size: Size): string[] {
  const settings: [string, string][] = [
    ["com_basegame", base],
    ...pictureSettings(size),
    ["r_fullscreen", "0"],
    // A frame at each refresh of the screen: the browser calls the engine for each one.
    ["com_maxfps", "0"],
    // The films before the menu.
    ["com_introplayed", "1"],
    // The page brings every pack the server runs, so a missing one is an error to show, not a download to wait for.
    ["cl_allowDownload", "0"],
    // A packet for each frame up to 125 a second. The bridge takes 250 from a player (main/direct.ts).
    ["cl_maxpackets", "125"],
    ["rate", "25000"],
    ["snaps", "40"],
    // A server that stops ends the connection itself; this is for one that only goes quiet. The engine waits 200 s.
    ["cl_timeout", "60"],
  ];
  return settings.flatMap(([name, value]) => ["+set", name, value]);
}
