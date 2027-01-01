// Every key and what it does, for the page's list of them. The keys come from what is bound (keys.ts), so the list can't
// name another. Pure, so it is unit tested.
import { FPS_KEY } from "../shared/keys";
import { keyFor, keysFor, PAGE_KEYS } from "./keys";

export interface KeyRow {
  /** By their place (KeyboardEvent.code). */
  keys: readonly string[];
  /** The first of them to the last. */
  to?: true;
  does: string;
}
export interface KeyGroup {
  title: string;
  rows: readonly KeyRow[];
}

const page = (does: string, ...keys: (keyof typeof PAGE_KEYS)[]): KeyRow => ({
  keys: keys.map((key) => PAGE_KEYS[key]),
  does,
});
const game = (does: string, ...commands: string[]): KeyRow => ({ keys: commands.map(keyFor), does });
const bank = (number: number, does: string): KeyRow => game(does, `weaponbank ${number}`);

export const KEY_LIST: readonly KeyGroup[] = [
  {
    title: "Move",
    rows: [
      game("Walk", "+forward", "+moveleft", "+back", "+moveright"),
      game("Jump. While you are wounded: give up", "+moveup"),
      game("Crouch", "+movedown"),
      game("Lie down, and get up", "+prone"),
      game("Lean to the left and the right", "+leanleft", "+leanright"),
      game("Sprint", "+sprint"),
      game("Walk quietly", "+speed"),
      game("Turn", "+left", "+right"),
    ],
  },
  {
    title: "Fight",
    rows: [
      game("Fire, or work with the tool in your hand", "+attack"),
      game("The weapon’s other use: a scope, a silencer, a stand, a rifle grenade", "weapalt"),
      game("Reload", "+reload"),
      game("The next weapon, and the one before", "weapnext", "weapprev"),
      game("Look through the binoculars", "+zoom"),
      game("Nearer and further in a scope", "zoomin", "zoomout"),
    ],
  },
  {
    title: "Weapons and tools",
    rows: [
      bank(1, "Knife"),
      bank(2, "Pistol"),
      bank(3, "Main weapon"),
      bank(4, "Grenades"),
      bank(5, "Syringe, pliers, or smoke"),
      bank(6, "Medkits, ammunition, dynamite, or a satchel"),
      bank(7, "Adrenaline, or mines"),
      bank(8, "Binoculars"),
    ],
  },
  {
    title: "Do",
    rows: [
      game("Use what is before you: a door, a machine gun, a weapon on the ground", "+activate"),
      game("Put down the objective you carry", "dropobj"),
      game("Give up this life, and wait for the reinforcements", "kill"),
    ],
  },
  {
    title: "Talk",
    rows: [
      page("Write to everyone, your side, or your fireteam", "sayAll", "saySide", "sayFireteam"),
      page("Voice calls", "voice"),
      page("Your fireteam", "fireteam"),
      {
        keys: Array.from({ length: 8 }, (_, i) => keyFor(`selectbuddy ${i}`)),
        to: true,
        does: "Pick one of your fireteam for the next call",
      },
      game("Pick nobody, or all of them", "selectbuddy -1", "selectbuddy -2"),
    ],
  },
  {
    title: "The match",
    rows: [
      page("Hold it for the scores", "scores"),
      page("Hold it for the large map", "map"),
      page("See more of the map, or less", "wider", "nearer"),
      page("Choose the side, the class and the weapons", "join"),
      page("Only the side, the class, or the starting place", "side", "class", "start"),
      page("Answer yes, or no", "yes", "no"),
      game("Say that you are ready to begin, or not", "ready", "notready"),
      { keys: [FPS_KEY], does: "Show the FPS counter, or hide it" },
      { keys: ["Backquote"], does: "The admins’ menu, for those with a role" },
      { keys: ["Escape"], does: "The menu" },
    ],
  },
];

/** Bound as in the original, but of no use here: two banks without a weapon, and a view our servers don't offer. */
export const UNTOLD: readonly string[] = ["weaponbank 9", "weaponbank 10", "mvactivate"].flatMap(keysFor);
