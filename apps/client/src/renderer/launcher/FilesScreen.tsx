// Game files (design/desktop-games.html): what each game needs on this computer. A set of files is fetched once, when a
// player first joins a server of its games, or from here before. With Half-Life from Steam, or a folder chosen before,
// only Counter-Strike's map pack is missing; without the game, SteamCMD downloads it or a folder of theirs holds it. Quake
// III Arena needs nothing: each server sends what its maps need.
import { CheckIcon } from "@/components/Icons";
import { GAMES } from "../../../../site/src/lib/servers";
import type { ClientApi, GameFilesStatus, GameSet } from "../../shared/api";
import { Backdrop } from "./Backdrop";
import { filesOf, installLine } from "./format";
import css from "./Launcher.module.scss";
import type { Mode } from "./list";
import { HOME_PICTURE, modeThumb } from "./modes";

/** Why the last action on a set failed (a folder without the game, say). */
export type FilesProblem = { set: GameSet; message: string };

type Props = {
  api: ClientApi;
  status: GameFilesStatus;
  /** The server that waits for the files, by name. */
  waiting: string | undefined;
  /** Shown until the next action. */
  problem: FilesProblem | null;
  onProblem: (problem: FilesProblem | null) => void;
  /** Back to the servers, without the join that waits. */
  onBack: () => void;
};

const Ready = () => (
  <span className={css.ready}>
    <CheckIcon />
    Ready
  </span>
);

/** Each set by its games' names: Steam's Counter-Strike has Half-Life's own files under it, which plays from them too. */
const SETS: readonly { set: GameSet; name: string; mode: Mode }[] = [
  { set: "cs16", name: `${GAMES.cs16.name} and Half-Life`, mode: "classic" },
  { set: "dod", name: GAMES.dod.name, mode: "dodobj" },
];

/** The games whose servers send their files. */
const SENT: readonly { name: string; mode: Mode; text: string }[] = [
  {
    name: GAMES.quake3.name,
    mode: "q3ffa",
    text: "Nothing to install. Each server sends what its maps need, kept for next time.",
  },
  {
    name: GAMES.et.name,
    mode: "etobj",
    text: "Nothing to install. The first server you join sends the game, 247 MB, kept for next time.",
  },
  {
    name: GAMES.openarena.name,
    mode: "oaffa",
    text: "Nothing to install. The first server you join sends about 80 MB, and each new map up to 11 MB more.",
  },
];

const Words = ({ name, mode, text }: { name: string; mode: Mode; text: string }) => (
  <>
    <span className={css.icon}>
      <img src={modeThumb(mode)!} alt="" />
    </span>
    <div className={css.words}>
      <b>{name}</b>
      <small>{text}</small>
    </div>
  </>
);

type SetProps = Pick<Props, "api" | "status" | "problem" | "onProblem"> & (typeof SETS)[number];

/** One set: whether its files are here, or the ways to get them, and how that goes. */
function SetSection({ api, status, problem, onProblem, set, name, mode }: SetProps) {
  const act = (action: () => Promise<unknown>) => {
    onProblem(null);
    action().catch((error: unknown) =>
      onProblem({ set, message: error instanceof Error ? error.message : String(error) }),
    );
  };
  const { ready, text } = filesOf(status, set);
  const { installing, note } = status;
  const line = installing?.set === set && installLine(installing);
  const failed = note?.set === set && note.level === "error" ? note.message : null;
  const wrong = problem?.set === set ? problem.message : failed;
  // One install runs at a time: the other set's buttons wait for it.
  const busy = installing !== null;
  return (
    <section aria-label={name}>
      <Words name={name} mode={mode} text={text} />
      {ready ? (
        <Ready />
      ) : (
        !line && (
          <span className={css.acts}>
            {!status.games[set] && (
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => act(() => api.gameFiles.choose(set))}
              >
                Choose folder…
              </button>
            )}
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => act(() => api.gameFiles.install(set))}
            >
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
      {wrong && !line && (
        <p className={css.problem} role="alert">
          {wrong}
        </p>
      )}
    </section>
  );
}

export function FilesScreen({ api, status, waiting, problem, onProblem, onBack }: Props) {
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
          {SETS.map((one) => (
            <SetSection key={one.set} {...{ api, status, problem, onProblem }} {...one} />
          ))}
          {SENT.map(({ name, mode, text }) => (
            <section key={name} aria-label={name}>
              <Words {...{ name, mode, text }} />
              <Ready />
            </section>
          ))}
        </div>
        <button type="button" className={waiting ? "btn lg" : "btn primary lg"} onClick={onBack}>
          {waiting ? "Back to servers" : "Continue"}
        </button>
      </div>
    </>
  );
}
