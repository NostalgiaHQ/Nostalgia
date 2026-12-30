"use client";

// Half-Life's in-game screens over a stand-in for the game, in one moment of a match at a time
// (lib/game/halflife/preview). They are the real ones, keys and all; their commands go nowhere. Game pictures come from
// the dev content server, as the other HUD preview's do.
import { HLDM_MODES } from "@nostalgia/protocol";
import { useEffect, useMemo, useState } from "react";
import type { SuitLink } from "@/lib/game/halflife/attach";
import { inAmber } from "@/lib/game/halflife/amber";
import { previewSuit, SUIT_MOMENTS, SUIT_PLAYERS, type SuitMoment } from "@/lib/game/halflife/preview";
import { initialSuit } from "@/lib/game/halflife/state";
import { MatchStore, Store } from "@/lib/game/match/store";
import { blobUrl, picturesFrom } from "@/lib/game/model/pictures";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import { DEFAULT_SUIT_CROSSHAIR } from "@/lib/game/setup/suitCrosshair";
import { SuitCrosshairRows } from "../setup/SuitCrosshairPicker";
import { EmoteChoice } from "../emotes/EmoteChoice";
import css from "../overlay/HudPreview.module.scss";
import { SuitOverlay } from "./SuitOverlay";

export function SuitPreview({ initial, content }: { initial: SuitMoment; content: string }) {
  const [moment, setMoment] = useState(initial);
  const [ready, setReady] = useState(false);
  const [emotes, setEmotes] = useState<EmoteMode | null>("hlffa");
  const [crosshair, setCrosshair] = useState(DEFAULT_SUIT_CROSSHAIR);
  const link = useMemo((): SuitLink => {
    const read = async (path: string) => {
      const response = await fetch(`${content}/content/files/${path}`);
      return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
    };
    const pictures = picturesFrom(read, (picture) => blobUrl(inAmber(picture)), "valve");
    return {
      ...pictures,
      store: new MatchStore(),
      suit: new Store(initialSuit()),
      players: { read: () => SUIT_PLAYERS },
      frames: { drew: () => {}, tick: () => {}, fps: () => 62 },
      command: () => {},
      look: () => {},
      reset: () => {},
      hooked: [],
    };
  }, [content]);
  useEffect(() => {
    const { suit, match } = previewSuit(moment, Date.now());
    link.suit.update(() => suit);
    link.store.update(() => match);
    setReady(true);
  }, [link, moment]);
  return (
    <main className={css.page}>
      <h1 className={css.title}>Half-Life HUD preview</h1>
      <div className={css.moments} role="group" aria-label="Moment">
        {(Object.keys(SUIT_MOMENTS) as SuitMoment[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`btn sm ${key === moment ? "primary" : ""}`}
            aria-pressed={key === moment}
            onClick={() => setMoment(key)}
          >
            {SUIT_MOMENTS[key]}
          </button>
        ))}
      </div>
      <SuitCrosshairRows crosshair={crosshair} onChange={setCrosshair} />
      <EmoteChoice modes={HLDM_MODES} emotes={emotes} onEmotes={setEmotes} />
      <div className={css.stage}>
        {ready && (
          <SuitOverlay
            link={link}
            serverName="Black Mesa"
            map="crossfire"
            paused={false}
            onPause={() => {}}
            adminAsk={0}
            onResume={() => {}}
            fps={false}
            onFps={() => {}}
            emotes={emotes}
            crosshair={crosshair}
          />
        )}
      </div>
    </main>
  );
}
