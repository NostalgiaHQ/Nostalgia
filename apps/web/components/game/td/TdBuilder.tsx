"use client";

// Tower Defence's building, with the tablet in hand (design/tower-defence.html): the list of turrets with their facts (B3),
// the panel about the one looked at (T2), the square and its reach on the ground, the tablet's live glass (H1) and, when it
// is brought up, the map from above (M1).
import type { RadarPicture } from "@nostalgia/protocol/radar";
import {
  TURRET_KINDS,
  TURRETS,
  turretDamage,
  turretHealth,
  type TurretKind,
  turretRange,
  turretRefund,
  UPGRADES,
} from "@nostalgia/protocol/towerDefence";
import type { CSSProperties } from "react";
import type { MatchLink } from "@/lib/game/match/attach";
import type { MatchStore } from "@/lib/game/match/store";
import { useMatch } from "@/lib/game/match/useMatch";
import { damageASecond, mostTurrets, short, turretOn, upgradeCost, whyNot } from "@/lib/game/td/build";
import { SQUARE, type TdTurret } from "@/lib/game/td/feed";
import { countdown } from "@/lib/game/td/road";
import { ClockIcon, Face, Gem, money, useNow } from "./parts";
import css from "./Td.module.scss";
import { TdBoard } from "./TdBoard";
import { TdGround } from "./TdGround";
import { TdTablet } from "./TdTablet";
import type { TdBuild } from "./useTdBuild";

type Link = Pick<MatchLink, "store" | "view" | "hands" | "command" | "model" | "image" | "hud">;
type Props = { link: Link; build: TdBuild; picture: RadarPicture | undefined };

const FACTS: Record<TurretKind, string> = {
  gun: `${damageASecond("gun")} a second, reach ${TURRETS.gun.range}`,
  cannon: `${damageASecond("cannon")} a second, hits groups`,
  frost: "Slows by a third",
  coil: `${damageASecond("coil")} a second, jumps to ${TURRETS.coil.jumps} more`,
  rail: `${TURRETS.rail.damage} to all in a line`,
  flamer: `Burns all near it, reach ${TURRETS.flamer.range}`,
};

/** A turret of the list: a button, for the pointer on the map. */
function Choice({ link, build, kind, at }: { link: Link; build: TdBuild; kind: TurretKind; at: number }) {
  const cash = useMatch(link.store, (s) => s.hud.money);
  const { name, cost } = TURRETS[kind];
  const pick = () => {
    build.step({ pick: at });
    link.command(`td_pick ${at}`);
  };
  return (
    <button
      type="button"
      data-td-button=""
      className={css.choice}
      aria-pressed={build.pick === kind}
      data-short={short(cash, cost) > 0 || undefined}
      tabIndex={-1}
      onClick={pick}
    >
      <kbd>{at + 1}</kbd>
      <Face kind={kind} pictures={link} size={42} />
      <span>
        {name}
        <small>{FACTS[kind]}</small>
      </span>
      <b className={css.cash}>{money(cost)}</b>
    </button>
  );
}

function Choices({ link, build }: { link: Link; build: TdBuild }) {
  const count = useMatch(link.store, (s) => s.td?.rules.turrets ?? 0);
  return TURRET_KINDS.slice(0, count).map((kind, at) => (
    <Choice key={kind} link={link} build={build} kind={kind} at={at} />
  ));
}

/** What a click, or E at a turret we look at, does here; or why it does nothing. */
function Say({ link, build }: { link: Link; build: TdBuild }) {
  const td = useMatch(link.store, (s) => s.td);
  const cash = useMatch(link.store, (s) => s.hud.money);
  if (!td) return null;
  const turret = build.target ? turretOn(td, build.target) : undefined;
  const [cost, does] = turret
    ? [upgradeCost(turret), build.screen ? "Click upgrades it" : "E upgrades it"]
    : [TURRETS[build.pick].cost, "Click builds it"];
  const no = turret ? (cost === null ? "The highest level" : null) : whyNot(td, build.target);
  if (!build.target)
    return (
      <>
        {td.plan?.squares.includes(SQUARE.place) ? "Point at a place beside the way." : "Point at a square of the way."}
      </>
    );
  if (no) return <span className={css.bad}>{no}.</span>;
  const missing = short(cash, cost!);
  if (missing) return <span className={css.bad}>You need {money(missing)} more.</span>;
  return (
    <>
      {does} for <b className={css.cash}>{money(cost!)}</b>.
    </>
  );
}

function Ready({ link }: { link: Link }) {
  const ready = useMatch(link.store, (s) => s.td?.me.ready === true);
  return (
    <button
      type="button"
      data-td-button=""
      className={css.ready}
      aria-pressed={ready}
      tabIndex={-1}
      onClick={() => link.command("td_ready")}
    >
      <kbd>R</kbd>
      {ready ? "Ready. Waiting for the wave" : "Ready for the wave"}
    </button>
  );
}

function Side({ link, build }: { link: Link; build: TdBuild }) {
  const cash = useMatch(link.store, (s) => s.hud.money);
  const count = useMatch(link.store, (s) => s.td?.turrets.length ?? 0);
  const most = useMatch(link.store, (s) => (s.td ? mostTurrets(s.td) : 0));
  return (
    <aside className={css.side} aria-label="Build a turret">
      <header>
        <span>Build a turret</span>
        <b className={css.cash}>{money(cash)}</b>
      </header>
      <Choices link={link} build={build} />
      <p>
        <Say link={link} build={build} />
      </p>
      <Ready link={link} />
      <footer>
        <span>
          <kbd>Tab</kbd> map
        </span>
        <span>
          <kbd>N</kbd> put away
        </span>
        <span>
          {count}/{most}
        </span>
      </footer>
    </aside>
  );
}

type Fact = { name: string; now: number; next: number | null; most: number };
const round = (n: number) => (n < 20 ? Math.round(n * 10) / 10 : Math.round(n)).toLocaleString("en-US");

/** The facts of a turret, and in green what the next level adds. Bars grow by the level's own steps, not by the numbers. */
function factsOf({ kind, level }: TdTurret): Fact[] {
  const next = level < UPGRADES.levels ? level + 1 : null;
  return [
    { name: "Damage", of: turretDamage },
    { name: "Health", of: turretHealth },
    { name: "Reach", of: turretRange },
  ].map(({ name, of }) => ({
    name,
    now: of(kind, level),
    next: next && of(kind, next),
    most: of(kind, UPGRADES.levels),
  }));
}

function Deck({ link, turret }: { link: Link; turret: TdTurret }) {
  const cash = useMatch(link.store, (s) => s.hud.money);
  const { kind, level, mine } = turret;
  const cost = upgradeCost(turret);
  const part = (value: number, most: number) => `${Math.round(Math.sqrt(value / most) * 100)}%`;
  return (
    <section className={css.deck} aria-label={`${TURRETS[kind].name}, level ${level}`}>
      <Face kind={kind} level={level} pictures={link} size={84} />
      <div>
        <header>
          <span>
            {TURRETS[kind].name}
            {level >= UPGRADES.rampart && " rampart"}, level {level}
          </span>
          <span className={css.pips} aria-hidden="true">
            {Array.from({ length: UPGRADES.levels }, (_, i) => (
              <i key={i} data-on={i < level || undefined} data-next={i === level || undefined} />
            ))}
          </span>
        </header>
        <dl>
          {factsOf(turret).map(({ name, now, next, most }) => (
            <div key={name}>
              <dt>{name}</dt>
              <span
                className={css.bar}
                style={{ "--now": part(now, most), "--next": part(next ?? now, most) } as CSSProperties}
              />
              <dd>
                {round(now)} {next !== null && <b className={css.mint}>+{round(next - now)}</b>}
              </dd>
            </div>
          ))}
        </dl>
        <footer>
          {cost === null ? (
            <span>The highest level</span>
          ) : (
            <span data-short={short(cash, cost) > 0 || undefined}>
              <kbd>E</kbd> Upgrade <b className={css.cash}>{money(cost)}</b>
            </span>
          )}
          {mine && (
            <span>
              <kbd>X</kbd> Sell <b className={css.cash}>{money(turretRefund(kind, level))}</b>
            </span>
          )}
        </footer>
      </div>
    </section>
  );
}

/** The map from above with its rail. Without the game holding the mouse, the page's own pointer works on it as well. */
function Above({ link, build, picture }: Props) {
  const { store, view } = link;
  const wave = useMatch(store, (s) => s.td?.wave ?? 0);
  const lives = useMatch(store, (s) => s.td?.lives ?? 0);
  const cash = useMatch(store, (s) => s.hud.money);
  const endsAt = useMatch(store, (s) => s.td?.me.endsAt ?? null);
  const turret = useTarget(store, build);
  const puddles = useMatch(store, (s) => (s.td?.puddles.length ?? 0) > 0);
  const left = countdown(endsAt, useNow(250));
  return (
    <section className={css.above} data-td-above="" aria-label="The map from above">
      <TdBoard
        store={store}
        view={view}
        picture={picture}
        hover={build.target}
        pick={build.pick}
        handle={build.board}
        onPoint={build.point}
        onPress={build.press}
      />
      <aside className={css.rail}>
        <header>
          <span>Wave {wave}</span>
          <span className={css.railTime}>
            <ClockIcon />
            {left ?? "0:00"}
          </span>
        </header>
        <header>
          <span className={css.mint}>
            <Gem />
            {lives}
          </span>
          <b className={css.cash}>{money(cash)}</b>
        </header>
        <Choices link={link} build={build} />
        <p>
          <Say link={link} build={build} />
        </p>
        {turret && (
          <p className={css.railTurret}>
            {TURRETS[turret.kind].name}, level {turret.level}
            {turret.mine && (
              <span>
                <kbd>X</kbd> Sell <b className={css.cash}>{money(turretRefund(turret.kind, turret.level))}</b>
              </span>
            )}
          </p>
        )}
        <ul className={css.legend}>
          <li data-of="way">The creatures’ way</li>
          {puddles && <li data-of="puddle">Puddle: nothing stands in it</li>}
        </ul>
        <Ready link={link} />
        <p>
          <kbd>Tab</kbd> or right click: back
        </p>
      </aside>
      <div ref={build.pointer} className={css.pointer} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M2 2l7.5 19 2.8-8 8-2.8z" />
        </svg>
      </div>
    </section>
  );
}

const useTarget = (store: MatchStore, { target }: TdBuild) =>
  useMatch(store, (s) => (s.td && target ? turretOn(s.td, target) : undefined));

export function TdBuilder({ link, build, picture }: Props) {
  const { store, view, hands } = link;
  const turret = useTarget(store, build);
  if (!build.tool)
    return build.building ? (
      <div className={css.prompt}>
        <kbd>N</kbd> Build turrets
      </div>
    ) : null;
  if (build.screen) return <Above link={link} build={build} picture={picture} />;
  return (
    <>
      {view && hands && build.target && (
        <TdGround store={store} view={view} hands={hands} target={build.target} pick={build.pick} />
      )}
      {hands && <TdTablet store={store} view={view} hands={hands} picture={picture} />}
      <Side link={link} build={build} />
      {turret && <Deck link={link} turret={turret} />}
    </>
  );
}
