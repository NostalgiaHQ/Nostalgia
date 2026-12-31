// Between the engine and the HUD: takes what the engine tells the page into the match's state, turns the game's own HUD
// off while ours shows, and asks the server for the scores when they are needed.
import { type PackFile, pictureUrl } from "../../shared/packFiles";
import { Store } from "../../shared/store";
import { LIST_COMMAND } from "@nostalgia/protocol/admins";
import { type HudGame, QUAKE3 } from "./game";
import type { HudState } from "./match";
import { openPortraits, type Portraits } from "./portraits";
import { isTeamGame } from "./servertext";
import { EVENT, readSnap, type Snap } from "./snap";

/** What our build of ioquake3 tells the page for a HUD. An older one never calls these, and the game keeps its own. */
export type HudHooks = {
  /** The numbers of a new snapshot: a view into the engine's memory. */
  onSnap(values: Int32Array): void;
  onEvent(event: number, parm: number, other: number, other2: number): void;
  onConfig(index: number, text: string): void;
  onServerCommand(text: string): void;
  /** The packs, once the engine has them. */
  onPacks(packs: readonly PackFile[]): void;
};

export type HudLink<S extends HudState = HudState> = {
  store: Store<S>;
  portraits: Portraits;
  /** Says a console command of the chat box's. */
  say(command: string): void;
  /** Sends the server a command of the admins' bar. */
  command(text: string): void;
  /** The scoreboard opened or closed: open, its scores are kept fresh. */
  board(open: boolean): void;
  /** Whether the player wants our HUD. */
  show(on: boolean): void;
};

/** How often the scores are asked for: with the scoreboard open, and to learn a new leader's name. */
export const BOARD_MS = 2000;
export const NAMES_MS = 3000;
/** The server passes over what a player sends within a second of the last (sv_floodProtect), so one waits for another. */
export const FLOOD_MS = 1050;
const ASK = "cmd score";
const ENTER = "cmd team auto";
/** What the menu says to change sides, or to watch. */
const CHOICE = "cmd team ";
/** How many times the page asks for a team. A server that is full, or has too many on both sides, keeps them watching. */
const ENTER_TRIES = 5;

export const HUD_COMMANDS = {
  // The team overlay isn't drawn then either, but only with it on does the server tell how the team is doing.
  ours: ["set cg_draw2D 0", "set con_notifytime -1", "set cg_drawTeamOverlay 1"],
  games: ["set cg_draw2D 1", "set con_notifytime 3", "set cg_drawTeamOverlay 0"],
} as const;

type Run = (...commands: string[]) => void;
export function openHud(run: Run, on: boolean): HudLink & { hooks: HudHooks };
export function openHud<S extends HudState>(run: Run, on: boolean, game: HudGame<S>): HudLink<S> & { hooks: HudHooks };
/** `game` is whose rules the match is read by: Quake III Arena's, or those of a game on its engine. */
export function openHud(run: Run, on: boolean, game: HudGame<HudState> = QUAKE3): HudLink & { hooks: HudHooks } {
  const store = new Store(game.initial());
  let ours = false;
  let open = false;
  let entered = false;
  let tries = 0;
  let asked = -Infinity;
  /** When the server takes the next command. */
  let free = -Infinity;
  let listing = false;
  let faces: Portraits = async () => null;

  /** Between maps nothing is live, and whichever HUD showed stays. */
  function choose(): void {
    const state = store.get();
    if (!state.live) return;
    const want = on && game.ours(state);
    if (want === ours) return;
    ours = want;
    run(...HUD_COMMANDS[want ? "ours" : "games"]);
  }

  /**
   * With teams, a server that puts nobody on one leaves them all watching. The player goes to the smaller team when they
   * join, and never again: later, watching is what they chose. The server passes over what comes right after the game's
   * own commands at the join, so the page asks until they play.
   */
  function enter({ spectating, following }: Snap, now: number): void {
    if (entered) return;
    entered = !(spectating || following) || !isTeamGame(store.get().rules) || tries === ENTER_TRIES;
    if (entered || now < free) return;
    tries++;
    send(ENTER, now);
  }

  function ask(now: number): void {
    if (!ours || now < free || now - asked < (open ? BOARD_MS : NAMES_MS)) return;
    if (!open && !game.wantsScores(store.get())) return;
    asked = now;
    send(ASK, now);
  }

  /** Runs a command for the server once it takes it: at once, or after those before it. */
  function send(command: string, now: number, sent?: () => void): void {
    const at = Math.max(now, free);
    free = at + FLOOD_MS;
    const go = () => {
      sent?.();
      run(command);
    };
    if (at > now) setTimeout(go, at - now);
    else go();
  }

  return {
    store,
    portraits: (head) => faces(head),
    say(command) {
      if (command.startsWith(CHOICE)) entered = true;
      send(command, Date.now());
    },
    command(text) {
      // One list on its way is enough.
      const list = text === LIST_COMMAND;
      if (list && listing) return;
      listing ||= list;
      send(`cmd ${text}`, Date.now(), () => {
        if (list) listing = false;
      });
    },
    board(next) {
      open = next;
      if (open) ask(Date.now());
    },
    show(next) {
      on = next;
      choose();
    },
    hooks: {
      onSnap(values) {
        const snap = readSnap(values);
        if (!snap) return;
        const now = Date.now();
        store.update((state) => game.snap(state, snap, now));
        choose();
        enter(snap, now);
        ask(now);
      },
      onEvent(event, parm, other, other2) {
        if (event === EVENT.obituary) store.update((state) => game.death(state, parm, other, other2, Date.now()));
      },
      onConfig: (index, text) => store.update((state) => game.config(state, index, text)),
      onServerCommand: (text) => store.update((state) => game.command(state, text, Date.now())),
      onPacks: (packs) => void (faces = openPortraits(packs, pictureUrl)),
    },
  };
}
