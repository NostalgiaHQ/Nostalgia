// The play page when there is no game to join: the server is stopped, or Nostalgia Server didn't answer. Looks like the
// game screen's end window.
import { type Brand, BrandLine } from "@/components/game/Brand";
import { LogoIcon } from "@/components/Icons";
import type { GameExit } from "@/components/game/GameScreen";
import css from "./Offline.module.scss";

type Props = {
  message: string;
  exit: GameExit;
  /** Whose page this is, where it isn't Nostalgia's own: the window is then in the glass look, which that page dresses. */
  brand?: Brand;
};

export function Offline({ message, exit, brand }: Props) {
  return (
    <main className={brand ? `glass ${css.offline} ${css.branded}` : css.offline}>
      {brand && <BrandLine brand={brand} />}
      <section className="win raised" aria-labelledby="offline-title">
        <div className="win-title" id="offline-title">
          {brand?.mark ?? <LogoIcon />}
          Nothing to join yet
        </div>
        <div className="win-body">
          <p className="note" role="status">
            {message}
          </p>
          <div className="form">
            <div className="row">
              <a className="btn" href={exit.href}>
                {exit.label}
              </a>
              <button type="button" className="btn primary" onClick={() => window.location.reload()}>
                Try again
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
