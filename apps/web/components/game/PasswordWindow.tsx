// The window that asks for the server's password before Counter-Strike's or Half-Life's setup (components/join).
import Link from "next/link";
import { PasswordForm } from "../join/PasswordForm";
import type { PasswordAsk } from "../join/useServerPassword";
import type { GameExit, GameServerInfo } from "./GameScreen";
import { backdropOf } from "./mapArt";
import css from "./GameScreen.module.scss";

type Props = {
  server: GameServerInfo;
  pictures?: string;
  ask: Extract<PasswordAsk, { kind: "asking" }>;
  exit: GameExit;
  onSubmit: (password: string) => void;
};

export function PasswordWindow({ server, pictures, ask, exit, onSubmit }: Props) {
  const picture = backdropOf(server.map, pictures);
  return (
    <section className="win" aria-label={`Join ${server.name}`}>
      <div className="win-body">
        <header className={css.place}>
          {picture && <img src={picture.src} alt="" width={72} height={44} />}
          <div>
            <h1>{server.name}</h1>
            <p>{[server.map, server.slots && `${server.players} / ${server.slots}`].filter(Boolean).join(" · ")}</p>
          </div>
        </header>
        <PasswordForm
          ask={ask}
          onSubmit={onSubmit}
          back={
            <Link className="btn" href={exit.href}>
              Back
            </Link>
          }
          join="btn primary"
          button="btn"
        />
      </div>
    </section>
  );
}
