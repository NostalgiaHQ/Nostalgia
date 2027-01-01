"use client";

// What the tablet in our hands shows (design/tower-defence.html, H1): the map from above, live, with the wave, the time, our
// money and the crystal's lives. The tablet is the game's own model; the corners of its glass are asked of the engine each
// frame, and this is laid on them (lib/game/td/tablet).
import type { RadarPicture } from "@nostalgia/protocol/radar";
import { useEffect, useRef } from "react";
import type { ViewSource } from "@/lib/game/engine/view";
import type { ViewModelSource } from "@/lib/game/engine/viewModel";
import type { MatchStore } from "@/lib/game/match/store";
import { useMatch } from "@/lib/game/match/useMatch";
import { countdown } from "@/lib/game/td/road";
import { type Corners, GLASS, onCorners, TABLET_MODEL, unmirrored } from "@/lib/game/td/tablet";
import { Gem, money, useNow } from "./parts";
import css from "./Td.module.scss";
import { TdBoard } from "./TdBoard";

type Props = {
  store: MatchStore;
  view: ViewSource | undefined;
  hands: ViewModelSource;
  picture: RadarPicture | undefined;
};

export function TdTablet({ store, view, hands, picture }: Props) {
  const glass = useRef<HTMLDivElement>(null);
  const cash = useMatch(store, (s) => s.hud.money);
  const wave = useMatch(store, (s) => s.td?.wave ?? 0);
  const lives = useMatch(store, (s) => s.td?.lives ?? 0);
  const me = useMatch(store, (s) => s.td?.me ?? null);
  const left = countdown(me?.endsAt ?? null, useNow(250));
  useEffect(() => {
    let frame = 0;
    const lay = () => {
      frame = requestAnimationFrame(lay);
      const el = glass.current;
      const screen = el?.parentElement;
      if (!el || !screen) return;
      const spots = hands.attachments(TABLET_MODEL)?.flatMap((point) => {
        const at = hands.toScreen(point);
        return at ? [{ x: (0.5 + at.x / 2) * screen.clientWidth, y: (0.5 - at.y / 2) * screen.clientHeight }] : [];
      });
      const matrix =
        spots?.length === 4 ? onCorners(GLASS.width, GLASS.height, unmirrored(spots as unknown as Corners)) : null;
      el.style.visibility = matrix ? "visible" : "hidden";
      if (matrix) el.style.transform = matrix;
    };
    lay();
    return () => cancelAnimationFrame(frame);
  }, [hands]);
  return (
    <div
      ref={glass}
      className={css.glass}
      style={{ inlineSize: GLASS.width, blockSize: GLASS.height }}
      aria-hidden="true"
    >
      <TdBoard store={store} view={view} picture={picture} hover={null} pick="gun" small />
      <div className={css.glassSide}>
        <small>Wave</small>
        <b>{wave}</b>
        {left && <b className={css.glassTime}>{left}</b>}
        <span className={css.cash}>{money(cash)}</span>
        <span className={css.mint}>
          <Gem />
          {lives}
        </span>
        <i data-on={me?.ready || undefined}>{me?.ready ? "Ready" : "Tab · map"}</i>
      </div>
    </div>
  );
}
