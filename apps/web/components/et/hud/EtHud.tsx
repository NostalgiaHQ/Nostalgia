"use client";

// Our HUD over Enemy Territory, in place of the game's own (design/enemy-territory.html, B Corners in brass): the round map
// at the top left, the match's time at the top middle, the player with their fireteam at the lower left, the weapon at the
// lower right, and nothing behind them but a soft shade. It reads the match through `hud` (lib/et/hud/link.ts); each part
// draws again only when something in it is another, and what moves with every picture is written past React (useLive.ts).
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef } from "react";
import type { Hud } from "@/lib/et/hud/link";
import { hearerOf, hearersFor } from "@/lib/et/hud/saying";
import { derived } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import { useChatBox } from "../../game/overlay/useChatBox";
import { Arms } from "./Arms";
import { Ask } from "./Ask";
import { Crosshair } from "./Crosshair";
import { Down } from "./Down";
import css from "./EtHud.module.scss";
import { Fireteam } from "./Fireteam";
import { Fps } from "./Fps";
import { Kills, News } from "./Lines";
import { Own } from "./Own";
import { Radar } from "./Radar";
import { Sights } from "./Sights";
import { Talk } from "./Talk";
import { Top } from "./Top";
import { Under } from "./Under";
import { useHudKeys } from "./useHudKeys";
import { useStage } from "./useStage";
import { WorldMarks } from "./WorldMarks";

export interface EtHudProps {
  hud: Hud;
  /** A menu covers the game: the HUD hides, hears no keys, and what was being typed goes. */
  covered?: boolean;
  /** The set of emoticons the chat shows as pictures; null: they stay as they are typed. */
  emotes: EmoteMode | null;
  /** The page's round buttons are in the top right corner, so the kills start under them. */
  corner?: boolean;
  /** Frames in the last second for the FPS counter; null while it is off. */
  fps?: number | null;
  /** The player holds the key that gives up (SessionView.givingUp). */
  givingUp?: boolean;
  /** The chat box has the keyboard, or gives it back. */
  onTyping?: (typing: boolean) => void;
  /** The chat box has shut: the game may have the mouse again. */
  onResume?: () => void;
  /** Lists beside the crosshair (the voice menu, the fireteam's), over the HUD. */
  children?: ReactNode;
}
const nothing = () => {};

export function EtHud({
  hud,
  covered = false,
  emotes,
  corner = false,
  fps = null,
  givingUp = false,
  onTyping = nothing,
  onResume = nothing,
  children,
}: EtHudProps) {
  const { parts } = hud;
  const root = useRef<HTMLDivElement>(null);
  const stage = useStage(root);
  /** The picture's size in the HUD's own pixels. */
  const [wide, high] = [Math.round(stage.width / stage.scale), Math.round(stage.height / stage.scale)];
  const down = useSource(parts.down);
  const kind = useSource(parts.crosshair).kind;
  // Only the player's own work takes the crosshair away: at something that breaks they still aim.
  const works = useSource(useMemo(() => derived(parts.prompt, (prompt) => prompt?.shows === "ring"), [parts]));
  const asks = useSource(parts.ask) !== null;

  const plays = useSource(parts.watch) === null;
  const team = useSource(parts.fireteam) !== null;
  const hearers = useMemo(() => hearersFor(plays, team), [plays, team]);
  const say = useCallback((order: string) => hud.send([order]), [hud]);
  const chat = useChatBox(say, covered, onResume, emotes, hearers);
  const typing = chat.chat !== null;
  useEffect(() => onTyping(typing), [typing, onTyping]);
  useHudKeys(
    hud,
    !covered,
    chat,
    useCallback((code: string) => hearerOf(code, hearers), [hearers]),
  );

  const cross = (kind === "cross" || kind === "mortar") && !works && !down;
  return (
    <div
      ref={root}
      className={css.hud}
      style={{ "--k": stage.scale, "--wide": `${wide}px`, "--high": `${high}px` } as CSSProperties}
      data-corner={corner || undefined}
      data-asks={asks || undefined}
      hidden={covered}
    >
      <div className={css.shade} />
      {down && <div className={css.hurt} />}
      <Sights parts={parts} stage={stage} />
      {!down && !works && <WorldMarks parts={parts} stage={stage} />}
      <div className={css.all}>
        {cross && <Crosshair parts={parts} />}
        {!down && <Under parts={parts} />}
        {down && <Down down={down} givingUp={givingUp} />}
      </div>
      <div className={css.corner}>
        <Radar hud={hud} scale={stage.scale} />
        <News parts={parts} />
        {fps !== null && <Fps fps={fps} />}
      </div>
      <Top parts={parts} />
      <div className={css.feed}>
        <Kills parts={parts} wide={wide} />
      </div>
      <div className={css.left}>
        <div className={css.lines}>
          <Ask parts={parts} />
          <Talk parts={parts} emotes={emotes} saying={chat.chat && { box: chat.chat, onText: chat.type }} />
        </div>
        <Fireteam parts={parts} />
        <div className={css.own} data-away={down ? true : undefined}>
          <Own parts={parts} />
        </div>
      </div>
      {!down && (
        <div className={css.arms}>
          <Arms parts={parts} />
        </div>
      )}
      {children}
    </div>
  );
}
