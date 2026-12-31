// A game's page while no game shows: the server over its mode's picture with one card, which turns from the password into
// the game's own setup, then into the wait, and says at last why a game ended.
import { type ReactNode, useRef } from "react";
import type { ScreenServer, GameView } from "@/lib/shared/screen";
import type { Now } from "@/lib/shared/places";
import type { Brand } from "../game/Brand";
import { LogoIcon } from "../Icons";
import { PasswordForm } from "../join/PasswordForm";
import type { useServerPassword } from "../join/useServerPassword";
import { JoinCard } from "./JoinCard";
import css from "./Page.module.scss";
import { useLostFocus } from "./useLostFocus";

export type Exit = { href: string; label: string };

export type GameSceneProps = {
  /** The game's name. */
  game: string;
  server: ScreenServer;
  /** The map's name, as well as the page knows it. */
  map: string;
  /** The mode's picture, or null for one that isn't painted: the scene then has the mode's colours. */
  picture: string | null;
  exit: Exit;
  /** Whose page this is, where it isn't Nostalgia's own. */
  brand?: Brand;
  /** What the page knows of the game: useGameScreen.ts. */
  screen: ReturnType<typeof useServerPassword> & {
    session: object | null;
    view: GameView;
    now: Now;
    setup: { name: string };
    leave: () => void;
  };
  /** What there is to read about the game, before the way back. */
  links: ReactNode;
  /** The game's own card before Play. None where the player has chosen before. */
  children?: ReactNode;
};

export function GameScene({ game, server, map, picture, exit, brand, screen, links, children }: GameSceneProps) {
  const { session, view, ask, now } = screen;
  const ended = view.step === "ended";
  return (
    <div className={css.scene}>
      <div className={css.wall}>{picture && <img src={picture} alt="" />}</div>
      <header className={css.top}>
        <span className={css.brand}>
          {brand?.mark ?? <LogoIcon />}
          {brand?.name ?? "Nostalgia"}
        </span>
        <nav className={css.links}>
          {links}
          {!session && (
            <a className={css.link} href={exit.href} aria-label={exit.label}>
              {brand ? (
                <>
                  Back<span className={css.wide}>&nbsp;to {brand.name}</span>
                </>
              ) : (
                exit.label
              )}
            </a>
          )}
        </nav>
      </header>
      <div className={css.hero}>
        <p className={css.status} data-live={!ended || undefined}>
          {session && !ended ? `Joining as ${screen.setup.name}` : `${game}, ${server.modeName}`}
        </p>
        <h1>{server.name}</h1>
        <dl>
          <div>
            <dt>Map</dt>
            <dd>{map}</dd>
          </div>
          <div>
            <dt>Players</dt>
            <dd>
              {now.players} of {server.slots}
            </dd>
          </div>
        </dl>
      </div>
      {ask.kind === "asking" ? (
        <section className={css.card} aria-label={`Join ${server.name}`}>
          <PasswordForm
            ask={ask}
            onSubmit={screen.submit}
            back={
              <a className={css.button} href={exit.href}>
                Back
              </a>
            }
            join={`${css.main} ${css.enter}`}
            button={css.button ?? ""}
          />
        </section>
      ) : ask.kind !== "open" ? null : !session ? (
        children
      ) : ended ? (
        <EndedCard view={view} exit={exit} />
      ) : (
        <JoinCard view={view} server={server.name} map={map} onCancel={screen.leave} />
      )}
    </div>
  );
}

/** Something to read about the game, in the page's header. */
export const ReadLink = ({ onRead, children }: { onRead: () => void; children: ReactNode }) => (
  <button type="button" className={css.link} onClick={onRead}>
    {children}
  </button>
);

function EndedCard({ view: { played, reason }, exit }: { view: GameView; exit: Exit }) {
  const title = useRef<HTMLHeadingElement>(null);
  useLostFocus(title);
  return (
    <section className={css.card} role="alert">
      <h2 ref={title} tabIndex={-1}>
        {played ? "The game has ended" : "The game didn't start"}
      </h2>
      <p className={css.reason}>{reason}</p>
      {/* The engine starts once in a page's life. */}
      <button type="button" className={css.main} onClick={() => window.location.reload()}>
        Play again
      </button>
      <a className={css.button} href={exit.href}>
        {exit.label}
      </a>
    </section>
  );
}
