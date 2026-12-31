"use client";

// The end of a match: who won, the numbers of both sides, one player's own at the right, the best in each field, what
// people say, and when the next map comes. Where there is no room for all, three buttons change between the parts. F3 says
// that one is ready; the keys that open the box to type in and the voice menu are EndMenu.tsx's.
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import { asClock } from "@/lib/et/hud/clock";
import type { Audience, EndView, TalkView } from "@/lib/et/hud/view";
import type { Room } from "@/lib/et/menus/size";
import { END_PARTS, type EndPart, factsOf, isCrowded, talkRoom } from "@/lib/et/menus/tables";
import { Digits } from "../Digits";
import { Key } from "../Key";
import { SideIcon, SignIcon } from "../Signs";
import css from "./End.module.scss";
import { EndBest } from "./EndBest";
import { EndPerson } from "./EndPerson";
import { EndTables } from "./EndTables";
import { EndTalk } from "./EndTalk";
import { Menu } from "./Menu";
import { Choices, Go, InSide, Pick } from "./pieces";
import { Numbers } from "./tables";
import { useMenuKeys } from "./useMenuKeys";

export interface EndProps {
  view: EndView;
  /** All that was said (allTalk in lib/et/hud/talk.ts): the last lines show. */
  talk: readonly TalkView[];
  emotes: EmoteMode | null;
  /** The part that shows first where they take turns. */
  start?: EndPart;
  /** Shows somebody else's numbers in place of one's own; null: one's own. */
  onLook: (client: number | null) => void;
  onReady: () => void;
  /** Open the box to type in, and the voice menu. */
  onSay: (to: Audience) => void;
  onVoice: () => void;
  /** The box one types in, while it is open. */
  children?: ReactNode;
}

export function End(props: EndProps) {
  const { view, onReady } = props;
  const { ready } = view;
  useMenuKeys((key) => {
    if (key !== "F3") return false;
    if (!ready.you) onReady();
    return true;
  });
  return (
    <Menu label="The end of the match" dialog="still">
      {(room) => <Parts {...props} room={room} />}
    </Menu>
  );
}

function Parts({
  view,
  talk,
  emotes,
  start = "all",
  onLook,
  onReady,
  onSay,
  onVoice,
  children,
  room,
}: EndProps & { room: Room }) {
  const [part, setPart] = useState<EndPart>(start);
  const page = useRef<HTMLDivElement>(null);
  const { sides, person, awards } = view;
  const crowded = isCrowded(sides);
  const wide = room === "wide";
  const shows = (one: EndPart) => wide || part === one;
  const you = sides.flatMap(({ rows }) => rows).find((row) => row.you) ?? null;
  const own = person !== null && person.client === you?.client;
  const said = (
    <EndTalk talk={talk} lines={talkRoom(room, part, crowded)} emotes={emotes} onSay={onSay} onVoice={onVoice}>
      {children}
    </EndTalk>
  );
  // What was pressed may be gone with its part of the page: the focus goes to what shows now.
  const looked = person?.client;
  useEffect(() => {
    if (document.activeElement !== document.body) return;
    page.current?.querySelector<HTMLElement>("[aria-pressed='true']")?.focus({ preventScroll: true });
  }, [part, looked]);
  return (
    <div ref={page} className={css.end} data-crowded={crowded || undefined}>
      <Won view={view} />
      <After view={view} plays={you !== null} onReady={onReady} />
      {!wide && <Tabs part={part} person={own || !person ? "You" : person.name} onPart={setPart} />}
      {shows("all") && (
        <div className={css.main}>
          <EndTables
            sides={sides}
            looked={person?.client ?? null}
            crowded={crowded}
            wide={wide}
            onLook={(client) => {
              onLook(client === person?.client || client === you?.client ? null : client);
              if (!wide) setPart("own");
            }}
          />
          {room === "middle" && !crowded && person && (
            <Numbers cls={person.cls} name={own ? null : person.name} facts={factsOf(person)} />
          )}
          {wide && said}
        </div>
      )}
      {shows("own") && person && <EndPerson person={person} own={own} onBack={own ? null : () => onLook(null)} />}
      {shows("best") && <EndBest awards={awards} room={wide ? 146 : 220} title={wide} />}
      {!wide && said}
    </div>
  );
}

/** Who won, and what ended it. */
function Won({ view: { winner, title, said, played } }: { view: EndView }) {
  return (
    <header className={css.won}>
      {winner && winner !== "nobody" ? (
        <InSide side={winner}>
          <SideIcon side={winner} size={60} />
        </InSide>
      ) : (
        (["allies", "axis"] as const).map((side) => (
          <InSide key={side} side={side}>
            <SideIcon side={side} size={44} />
          </InSide>
        ))
      )}
      <div>
        <h2>{title}</h2>
        <p>{said || (played !== null && `After ${asClock(played)}.`)}</p>
      </div>
    </header>
  );
}

function After({ view: { nextIn, ready }, plays, onReady }: { view: EndView; plays: boolean; onReady: () => void }) {
  return (
    <div className={css.after}>
      {nextIn !== null && (
        <p>
          <small>Next map in</small>
          <b>
            <Digits of={asClock(nextIn)} />
          </b>
        </p>
      )}
      {plays && (
        <Go className={css.go} onClick={ready.you ? undefined : onReady} aria-disabled={ready.you || undefined}>
          {ready.you && <SignIcon sign="tick" size={20} />}
          {ready.you ? "You are ready" : "Ready"}
          {!ready.you && <Key mute>F3</Key>}
        </Go>
      )}
      {ready.of > 0 && (
        <p className={css.count} role="status">
          <b>{ready.yes}</b> of {ready.of} ready
        </p>
      )}
    </div>
  );
}

function Tabs({ part, person, onPart }: { part: EndPart; person: string; onPart: (part: EndPart) => void }) {
  const names: Readonly<Record<EndPart, string>> = { all: "Players", own: person, best: "The best" };
  return (
    <Choices label="What to show" className={css.tabs}>
      {END_PARTS.map((one) => (
        <Pick key={one} on={part === one} stops={part === one} onPick={() => onPart(one)} className={css.tab}>
          {names[one]}
        </Pick>
      ))}
    </Choices>
  );
}
