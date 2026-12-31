"use client";

// Day of Defeat's in-game screens over a stand-in for the game, in one moment of a match at a time
// (lib/game/dod/preview), at dusk or on snow. They are the real ones, keys and all; their commands go nowhere. Game
// pictures come from the dev content server, as the other HUD previews' do.
import { useEffect, useMemo, useState } from "react";
import type { FrontLink } from "@/lib/game/dod/attach";
import { briefingOf } from "@/lib/game/dod/briefing";
import { overviewPath, overviewPicture } from "@/lib/game/dod/overview";
import {
  FRONT_MAP,
  FRONT_MOMENTS,
  FRONT_NAMES,
  FRONT_PLAYERS,
  type FrontMoment,
  previewFront,
} from "@/lib/game/dod/preview";
import { DEV_MAPS } from "@/lib/game/devMaps";
import { DEFAULT_RADAR_STYLE } from "@/lib/game/setup/radarStyle";
import { initialFront } from "@/lib/game/dod/state";
import { MatchStore, Store } from "@/lib/game/match/store";
import { blobUrl, picturesFrom } from "@/lib/game/model/pictures";
import css from "../overlay/HudPreview.module.scss";
import { FrontOverlay } from "./FrontOverlay";

const SCENES = { dusk: undefined, snow: "linear-gradient(#cfd8e2, #eef2f6 50%, #dfe5ea 56%, #f6f8fa)" } as const;
type Scene = keyof typeof SCENES;

const BRIEFING = `January, 1944, Italy

The Allies have prepared a simple, fast beach assault to capture
the city of Anzio. Little did they know that the Germans were
already there, waiting.

Allied Objectives:
- Capture the 5 flag points`;

type Props = { initial: FrontMoment; scene: Scene; content: string };

export function FrontPreview({ initial, scene: first, content }: Props) {
  const [moment, setMoment] = useState(initial);
  const [scene, setScene] = useState<Scene>(first);
  const [ready, setReady] = useState(false);
  const link = useMemo((): FrontLink => {
    const read = async (path: string) => {
      const response = await fetch(`${content}/content/files/${path}`);
      return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
    };
    return {
      ...picturesFrom(read, blobUrl, "dod"),
      store: new MatchStore(),
      front: new Store(initialFront()),
      players: { read: () => [...FRONT_PLAYERS] },
      frames: { drew: () => {}, tick: () => {}, fps: () => 62 },
      command: () => {},
      look: () => {},
      map: () => FRONT_MAP,
      overview: async (map) => {
        const bytes = await read(overviewPath(map)!).catch(() => undefined);
        return bytes && blobUrl(overviewPicture(bytes));
      },
      briefing: () => briefingOf(BRIEFING),
      names: () => FRONT_NAMES,
      reset: () => {},
      hooked: [],
    };
  }, [content]);
  useEffect(() => {
    const { front, match } = previewFront(moment, Date.now());
    link.front.update(() => front);
    link.store.update(() => match);
    setReady(true);
  }, [link, moment]);
  return (
    <main className={css.page}>
      <h1 className={css.title}>Day of Defeat HUD preview</h1>
      <div className={css.moments} role="group" aria-label="Moment">
        {(Object.keys(FRONT_MOMENTS) as FrontMoment[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`btn sm ${key === moment ? "primary" : ""}`}
            aria-pressed={key === moment}
            onClick={() => setMoment(key)}
          >
            {FRONT_MOMENTS[key]}
          </button>
        ))}
        <button type="button" className="btn sm" onClick={() => setScene(scene === "snow" ? "dusk" : "snow")}>
          {scene === "snow" ? "At dusk" : "On snow"}
        </button>
      </div>
      <div className={css.stage} style={{ background: SCENES[scene] }}>
        {ready && (
          <FrontOverlay
            key={moment}
            link={link}
            serverName="The Longest Day"
            map="dod_anzio"
            paused={false}
            onPause={() => {}}
            adminAsk={0}
            onResume={() => {}}
            fps={false}
            onFps={() => {}}
            emotes="dodobj"
            pictures={DEV_MAPS}
            radarStyle={DEFAULT_RADAR_STYLE}
          />
        )}
      </div>
    </main>
  );
}
