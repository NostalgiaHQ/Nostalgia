"use client";

// A question to the player: a vote, an invitation. It comes as a line from the left edge, above what is said, and goes when
// its time is up. F1 says yes and F2 no (useHudKeys.ts). What came of one stands in the same place, without keys.
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import type { AskView } from "@/lib/et/hud/view";
import { SignIcon } from "../Signs";
import { ANSWER_KEYS, KeyAt } from "../Key";
import css from "./Lines.module.scss";

export function Ask({ parts }: { parts: Pick<HudParts, "ask"> }) {
  const ask = useSource(parts.ask);
  if (!ask) return null;
  const { text, sign, answers, votes } = ask;
  const news = !answers && !votes;
  return (
    <div className={css.ask} data-news={news || undefined} role="status">
      <p>
        {news && <SignIcon sign={sign} size={17} />}
        <span>
          {text.map(({ text: words, strong, side }, i) =>
            strong ? (
              <b key={i} data-side={side ?? undefined}>
                {words}
              </b>
            ) : (
              words
            ),
          )}
        </span>
      </p>
      {!news && <Answers ask={ask} />}
    </div>
  );
}

function Answers({ ask: { answers, votes, said, left } }: { ask: AskView }) {
  const counted = (which: "yes" | "no") => votes && <b>{votes[which]}</b>;
  const words = (which: "yes" | "no") => (votes ? { yes: "Yes ", no: "No " } : answers!)[which];
  return (
    <p className={css.answers}>
      {(["yes", "no"] as const).map((which) => (
        <Answer key={which} press={said === null && answers ? ANSWER_KEYS[which] : null} said={said === which}>
          {words(which)}
          {counted(which)}
        </Answer>
      ))}
      {left !== null && <i>{left} s</i>}
    </p>
  );
}

const Answer = ({ press, said, children }: { press: string | null; said: boolean; children: React.ReactNode }) => (
  <>
    {press && <KeyAt at={press} filled />}
    <em data-said={said || undefined}>{children}</em>
  </>
);
