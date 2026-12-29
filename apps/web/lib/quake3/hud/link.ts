// Between the engine and the HUD: takes what the engine tells the page into the match's state, turns the game's own HUD
// off while ours shows, and asks the server for the scores when they are needed.
import { Store } from "../../shared/store";
import { type HudState, initialHud, ownHud, wantsScores, withCommand, withConfig, withDeath, withSnap } from "./match";
import { openPortraits, type PackFile, pictureUrl, type Portraits } from "./portraits";
import { EVENT, readSnap } from "./snap";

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

export type HudLink = {
  store: Store<HudState>;
  portraits: Portraits;
  /** Says a console command of the chat box's. */
  say(command: string): void;
  /** The scoreboard opened or closed: open, its scores are kept fresh. */
  board(open: boolean): void;
  /** Whether the player wants our HUD. */
  show(on: boolean): void;
};

/** How often the scores are asked for: with the scoreboard open, and to learn a new leader's name. */
export const BOARD_MS = 2000;
export const NAMES_MS = 3000;
/** The server passes over what a player sends within a second of the last (sv_floodProtect), so chat waits for it. */
export const FLOOD_MS = 1050;
const ASK = "cmd score";

export const HUD_COMMANDS = {
  ours: ["set cg_draw2D 0", "set con_notifytime -1"],
  games: ["set cg_draw2D 1", "set con_notifytime 3"],
} as const;

export function openHud(run: (...commands: string[]) => void, on: boolean): HudLink & { hooks: HudHooks } {
  const store = new Store(initialHud());
  let ours = false;
  let open = false;
  let asked = -Infinity;
  let faces: Portraits = async () => null;

  /** Between maps nothing is live, and whichever HUD showed stays. */
  function choose(): void {
    const state = store.get();
    if (!state.live) return;
    const want = on && ownHud(state);
    if (want === ours) return;
    ours = want;
    run(...HUD_COMMANDS[want ? "ours" : "games"]);
  }

  function ask(now: number): void {
    if (!ours || now - asked < (open ? BOARD_MS : NAMES_MS)) return;
    if (!open && !wantsScores(store.get())) return;
    asked = now;
    run(ASK);
  }

  return {
    store,
    portraits: (head) => faces(head),
    say(command) {
      const wait = asked + FLOOD_MS - Date.now();
      if (wait > 0) setTimeout(() => run(command), wait);
      else run(command);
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
        store.update((state) => withSnap(state, snap, now));
        choose();
        ask(now);
      },
      onEvent(event, parm, other, other2) {
        if (event === EVENT.obituary) store.update((state) => withDeath(state, parm, other, other2, Date.now()));
      },
      onConfig: (index, text) => store.update((state) => withConfig(state, index, text)),
      onServerCommand: (text) => store.update((state) => withCommand(state, text, Date.now())),
      onPacks: (packs) => void (faces = openPortraits(packs, pictureUrl)),
    },
  };
}
