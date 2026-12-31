"use client";

// Day of Defeat's menus in our look: the side, with the map and its briefing; the class, with what each carries and
// which are full; and the calls to one's own side. Their keys are lib/game/dod/keys'; each row can be clicked too.
import { type ReactNode, useEffect, useState } from "react";
import type { FrontLink } from "@/lib/game/dod/attach";
import { killsBriefing } from "@/lib/game/dod/briefing";
import { SIDE_NAMES } from "@/lib/game/dod/board";
import { type ClassPicker, otherSide, TEAM } from "@/lib/game/dod/classes";
import type { FrontMenu } from "@/lib/game/dod/keys";
import { mapTitle } from "@/lib/game/dod/overview";
import { headcount, playing } from "@/lib/game/dod/state";
import { VOICE_MENUS, type VoiceMenu } from "@/lib/game/dod/voices";
import { weaponPicture } from "@/lib/game/dod/weapons";
import { useStore } from "@/lib/game/match/useMatch";
import { WeaponMark } from "./FrontFeed";
import { MapSheet, type Sheet } from "./FrontMap";
import { SignIcon, type SignName } from "./signs";
import css from "./Front.module.scss";

type Pick = (key: number) => void;

function Pane({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={css.pane} data-wide={wide || undefined} aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

const men = (count: number) => (count === 0 ? "nobody" : count === 1 ? "1 man" : `${count} men`);

type TeamProps = { link: FrontLink; map: string; sheet: Sheet | undefined; pick: Pick };

function TeamMenu({ link, map, sheet, pick }: TeamProps) {
  const allies = useStore(link.front, (f) => headcount(f, TEAM.allies));
  const axis = useStore(link.front, (f) => headcount(f, TEAM.axis));
  const watching = useStore(link.front, (f) => headcount(f, TEAM.spectators));
  const british = useStore(link.front, (f) => f.british);
  const own = useStore(link.front, (f) => f.numbers.team);
  const smaller = allies === axis ? null : allies < axis ? TEAM.allies : TEAM.axis;
  const rows: { key: number; sign: SignName | null; tone?: string; name: string; text: string; on: boolean }[] = [
    {
      key: 1,
      sign: "star",
      tone: css.allies,
      name: british ? "British" : SIDE_NAMES[1],
      text: men(allies),
      on: own === TEAM.allies,
    },
    { key: 2, sign: "bar", tone: css.axis, name: SIDE_NAMES[2], text: men(axis), on: own === TEAM.axis },
    {
      key: 3,
      sign: "flag",
      tone: css.nobody,
      name: "Even the sides",
      text: smaller ? `puts you with the ${SIDE_NAMES[smaller]}` : "puts you with the side behind",
      on: false,
    },
    { key: 4, sign: null, name: "Watch", text: men(watching), on: own === TEAM.spectators },
  ];
  const killLimit = useStore(link.front, (f) => f.killLimit);
  const briefing = killLimit === null ? link.briefing(map) : killsBriefing(killLimit);
  return (
    <Pane title={`${mapTitle(map)}: choose your side`}>
      <div className={css.paneCols}>
        <div className={css.picks}>
          {rows.map(({ key, sign, tone, name, text, on }) => (
            <button key={key} type="button" className={css.pick} data-on={on || undefined} onClick={() => pick(key)}>
              <kbd>{key}</kbd>
              <span className={`${css.pickSign} ${tone ?? ""}`}>{sign && <SignIcon sign={sign} />}</span>
              <b>{name}</b>
              <span>{text}</span>
            </button>
          ))}
        </div>
        <div className={css.paneSide}>
          {sheet && (
            <div className={css.paneMap} data-paper={sheet.placement ? "" : undefined} role="img" aria-label="Map">
              <MapSheet link={link} sheet={sheet} map={map} people={false} />
            </div>
          )}
          {briefing && <p className={css.briefing}>{briefing}</p>}
        </div>
      </div>
    </Pane>
  );
}

/** The game's pictures of its classes, where they aren't named for the command. */
const CLASS_PICTURES: Readonly<Record<string, string>> = {
  cls_pschreck: "cls_panzerschreck",
  cls_fg42_s: "cls_fg42s",
};

function ClassPicture({ link, command }: { link: FrontLink; command: string }) {
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    let live = true;
    setUrl(undefined);
    void link.image(`dod/gfx/vgui/clsImages/${CLASS_PICTURES[command] ?? command}.tga`).then((found) => {
      if (live) setUrl(found);
    });
    return () => {
      live = false;
    };
  }, [link, command]);
  return <div className={css.classPicture}>{url && <img src={url} alt="" />}</div>;
}

function ClassMenu({
  link,
  picker,
  pick,
  random,
}: {
  link: FrontLink;
  picker: ClassPicker;
  pick: Pick;
  random: () => void;
}) {
  const front = useStore(link.front, (f) => f);
  const own = front.numbers.team === picker.side ? front.numbers.playerClass : 0;
  const [seen, setSeen] = useState<number | null>(null);
  const shown =
    picker.choices.find(({ id }) => id === (seen ?? own)) ??
    picker.choices.find(({ shut }) => !shut) ??
    picker.choices[0]!;
  const side = picker.side === TEAM.allies && front.british ? "British" : SIDE_NAMES[picker.side];
  return (
    <Pane title={`${side}: choose your class`} wide>
      <div className={css.paneCols}>
        <div className={css.picks}>
          {picker.choices.map(({ id, key, name, weapon, weaponId, shut }) => {
            const count = playing(front, picker.side, id);
            return (
              <button
                key={id}
                type="button"
                className={css.pick}
                data-on={id === own || undefined}
                aria-disabled={shut !== null}
                onClick={() => pick(key)}
                onPointerEnter={() => setSeen(id)}
                onFocus={() => setSeen(id)}
              >
                <kbd>{key % 10}</kbd>
                <span className={css.pickName}>
                  <b>{name}</b>
                  <small>{weapon}</small>
                </span>
                <span className={css.pickWeapon}>
                  <WeaponMark picture={weaponPicture(weaponId) ?? "world"} pictures={link} />
                </span>
                <span className={css.pickCount}>
                  {shut === "off" ? "off" : shut === "full" ? "full" : count > 0 ? `${count} in it` : ""}
                </span>
              </button>
            );
          })}
        </div>
        <div className={css.paneSide} aria-live="polite">
          <ClassPicture link={link} command={shown.command} />
          <h3>
            {shown.name}, {shown.weapon}
          </h3>
          <p>{shown.about}</p>
          <p>Also carries: {shown.also}.</p>
          <p className={css.paneKeys}>
            <button type="button" className={css.quiet} onClick={random}>
              <kbd>R</kbd> Any class
            </button>
            <span>
              <kbd>.</kbd> Join the {SIDE_NAMES[otherSide(picker.side)]} instead
            </span>
          </p>
        </div>
      </div>
    </Pane>
  );
}

function VoiceCalls({ menu, pick }: { menu: VoiceMenu; pick: Pick }) {
  const { title, calls } = VOICE_MENUS[menu];
  return (
    <section className={css.calls} aria-label={title}>
      <b>{title}</b>
      {calls.map(({ command, text }, i) => (
        <button key={command} type="button" onClick={() => pick(i + 1)}>
          <kbd>{i + 1}</kbd> {text}
        </button>
      ))}
    </section>
  );
}

type Props = {
  link: FrontLink;
  menu: FrontMenu;
  map: string;
  /** The map from above, beside the sides. */
  sheet: Sheet | undefined;
  pick: Pick;
  random: () => void;
};

export function FrontMenuView({ link, menu, map, sheet, pick, random }: Props) {
  switch (menu.kind) {
    case "team":
      return <TeamMenu link={link} map={map} sheet={sheet} pick={pick} />;
    case "class":
      return <ClassMenu link={link} picker={menu.picker} pick={pick} random={random} />;
    case "voice":
      return <VoiceCalls menu={menu.menu} pick={pick} />;
  }
}
