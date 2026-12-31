// A game's page when there is no game to join: the server is stopped, or the browser or the device can't play.
import css from "./Page.module.scss";

export type OfflineProps = { message: string; exit: { href: string; label: string } };

type Props = OfflineProps & {
  title?: string;
  /** Another try may help. */
  again?: boolean;
  /** A class of the game's own page. */
  className?: string;
};

export function OfflineCard({ message, exit, title = "Nothing to join", again = true, className }: Props) {
  return (
    <main className={[className, css.screen, css.offline].filter(Boolean).join(" ")}>
      <section className={css.card} aria-labelledby="offline-title">
        <h2 id="offline-title">{title}</h2>
        <p className={css.reason} role="status">
          {message}
        </p>
        {again && (
          <button type="button" className={css.main} onClick={() => window.location.reload()}>
            Try again
          </button>
        )}
        <a className={css.button} href={exit.href}>
          {exit.label}
        </a>
      </section>
    </main>
  );
}
