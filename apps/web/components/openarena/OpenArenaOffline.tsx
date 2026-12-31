// The OpenArena page when there is no game to join: the server is stopped, or the browser can't play.
import { coloursOf } from "./colours";
import css from "./Select.module.scss";

export function OpenArenaOffline({ message, exit }: { message: string; exit: { href: string; label: string } }) {
  return (
    // Nobody is chosen here, and the select screen's buttons still need someone's colours: its site starts with the penguin.
    <main className={`${css.screen} ${css.offline}`} style={coloursOf("penguin")}>
      <section className={css.slab} aria-labelledby="offline-title">
        <h2 id="offline-title">Nothing to join</h2>
        <p className={css.reason} role="status">
          {message}
        </p>
        <button type="button" className={css.play} onClick={() => window.location.reload()}>
          Try again
        </button>
        <a className={css.button} href={exit.href}>
          {exit.label}
        </a>
      </section>
    </main>
  );
}
