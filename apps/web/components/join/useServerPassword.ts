// Asking for a server's password before anything of the game loads (design/server-password.html, 3A): what each page's
// card shows, and when it may go on.
import { useEffect, useRef, useState } from "react";
import { type Answer, isSayable, type PasswordDoor } from "@/lib/game/serverPassword";

export type PasswordAsk =
  | { kind: "open"; password?: string }
  /** The one from before the page was loaded again is being checked: nothing to type. */
  | { kind: "returning" }
  | { kind: "asking"; checking: boolean; problem?: string };

/** What the card says under the field, or undefined once the player may join. */
export function problemOf(answer: Answer): string | undefined {
  if (answer === "wrong") return "That isn’t the password. Capital letters count.";
  if (answer === "wait") return "Too many tries. Wait a few seconds, then try again.";
  if (answer === "silent") return "The server didn’t answer. Try again.";
  return undefined;
}

/** Without a door the server lets anyone in. */
export function useServerPassword(door: PasswordDoor | undefined) {
  const [ask, setAsk] = useState<PasswordAsk>(() =>
    !door ? { kind: "open" } : door.kept() ? { kind: "returning" } : { kind: "asking", checking: false },
  );
  const busy = useRef(false);

  const check = async (password: string, before: boolean) => {
    if (!door || busy.current) return;
    if (!isSayable(password)) {
      setAsk({ kind: "asking", checking: false, problem: problemOf("wrong") });
      return;
    }
    busy.current = true;
    if (!before) setAsk({ kind: "asking", checking: true });
    const answer = await door.ask(password);
    busy.current = false;
    const problem = problemOf(answer);
    if (!problem) {
      door.keep(password);
      setAsk({ kind: "open", password });
      return;
    }
    if (answer === "wrong") door.forget();
    setAsk({ kind: "asking", checking: false, problem: before && answer === "wrong" ? undefined : problem });
  };

  useEffect(() => {
    const kept = door?.kept();
    if (kept) void check(kept, true);
    // oxlint-disable-next-line react/exhaustive-deps -- once, as the page opens
  }, []);

  return { ask, submit: (typed: string) => void check(typed, false) };
}
