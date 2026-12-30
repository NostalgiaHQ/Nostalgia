// The window that says why a join failed, or how a match ended, with the way back and another try.
import Link from "next/link";
import { WindowMark } from "./Brand";
import type { GameExit } from "./GameScreen";

type Props = {
  kind: "failed" | "ended";
  server: string;
  message: string;
  exit: GameExit;
  onAgain: () => void;
};

export function EndWindow({ kind, server, message, exit, onAgain }: Props) {
  const failed = kind === "failed";
  return (
    <section className="win" aria-label={failed ? "Couldn't join" : "Left the server"}>
      <div className="win-title">
        <WindowMark />
        {failed ? `Couldn't join ${server}` : `Left ${server}`}
      </div>
      <div className="win-body">
        <p className={failed ? "note err" : "note"}>{message}</p>
        <div className="form">
          <div className="row">
            <Link className="btn" href={exit.href}>
              {exit.label}
            </Link>
            <button type="button" className="btn primary" onClick={onAgain}>
              Try again
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
