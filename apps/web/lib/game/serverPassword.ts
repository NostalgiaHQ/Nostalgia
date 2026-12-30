// The password of a server that only lets in people who know it (packages/protocol joinPassword.ts). The page asks for
// it and asks the server whether it's right, before it downloads anything; the game then sends it as it joins, and the
// server decides. It's kept for this server until the tab closes, never on the device, and never put in an address.
import { type JoinCheck, joinCheckRequest, readJoinCheck } from "@nostalgia/protocol";

/** `unknown`: this server can't be asked ahead, so the game finds out. `silent`: it gave no answer. */
export type Answer = "right" | "wrong" | "wait" | "unknown" | "silent";

export type PasswordDoor = {
  /** The one typed for this server in this tab before. */
  kept(): string | undefined;
  keep(password: string): void;
  forget(): void;
  ask(password: string): Promise<Answer>;
};

/** What a player is told when the game itself was refused over the password. */
export const WRONG_PASSWORD = "That isn't the server's password, or it has a new one. Try again to type it.";

/** The game's console and what it tells the server can hold it: other servers may have passwords ours wouldn't take. */
export const isSayable = (password: string): boolean => /^[^\s"\\;%$\p{Cc}]{1,64}$/u.test(password);

const KEY = "nostalgia.server-password.";

type Options = {
  /** The tab's own storage, or null where the browser refuses it. */
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  /** What tells this server from others on the page's origin. */
  server: string;
  ask: (password: string) => Promise<Answer>;
};

export function passwordDoor({ storage, server, ask }: Options): PasswordDoor {
  const key = KEY + server;
  let typed: string | undefined;
  const quietly = <T>(run: () => T): T | undefined => {
    try {
      return run();
    } catch {
      // A storage that is full or refused: the page asks again after a reload.
      return undefined;
    }
  };
  return {
    kept: () => typed ?? quietly(() => storage?.getItem(key)) ?? undefined,
    keep(password) {
      typed = password;
      quietly(() => storage?.setItem(key, password));
    },
    forget() {
      typed = undefined;
      quietly(() => storage?.removeItem(key));
    },
    ask,
  };
}

export const answerOf = (check: JoinCheck | undefined): Answer =>
  !check ? "unknown" : check.ok ? "right" : check.wait ? "wait" : "wrong";

async function read(response: Promise<Response>): Promise<Answer> {
  try {
    const answer = await response;
    if (!answer.ok) return answer.status === 404 ? "unknown" : "silent";
    return answerOf(readJoinCheck(await answer.json().catch(() => undefined)));
  } catch {
    return "silent";
  }
}

/** Asks over the direct connection to the server's host, which is encrypted. `base` is where its answers are. */
export const askHost =
  (get: (url: string) => Promise<Response>, base: string) =>
  (password: string): Promise<Answer> =>
    read(get(base + joinCheckRequest(password)));

/** Asks the host whose own page this is, at `join-password` beside it. */
export const askPage =
  (send: (url: string, init: RequestInit) => Promise<Response>) =>
  (password: string): Promise<Answer> =>
    read(
      send("join-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
        cache: "no-store",
      }),
    );
