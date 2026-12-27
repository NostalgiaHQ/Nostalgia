// Game files (design/desktop-games.html): what each game needs on this computer. Counter-Strike's are fetched once, when a
// player first joins one of its servers, or from here before: with Half-Life from Steam, or a folder chosen before, only
// the map pack is missing; without the game, SteamCMD downloads it or a folder of theirs holds it. Quake III Arena needs
// nothing: each server sends what its maps need.
import { CheckIcon } from "@/components/Icons";
import { GAMES } from "../../../../site/src/lib/servers";
import type { ClientApi, GameFilesStatus } from "../../shared/api";
import { Backdrop } from "./Backdrop";
import { cs16Files, installLine } from "./format";
import css from "./Launcher.module.scss";
import { HOME_PICTURE, modeThumb } from "./modes";

type Props = {
  api: ClientApi;
  status: GameFilesStatus;
  /** The server that waits for the files, by name. */
  waiting: string | undefined;
  /** Why the last action failed (a folder without the game, say), until the next. */
  problem: string | null;
  onProblem: (message: string | null) => void;
  /** Back to the servers, without the join that waits. */
  onBack: () => void;
};

const Ready = () => (
  <span className={css.ready}>
    <CheckIcon />
    Ready
  </span>
);

/** Two games on one set of files: Steam's Counter-Strike has Half-Life's own under it. */
const SHARED = `${GAMES.cs16.name} and Half-Life`;

export function FilesScreen({ api, status, waiting, problem, onProblem, onBack }: Props) {
  const act = (action: () => Promise<unknown>) => {
    onProblem(null);
    action().catch((error: unknown) => onProblem(error instanceof Error ? error.message : String(error)));
  };
  const { ready, text } = cs16Files(status);
  const line = status.installing && installLine(status.installing);
  const failed = status.note?.level === "error" ? status.note.message : null;
  const wrong = problem ?? failed;

  return (
    <>
      <Backdrop pictures={[HOME_PICTURE]} soft />
      <div className={css.center}>
        <h1>Game files</h1>
        <p>
          {waiting
            ? `${waiting} needs the game's files. You join as soon as they're here.`
            : "Each game's files are fetched once, when you first play it."}
        </p>
        <div className={css.sheet}>
          <section aria-label={SHARED}>
            <span className={css.icon}>
              <img src={modeThumb("classic")!} alt="" />
            </span>
            <div className={css.words}>
              <b>{SHARED}</b>
              <small>{text}</small>
            </div>
            {ready ? (
              <Ready />
            ) : (
              !status.installing && (
                <span className={css.acts}>
                  {!status.game && (
                    <button type="button" className="btn" onClick={() => act(() => api.gameFiles.choose())}>
                      Choose folder…
                    </button>
                  )}
                  <button type="button" className="btn primary" onClick={() => act(() => api.gameFiles.install())}>
                    {failed ? "Try again" : "Download"}
                  </button>
                </span>
              )
            )}
            {line && (
              <div className={css.progress} role="status">
                <span>{line.text}</span>
                <button type="button" className="btn" onClick={() => act(() => api.gameFiles.stop())}>
                  Stop
                </button>
                <div className={css.track}>
                  <i style={{ inlineSize: `${Math.round((line.done ?? 0) * 100)}%` }} />
                </div>
              </div>
            )}
            {wrong && !status.installing && (
              <p className={css.problem} role="alert">
                {wrong}
              </p>
            )}
          </section>
          <section aria-label={GAMES.quake3.name}>
            <span className={css.icon}>
              <img src={modeThumb("q3ffa")!} alt="" />
            </span>
            <div className={css.words}>
              <b>{GAMES.quake3.name}</b>
              <small>Nothing to install. Each server sends what its maps need, kept for next time.</small>
            </div>
            <Ready />
          </section>
        </div>
        <button type="button" className={waiting ? "btn lg" : "btn primary lg"} onClick={onBack}>
          {waiting ? "Back to servers" : "Continue"}
        </button>
      </div>
    </>
  );
}
