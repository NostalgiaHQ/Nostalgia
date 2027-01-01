// Tower Defence's music: a theme while creatures walk, a heavier one for a boss's wave, gone again once the wave is
// cleared. The files come with the game's own (the server has them for players of the game itself as well); the page plays
// them, so it can fade them and keep the player's own volume. What to play is pure and unit tested.
import { isBossWave, TD_MUSIC, TD_MUSIC_FROM, type TdTheme } from "@nostalgia/protocol/towerDefence";
import { z } from "zod";
import type { Td } from "./feed";

export const MUSIC_VOLUMES = [
  { id: "off", name: "Off", gain: 0 },
  { id: "quiet", name: "Quiet", gain: 0.16 },
  { id: "normal", name: "Normal", gain: 0.34 },
  { id: "loud", name: "Loud", gain: 0.62 },
] as const;
export const MUSIC_THEMES = Object.entries(TD_MUSIC).map(([id, { name }]) => ({ id: id as TdTheme, name }));

export const MusicChoice = z.object({
  volume: z.enum(MUSIC_VOLUMES.map(({ id }) => id)),
  theme: z.enum(MUSIC_THEMES.map(({ id }) => id)),
});
export type MusicChoice = z.infer<typeof MusicChoice>;
export const DEFAULT_MUSIC: MusicChoice = { volume: "normal", theme: "march" };

const KEY = "nostalgia.td.music";
type Kept = Pick<Storage, "getItem" | "setItem"> | null;
export function readMusic(storage: Kept): MusicChoice {
  try {
    return MusicChoice.catch(DEFAULT_MUSIC).parse(JSON.parse(storage?.getItem(KEY) ?? "null"));
  } catch {
    return DEFAULT_MUSIC;
  }
}
export function keepMusic(storage: Kept, choice: MusicChoice): void {
  try {
    storage?.setItem(KEY, JSON.stringify(choice));
  } catch {
    // Without room to keep it, it lasts for this visit.
  }
}

export const gainOf = ({ volume }: MusicChoice): number => MUSIC_VOLUMES.find(({ id }) => id === volume)!.gain;

export type Track = { file: string; loop: number };
/** What plays now: nothing but while creatures walk. */
export function trackOf(td: Pick<Td, "phase" | "wave"> | null, { theme, volume }: MusicChoice): Track | null {
  if (td?.phase !== "fight" || volume === "off") return null;
  return TD_MUSIC[theme][isBossWave(td.wave) ? "boss" : "walk"];
}

const FADE_IN = 0.12;
const FADE_OUT = 2.4;

/** Plays one track at a time over the game. `read` gives a file of the game by its path in the game's folder. */
export class MusicPlayer {
  private context: AudioContext | undefined;
  private readonly buffers = new Map<string, Promise<AudioBuffer | null>>();
  private playing: { file: string; source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wanted: string | null = null;

  constructor(private readonly read: (path: string) => Uint8Array | undefined) {}

  async play(track: Track | null, volume: number): Promise<void> {
    this.wanted = track?.file ?? null;
    if (!track) return this.fade();
    if (this.playing?.file === track.file) {
      this.ramp(this.playing.gain, volume, FADE_IN);
      return;
    }
    const buffer = await this.load(track.file);
    // Another one was asked for while this one loaded.
    if (!buffer || !this.context || this.wanted !== track.file || this.playing?.file === track.file) return;
    this.fade();
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = TD_MUSIC_FROM;
    source.loopEnd = TD_MUSIC_FROM + track.loop;
    gain.gain.value = 0;
    source.connect(gain).connect(this.context.destination);
    source.start(0, TD_MUSIC_FROM);
    this.playing = { file: track.file, source, gain };
    this.ramp(gain, volume, FADE_IN);
  }

  close(): void {
    this.wanted = null;
    this.playing = null;
    void this.context?.close();
    this.context = undefined;
  }

  /** Decoded once, and early, so a wave's music starts with it. */
  load(file: string): Promise<AudioBuffer | null> {
    let buffer = this.buffers.get(file);
    if (!buffer) {
      buffer = this.decode(file).catch(() => null);
      this.buffers.set(file, buffer);
    }
    return buffer;
  }

  private async decode(file: string): Promise<AudioBuffer | null> {
    const bytes = this.read(file);
    if (!bytes) return null;
    this.context ??= new AudioContext();
    // A copy: decoding takes the bytes away from whoever had them.
    return this.context.decodeAudioData(new Uint8Array(bytes).buffer);
  }

  private ramp({ gain }: GainNode, to: number, seconds: number): void {
    const now = this.context!.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(to, now + seconds);
  }

  private fade(): void {
    if (!this.playing || !this.context) return;
    const { source, gain } = this.playing;
    this.ramp(gain, 0, FADE_OUT);
    source.stop(this.context.currentTime + FADE_OUT + 0.05);
    this.playing = null;
  }
}
