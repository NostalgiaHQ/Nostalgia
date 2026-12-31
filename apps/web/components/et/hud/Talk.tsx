"use client";

// What people say and call, above the fireteam, and the box one types in. Emoticons are pictures of the mode's own set, as
// in every game's chat; the words of a call out of the voice menu stay as they are.
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import type { TalkView } from "@/lib/et/hud/view";
import { EmoteText } from "../../game/emotes/EmoteText";
import { SignIcon } from "../Signs";
import css from "./Lines.module.scss";
import { type Saying, SayBox } from "./SayBox";
import { Who } from "./Who";

interface Props {
  parts: Pick<HudParts, "talk">;
  emotes: EmoteMode | null;
  /** The box is open: what is in it. */
  saying: Saying | null;
}
export function Talk({ parts, emotes, saying }: Props) {
  const lines = useSource(parts.talk);
  return (
    <div className={css.talk}>
      <ol className={css.log} role="log" aria-label="Chat">
        {lines.map((line) => (
          <Line key={line.key} line={line} emotes={line.voice ? null : emotes} />
        ))}
      </ol>
      {saying && <SayBox saying={saying} emotes={emotes} />}
    </div>
  );
}

/** Who hears it, where that is not the own side. */
const TO = { all: "to all", side: "", fireteam: "to the fireteam" } as const;

const Line = ({ line: { from, to, text, sign, square }, emotes }: { line: TalkView; emotes: EmoteMode | null }) => (
  <li>
    <SignIcon sign={sign} size={16} />
    {from && <Who who={from} />}
    {(square || TO[to]) && <small>{[square?.replace(" ", ""), TO[to]].filter(Boolean).join(", ")}</small>}
    <span>
      <EmoteText text={text} emotes={emotes} />
    </span>
  </li>
);
