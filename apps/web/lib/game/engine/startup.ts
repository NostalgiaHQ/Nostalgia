// The console commands that start a join once the engine is running. Pure, so the order and settings are testable.
import { REPAINT_COMMAND } from "@nostalgia/content";
import { isSayable } from "../serverPassword";
import type { WebMod } from "@nostalgia/protocol";
import { passwordProblem } from "../setup/profiles";

/**
 * The game's HUD scale for a screen of `pixelRatio` device pixels per CSS pixel. The engine renders at the screen's
 * full resolution (vid_highdpi), where its own HUD (ammunition, chat, radio lines, the kill feed) would be drawn pixel
 * for pixel: half the size of ours, which is laid out in CSS pixels, on a Retina screen. Scaled by the pixel ratio,
 * it is drawn on a screen the size of the page, so both HUDs match. Times `size`, the HUD's size for the picture
 * (lib/game/hudSize.ts), it grows with ours on a big screen. Two decimals, as `hud_scale` takes them.
 */
export function hudScale(pixelRatio: number, size = 1): number {
  const ratio = Number.isFinite(pixelRatio) && pixelRatio > 0 ? pixelRatio : 1;
  const grow = Number.isFinite(size) && size > 0 ? size : 1;
  return Math.round(ratio * grow * 100) / 100;
}

type Bind = { key: string; command: string };

/**
 * C crouches, as in most browser games: on the games' own crouch key, Ctrl, crouching forward is Ctrl+W, which closes the
 * browser tab, and a page can't stop it.
 */
const CROUCH: Bind = { key: "c", command: "+duck" };

// Public hosts omit local configuration files. The bare engine has arrow keys but lacks
// the game's letter and slot bindings. Supply those here without downloading executable configs.
const SHARED_CONTROLS = [
  "bind w +forward",
  "bind a +moveleft",
  "bind s +back",
  "bind d +moveright",
  "bind CTRL +duck",
  "bind SHIFT +speed",
  "bind SPACE +jump",
  "bind e +use",
  "bind r +reload",
  "bind q lastinv",
  "bind MWHEELUP invprev",
  "bind MWHEELDOWN invnext",
  "bind [ invprev",
  "bind ] invnext",
  ...Array.from({ length: 10 }, (_, i) => `bind ${(i + 1) % 10} slot${i + 1}`),
  'bind f "impulse 100"',
  'bind t "impulse 201"',
];

const CSTRIKE_CONTROLS = [
  ...SHARED_CONTROLS,
  "bind g drop",
  "bind b buy",
  "bind o buyequip",
  "bind , buyammo1",
  "bind . buyammo2",
  "bind m chooseteam",
  "bind h +commandmenu",
  "bind i showbriefing",
  "bind n nightvision",
  "bind z radio1",
  "bind x radio2",
  "bind k +voicerecord",
];

// Half-Life's chat and scoreboard are its own: the page draws none over it, as it does over Counter-Strike.
const HALFLIFE_CONTROLS = [
  ...SHARED_CONTROLS,
  "bind MOUSE1 +attack",
  "bind MOUSE2 +attack2",
  "bind TAB +showscores",
  "bind y messagemode",
  "bind u messagemode2",
];

// The page draws the chat, the scoreboard, the map and the menus, and keeps their keys (lib/game/dod/keys.ts).
const DOD_CONTROLS = [
  ...SHARED_CONTROLS.filter((bind) => !/^bind (?:f|t) /.test(bind)),
  "bind MOUSE1 +attack",
  "bind MOUSE2 +attack2",
  "bind g drop",
  "bind h dropammo",
  "bind j dropobject",
  'bind t "impulse 201"',
  "bind k +voicerecord",
];

/** What a join tells one game's client and not the others'. */
type GameStart = {
  /** Its keys, for a page that got no configuration of the game's. */
  controls: readonly string[];
  /** Keys bound unlike the game's defaults (gfx/shell/kb_def.lst), at every join: the engine saves binds between visits. */
  binds: readonly Bind[];
  commands: readonly string[];
};

export const GAME_STARTS: Readonly<Record<WebMod, GameStart>> = {
  cstrike: {
    controls: CSTRIKE_CONTROLS,
    // The report radio menu moves from C to V, which the game leaves free.
    binds: [CROUCH, { key: "v", command: "radio3" }],
    commands: [
      // The radio menus (Z, X, V) as the text menus they are. With this on, cs16-client swaps them for touch-screen
      // buttons, which a desktop never shows, so the radio keys opened nothing.
      "_extended_menus 0",
      // Plain wall where a map's maker painted an advertisement (packages/content, repaint.ts).
      REPAINT_COMMAND,
    ],
  },
  valve: { controls: HALFLIFE_CONTROLS, binds: [CROUCH], commands: [] },
  dod: {
    controls: DOD_CONTROLS,
    // Its calls move from C, V and B to X, V and B, which the page keeps. F is Shift+F's, the FPS counter.
    binds: [CROUCH, { key: "z", command: "prone" }, { key: "k", command: "+voicerecord" }],
    commands: [
      // The page draws the map; the game would draw its own, a second view of the world, under it.
      "_cl_minimap 0",
      // Rain and snow, which the game leaves out below this.
      "cl_particlefx 2",
      // The client leaves the game when prediction is off.
      "cl_lw 1",
    ],
  },
};

/** The most bytes a second the client asks the server for; the server caps it at its own sv_maxrate. */
export const RATE = 100_000;

/** Seconds the engine's HTTP download waits for a file before it asks the server for it instead. */
export const HTTP_TIMEOUT = 2;

export type JoinCommandOptions = {
  /** The game: Counter-Strike unless given. */
  mod?: WebMod;
  /** In-game name, already validated. */
  name: string;
  address: string;
  /** Device pixels per CSS pixel the engine draws at. */
  pixelRatio?: number;
  /** The HUD's size for the game picture (lib/game/hudSize), which the game's own HUD grows by too. */
  hudSize?: number;
  /** This browser's, or this player profile's, secret for the server's admin plugin (lib/game/adminKey). */
  adminKey?: string;
  /** The player profile's password, for the admin plugin's name and password admins (lib/game/setup/profiles). */
  adminPassword?: string;
  /** The password of a server that has one (../serverPassword). */
  serverPassword?: string;
  /** Whether the loader installed the game configuration that normally supplies controls. */
  hasGameConfig?: boolean;
  /** The player's own settings (lib/game/setup), run after ours so they win. */
  settings?: readonly string[];
};

/** Commands to run, in order, to join a server. */
export function joinCommands({
  mod = "cstrike",
  name,
  address,
  pixelRatio = 1,
  hudSize = 1,
  adminKey,
  adminPassword,
  serverPassword,
  hasGameConfig,
  settings = [],
}: JoinCommandOptions): string[] {
  const { controls, binds, commands } = GAME_STARTS[mod];
  return [
    // The loader put the manifest's files on disk; the engine's own downloader fills any gap (a stock file a plugin
    // precaches, say). Turned off, a gap sends its resource check into a loop that runs out of memory.
    "cl_allowdownload 1",
    // The in-memory download adapter answers the engine's HTTP requests from game content. If a file stalls,
    // ask the game server for it after two seconds instead of blocking the join for the default 45 seconds.
    `http_timeout ${HTTP_TIMEOUT}`,
    // The engine runs in developer mode so its log names what it's doing (see console.ts), and that mode prints its
    // warnings over the game as notify lines. This hides them; the log still gets them. (Its debug lines at the top
    // right, such as "delta frame is too old", aren't notify lines and still show in developer mode.)
    "con_notifytime 0",
    // Xash briefly draws its build in the bottom corner on focus and restore, even with notify lines off.
    "scr_drawversion 0",
    // Xash starts sliding its loading console away just as we uncover the game. Give it enough speed to clear
    // the whole screen in one frame, even at high refresh rates. Zero leaves the console open.
    "scr_conspeed 10000000",
    // The renderer asks the GPU for errors around each pass of every frame it draws (ten times a frame). In a browser
    // each ask waits for the GPU to finish all it was given, and a fight gives it more, so frames slowed most in fights.
    "gl_check_errors 0",
    // The client's default (25,000 bytes a second) is less than a crowded fight sends at 60 updates a second, and
    // the server then holds updates back, so players stutter and warp.
    `rate ${RATE}`,
    // A number key switches straight to that slot's weapon, without the weapon menu in between.
    "hud_fastswitch 1",
    ...commands,
    ...(hasGameConfig ? [] : controls),
    ...binds.map(({ key, command }) => `bind ${key} ${command}`),
    // The game's own HUD at the size of ours (set every time: the engine saves it between visits).
    `hud_scale ${hudScale(pixelRatio, hudSize)}`,
    `name "${name}"`,
    // Tells server plugins that our HUD draws their notices, so they can leave theirs out for us (Nostalgia Server's
    // Zombie Plague does) or name its keys (its admins' F2). Keys starting with "_" stay on the server; other players
    // never see them.
    "setinfo _hud web",
    // How Nostalgia Server's admin plugin knows us again (lib/game/adminKey): only its letters, so it can't end the
    // command.
    ...(adminKey && /^[\w-]+$/.test(adminKey) ? [`setinfo _oa "${adminKey}"`] : []),
    // A name and password admin: the plugin checks the name above and this password's hash. Only a password a quoted
    // console argument and the userinfo string can hold, as Nostalgia Server's Settings › Admins takes them.
    ...(adminPassword !== undefined && passwordProblem(adminPassword) === undefined
      ? [`setinfo _pw "${adminPassword}"`]
      : []),
    ...settings,
    // Kept by the engine, which sends it again as it reconnects for each new map.
    ...(serverPassword !== undefined && isSayable(serverPassword) ? [`password "${serverPassword}"`] : []),
    `connect ${address}`,
  ];
}
