// The card that asks for a server's password (design/server-password.html, 3A), the same on every page that joins one.
// Each page gives it its own look: its window and its buttons' classes.
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { EyeIcon, LockIcon } from "../Icons";
import css from "./PasswordForm.module.scss";
import type { PasswordAsk } from "./useServerPassword";

type Props = {
  ask: Extract<PasswordAsk, { kind: "asking" }>;
  onSubmit: (password: string) => void;
  /** The way back, in the page's own look. */
  back: ReactNode;
  /** The page's class for its main button. */
  join: string;
  /** The page's class for its other buttons. */
  button: string;
};

export function PasswordForm({ ask, onSubmit, back, join, button }: Props) {
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const id = useId();
  const { checking, problem } = ask;

  // At first, and after a wrong one, whose letters are then ready to be typed over.
  useEffect(() => {
    if (!checking) field.current?.select();
  }, [checking, problem]);

  return (
    <form
      className={css.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (typed && !checking) onSubmit(typed);
      }}
    >
      <label className={css.label} htmlFor={id}>
        <LockIcon />
        This server has a password
      </label>
      <div className={css.field}>
        <input
          ref={field}
          id={id}
          type={shown ? "text" : "password"}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          maxLength={64}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          readOnly={checking}
          aria-invalid={problem !== undefined}
          aria-describedby={`${id}-help`}
        />
        <button
          type="button"
          className={button}
          aria-pressed={shown}
          aria-label={shown ? "Hide the password" : "Show the password"}
          onClick={() => setShown(!shown)}
        >
          <EyeIcon />
        </button>
      </div>
      <p id={`${id}-help`} className={css.help} role="status" data-problem={problem ? "" : undefined}>
        {problem ?? "Ask the server’s host for it. Nothing downloads before it is right."}
      </p>
      <div className={css.acts}>
        {back}
        <button type="submit" className={join} disabled={!typed || checking}>
          {checking ? (
            "Checking…"
          ) : (
            <>
              Join <kbd>Enter</kbd>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
