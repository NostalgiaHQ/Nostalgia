// What people say at the end of a match, the box one answers in, and what opens it.
import type { CSSProperties, ReactNode } from "react";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import type { Audience, TalkView } from "@/lib/et/hud/view";
import { lastTalk } from "@/lib/et/menus/tables";
import { EmoteText } from "../../game/emotes/EmoteText";
import { PAGE_KEYS } from "@/lib/et/keys";
import { KeyAt } from "../Key";
import css from "./EndTalk.module.scss";
import { InSide } from "./pieces";

interface Props {
  talk: readonly TalkView[];
  /** How many lines of text there is room for (lib/et/menus/tables.ts). */
  lines: number;
  emotes: EmoteMode | null;
  onSay: (to: Audience) => void;
  onVoice: () => void;
  /** The open box. */
  children?: ReactNode;
}
const TO: Readonly<Record<Audience, string>> = { all: "", side: "to your side", fireteam: "to the fireteam" };

export const EndTalk = ({ talk, lines, emotes, onSay, onVoice, children }: Props) => (
  <section className={css.talk} aria-label="Chat">
    <div>
      <ol role="log" style={{ "--lines": lines } as CSSProperties} data-one={lines === 1 || undefined}>
        {lastTalk(talk, lines).map(({ key, from, to, text, voice }) => (
          <li key={key}>
            {from && <InSide side={from.side}>{from.you ? "You" : from.name}</InSide>}
            {TO[to] && <small>{TO[to]}</small>}
            <span>
              <EmoteText text={text} emotes={voice ? null : emotes} />
            </span>
          </li>
        ))}
      </ol>
      {children}
    </div>
    {!children && (
      <p>
        <button type="button" onClick={() => onSay("all")}>
          <KeyAt at={PAGE_KEYS.sayAll} mute />
          To all
        </button>
        <button type="button" onClick={() => onSay("side")}>
          <KeyAt at={PAGE_KEYS.saySide} mute />
          Your side
        </button>
        <button type="button" onClick={onVoice}>
          <KeyAt at={PAGE_KEYS.voice} mute />
          Voice
        </button>
      </p>
    )}
  </section>
);
