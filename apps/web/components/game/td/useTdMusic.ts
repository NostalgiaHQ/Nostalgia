"use client";

// Plays Tower Defence's music with the match (lib/game/td/music).
import { useEffect, useRef } from "react";
import type { MatchLink } from "@/lib/game/match/attach";
import { useMatch } from "@/lib/game/match/useMatch";
import { gainOf, type MusicChoice, MusicPlayer, trackOf } from "@/lib/game/td/music";
import { TD_MUSIC } from "@nostalgia/protocol/towerDefence";

export function useTdMusic({ store, file }: Pick<MatchLink, "store" | "file">, choice: MusicChoice): void {
  const phase = useMatch(store, (s) => s.td?.phase ?? null);
  const wave = useMatch(store, (s) => s.td?.wave ?? 0);
  const player = useRef<MusicPlayer | null>(null);
  useEffect(() => {
    const music = new MusicPlayer(file);
    player.current = music;
    return () => {
      player.current = null;
      music.close();
    };
  }, [file]);
  useEffect(() => {
    void player.current?.play(trackOf(phase && { phase, wave }, choice), gainOf(choice));
  }, [phase, wave, choice, file]);
  // Ready before the wave is.
  useEffect(() => {
    if (phase !== "build" || choice.volume === "off") return;
    const { walk, boss } = TD_MUSIC[choice.theme];
    void player.current?.load(walk.file).then(() => player.current?.load(boss.file));
  }, [phase, choice]);
}
