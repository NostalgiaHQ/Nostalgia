// The Quake III Arena page when there is no game to join: the server is stopped, or the browser can't play.
import css from "./Quake3.module.scss";

export function Quake3Offline({ message, exit }: { message: string; exit: { href: string; label: string } }) {
  return (
    <main className={`${css.screen} ${css.offline}`}>
      <section className={css.card} aria-labelledby="offline-title">
        <h2 id="offline-title">Nothing to join</h2>
        <p className={css.reason} role="status">
          {message}
        </p>
        <button type="button" className={css.main} onClick={() => window.location.reload()}>
          Try again
        </button>
        <a className={css.button} href={exit.href}>
          {exit.label}
        </a>
      </section>
    </main>
  );
}
