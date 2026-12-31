// The keyboard and the mouse as the game knows them. The page reads both and gives the game its own numbers (keycodes.h
// in the engine), so a key is told by its place on the keyboard (KeyboardEvent.code) and works in any layout. Pure, so it
// is unit tested.

/** The game's number of a key, and the name its console knows it by. */
type Key = readonly [number: number, name: string];

const letters = Object.fromEntries(
  [..."abcdefghijklmnopqrstuvwxyz"].map((letter): [string, Key] => [
    `Key${letter.toUpperCase()}`,
    [letter.charCodeAt(0), letter],
  ]),
);
const digits = Object.fromEntries(
  [..."0123456789"].map((digit): [string, Key] => [`Digit${digit}`, [digit.charCodeAt(0), digit]]),
);
const functions = Object.fromEntries(
  Array.from({ length: 15 }, (_, i): [string, Key] => [`F${i + 1}`, [145 + i, `F${i + 1}`]]),
);

/**
 * Every key of a keyboard by its KeyboardEvent.code, then the mouse: its buttons by MouseEvent.button, and one step of
 * its wheel.
 */
export const KEYS: Readonly<Record<string, Key>> = {
  ...letters,
  ...digits,
  ...functions,
  Tab: [9, "TAB"],
  Enter: [13, "ENTER"],
  Escape: [27, "ESCAPE"],
  Space: [32, "SPACE"],
  Quote: [39, "'"],
  Comma: [44, ","],
  Minus: [45, "-"],
  Period: [46, "."],
  Slash: [47, "/"],
  Semicolon: [59, ";"],
  Equal: [61, "="],
  BracketLeft: [91, "["],
  Backslash: [92, "\\"],
  BracketRight: [93, "]"],
  Backspace: [127, "BACKSPACE"],
  MetaLeft: [128, "COMMAND"],
  MetaRight: [128, "COMMAND"],
  CapsLock: [129, "CAPSLOCK"],
  Pause: [131, "PAUSE"],
  ArrowUp: [132, "UPARROW"],
  ArrowDown: [133, "DOWNARROW"],
  ArrowLeft: [134, "LEFTARROW"],
  ArrowRight: [135, "RIGHTARROW"],
  AltLeft: [136, "LEFTALT"],
  AltRight: [298, "RIGHTALT"],
  ControlLeft: [137, "LEFTCTRL"],
  ControlRight: [299, "RIGHTCTRL"],
  ShiftLeft: [138, "LEFTSHIFT"],
  ShiftRight: [300, "RIGHTSHIFT"],
  Insert: [139, "INS"],
  Delete: [140, "DEL"],
  PageDown: [141, "PGDN"],
  PageUp: [142, "PGUP"],
  Home: [143, "HOME"],
  End: [144, "END"],
  Numpad7: [160, "KP_HOME"],
  Numpad8: [161, "KP_UPARROW"],
  Numpad9: [162, "KP_PGUP"],
  Numpad4: [163, "KP_LEFTARROW"],
  Numpad5: [164, "KP_5"],
  Numpad6: [165, "KP_RIGHTARROW"],
  Numpad1: [166, "KP_END"],
  Numpad2: [167, "KP_DOWNARROW"],
  Numpad3: [168, "KP_PGDN"],
  NumpadEnter: [169, "KP_ENTER"],
  Numpad0: [170, "KP_INS"],
  NumpadDecimal: [171, "KP_DEL"],
  NumpadDivide: [172, "KP_SLASH"],
  NumpadSubtract: [173, "KP_MINUS"],
  NumpadAdd: [174, "KP_PLUS"],
  NumLock: [175, "KP_NUMLOCK"],
  NumpadMultiply: [176, "KP_STAR"],
  NumpadEqual: [177, "KP_EQUALS"],
  Backquote: [297, "CONSOLE"],
  Mouse0: [178, "MOUSE1"],
  Mouse1: [180, "MOUSE3"],
  Mouse2: [179, "MOUSE2"],
  Mouse3: [181, "MOUSE4"],
  Mouse4: [182, "MOUSE5"],
  WheelDown: [183, "MWHEELDOWN"],
  WheelUp: [184, "MWHEELUP"],
};

/** The key that jumps. It also gives up while the player lies wounded, so the page asks before the game hears it. */
export const JUMP = "Space";

/**
 * What each key does: the game's own keys (default.cfg), but for those that open something of the game's own or answer it.
 * The page has the chat, the calls, the map, the scores, the votes (F1 and F2) and every menu itself, and their keys never
 * reach the game.
 */
export const BINDS: Readonly<Record<string, string>> = {
  KeyW: "+forward",
  KeyS: "+back",
  KeyA: "+moveleft",
  KeyD: "+moveright",
  ArrowLeft: "+left",
  ArrowRight: "+right",
  [JUMP]: "+moveup",
  KeyC: "+movedown",
  KeyX: "+prone",
  KeyQ: "+leanleft",
  KeyE: "+leanright",
  ShiftLeft: "+sprint",
  ShiftRight: "+sprint",
  CapsLock: "+speed",
  Mouse0: "+attack",
  Mouse2: "weapalt",
  WheelDown: "weapprev",
  WheelUp: "weapnext",
  Digit1: "weaponbank 1",
  Digit2: "weaponbank 2",
  Digit3: "weaponbank 3",
  Digit4: "weaponbank 4",
  Digit5: "weaponbank 5",
  Digit6: "weaponbank 6",
  Digit7: "weaponbank 7",
  Digit8: "weaponbank 8",
  Digit9: "weaponbank 9",
  Digit0: "weaponbank 10",
  KeyR: "+reload",
  KeyF: "+activate",
  KeyB: "+zoom",
  Equal: "zoomin",
  Minus: "zoomout",
  KeyH: "dropobj",
  KeyM: "mvactivate",
  KeyK: "kill",
  F3: "ready",
  F4: "notready",
  NumpadAdd: "selectbuddy -1",
  Numpad1: "selectbuddy 0",
  Numpad2: "selectbuddy 1",
  Numpad3: "selectbuddy 2",
  Numpad4: "selectbuddy 3",
  Numpad5: "selectbuddy 4",
  Numpad6: "selectbuddy 5",
  Numpad7: "selectbuddy 6",
  Numpad8: "selectbuddy 7",
  NumpadSubtract: "selectbuddy -2",
};

/**
 * The page's own keys, as the original has them. They go by their place like the game's, so that no key does two things in
 * any layout, and none of them is bound in the game.
 */
export const PAGE_KEYS = {
  voice: "KeyV",
  fireteam: "KeyZ",
  map: "KeyG",
  scores: "Tab",
  /** All the questions of joining, and one of them. */
  join: "KeyL",
  side: "KeyJ",
  class: "KeyP",
  start: "KeyI",
  sayAll: "KeyT",
  saySide: "KeyY",
  sayFireteam: "KeyU",
  /** The answers to a question. */
  yes: "F1",
  no: "F2",
  /** How much the round map and the large one show. */
  nearer: "Period",
  wider: "Comma",
} as const;

/** The keys that do this in the game: "+activate" is KeyF. */
export const keysFor = (command: string): string[] => Object.keys(BINDS).filter((code) => BINDS[code] === command);
export const keyFor = (command: string): string => keysFor(command)[0] ?? "";

/** The game's number of a key it does something with, or null for one it never hears of. */
export const gameKey = (code: string): number | null => (Object.hasOwn(BINDS, code) ? KEYS[code]![0] : null);

/** Gives the game these keys and no others. */
export const bindCommands = (): string[] => [
  "unbindall",
  ...Object.entries(BINDS).map(([code, command]) => `bind ${KEYS[code]![1]} "${command}"`),
];
