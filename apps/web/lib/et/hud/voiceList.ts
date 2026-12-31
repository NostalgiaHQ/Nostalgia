// What the calls of the voice menu say, from the files the game reads them from (scripts/wm_axis_chat.voice and
// wm_allies_chat.voice). Without the files the page has its own words for them (voice.ts).
import type { Side } from "./classes";
import type { PackReader } from "./packs";
import { NEW_LINE, tokens } from "./script";
import { plain } from "./text";

/** The sayings of each call by its name in small letters. */
export type VoiceList = ReadonlyMap<string, readonly string[]>;
export type VoiceLists = Readonly<Record<Side, VoiceList>>;

/** `Name { sound "words" [picture] … }`, after a word for the voice. A file cut short gives what it has. */
export function readVoiceList(script: string): VoiceList {
  const list = new Map<string, readonly string[]>();
  const lines = tokens(script).join("\u0000").split(`\u0000${NEW_LINE}\u0000`);
  let name = "";
  let said: string[] | null = null;
  for (const line of lines) {
    const parts = line.split("\u0000").filter((part) => part !== NEW_LINE && part !== "");
    const [first = "", second] = parts;
    if (first === "{") said = [];
    else if (first === "}") {
      if (name && said?.length) list.set(name.toLowerCase(), said);
      said = null;
    } else if (said && second !== undefined) said.push(plain(second));
    else if (first && !said) name = first;
  }
  return list;
}

const PATHS: Readonly<Record<Side, string>> = {
  axis: "scripts/wm_axis_chat.voice",
  allies: "scripts/wm_allies_chat.voice",
};

/** Both sides' lists, or null where the packs have none. */
export async function openVoiceLists(packs: PackReader): Promise<VoiceLists | null> {
  const [axis, allies] = await Promise.all([packs.text(PATHS.axis), packs.text(PATHS.allies)]);
  return axis && allies ? { axis: readVoiceList(axis), allies: readVoiceList(allies) } : null;
}

/** What a call says: the recording the caller picked, or one by the server's dice. */
export function sayingOf(list: VoiceList, call: string, random: number, recording: number): string | null {
  const said = list.get(call.toLowerCase());
  if (!said?.length) return null;
  const at = recording >= 0 && recording < said.length ? recording : Math.floor(random * said.length);
  return said[Math.min(said.length - 1, Math.max(0, at))]!;
}
