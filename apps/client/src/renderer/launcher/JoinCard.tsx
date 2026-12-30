// Joining, over the launcher: a profile that asks for its admin password asks here, then the server is got ready (its
// own files fetched, src/main/host.ts) before the game page opens. A join that can't go on says why.
import { useEffect, useRef, useState } from "react";
import { PasswordForm } from "@/components/join/PasswordForm";
import { useServerPassword } from "@/components/join/useServerPassword";
import type { PasswordDoor } from "@/lib/game/serverPassword";
import { passwordProblem } from "@/lib/game/setup/profiles";
import type { SyncProgress } from "../../shared/api";
import { megabytes } from "./format";
import css from "./Launcher.module.scss";

export type JoinPhase =
  /** The server's, which everyone who joins it types. */
  | { kind: "serverPassword" }
  /** The profile's own, for its admin rights. */
  | { kind: "password" }
  | { kind: "preparing"; progress: SyncProgress | null }
  | { kind: "failed"; message: string };

type Props = {
  server: string;
  profile: string;
  phase: JoinPhase;
  /** For a server with a password. */
  door?: PasswordDoor;
  /** The server's password was right. */
  onAllowed: () => void;
  /** Joins with the password typed, or without one. */
  onPassword: (password: string | undefined) => void;
  onBack: () => void;
};

export function JoinCard({ server, profile, phase, door, onAllowed, onPassword, onBack }: Props) {
  const [password, setPassword] = useState("");
  const wrong = password !== "" ? passwordProblem(password) : undefined;
  const progress = phase.kind === "preparing" ? phase.progress : null;
  const files = progress && progress.of > 0;

  return (
    <div className={css.joining} role="dialog" aria-modal="true" aria-label={`Joining ${server}`}>
      <div className={css.window}>
        <h2>Joining {server}</h2>
        {phase.kind === "serverPassword" && door && (
          <ServerPassword door={door} onAllowed={onAllowed} onBack={onBack} />
        )}
        {phase.kind === "password" && (
          <form
            className={css.form}
            onSubmit={(e) => {
              e.preventDefault();
              if (!wrong) onPassword(password || undefined);
            }}
          >
            <label>
              Admin password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={32}
                // oxlint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
                aria-invalid={wrong !== undefined}
                placeholder="Type it to be admin"
                autoComplete="off"
              />
            </label>
            <p className={wrong ? css.problem : css.muted}>
              {wrong ?? "Asked at each join and never kept. Leave it empty to play without admin."}
            </p>
            <div className={css.acts}>
              <button type="button" className="btn" onClick={onBack}>
                Back
              </button>
              <button type="submit" className="btn primary lg" disabled={wrong !== undefined}>
                Join
              </button>
            </div>
          </form>
        )}
        {phase.kind === "preparing" && (
          <>
            <p>
              {files
                ? `Getting the server's own files · ${progress.files} of ${progress.of} · ${megabytes(progress.done)} of ${megabytes(progress.total)}`
                : `Getting the server ready for ${profile}…`}
            </p>
            <div className={css.track}>
              <i
                style={{
                  inlineSize:
                    files && progress.total > 0 ? `${Math.round((progress.done / progress.total) * 100)}%` : "0%",
                }}
              />
            </div>
          </>
        )}
        {phase.kind === "failed" && (
          <>
            <p className={css.problem} role="alert">
              {phase.message}
            </p>
            <div className={css.acts}>
              <button type="button" className="btn" onClick={onBack}>
                Back
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

type ServerPasswordProps = { door: PasswordDoor; onAllowed: () => void; onBack: () => void };

/** Asks for the server's password, or checks the one typed for it before. */
function ServerPassword({ door, onAllowed, onBack }: ServerPasswordProps) {
  const { ask, submit } = useServerPassword(door);
  const go = useRef(onAllowed);
  go.current = onAllowed;
  const open = ask.kind === "open";
  useEffect(() => {
    if (open) go.current();
  }, [open]);
  if (ask.kind !== "asking") return <p>Asking the server…</p>;
  return (
    <PasswordForm
      ask={ask}
      onSubmit={submit}
      back={
        <button type="button" className="btn" onClick={onBack}>
          Back
        </button>
      }
      join="btn primary"
      button="btn"
    />
  );
}
