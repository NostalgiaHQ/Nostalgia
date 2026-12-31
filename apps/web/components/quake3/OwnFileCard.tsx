// The card before the setup, on a server whose players bring their own copy of the full game's main pack
// (design/quake3-full-game.html): choose or drop the file, then watch it being checked and copied into this browser.
import { useEffect, useId, useRef, useState } from "react";
import type { Added, AddProgress, OwnFile } from "@/lib/quake3/ownFile";
import { megabytes } from "../shared/progress";
import page from "../shared/Page.module.scss";
import css from "./Quake3.module.scss";

/** Where Steam puts the file on Windows, the only system it sells the game for. */
const STEAM_FOLDER = "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Quake 3 Arena\\baseq3";
/** Opens Steam on this computer at the game, to install it. */
const STEAM_INSTALL = "steam://install/2200";

/** What keeps the file: a website's page knows no better than its browser, and the game client says its own name. */
export type Keeper = "browser" | "Nostalgia";

/** What the card says while a file is read. */
export const busyWords = ({ step, bytes }: AddProgress, size: number, keeper: Keeper = "browser") => ({
  title: step === "checking" ? "Checking your file" : `Keeping it in ${keeper === "browser" ? "this browser" : keeper}`,
  count: `${megabytes(bytes)} of ${megabytes(size)} MB`,
  // Two readings of the file, the copy after the check.
  share: ((step === "checking" ? 0 : 1) + Math.min(1, bytes / size)) / 2,
});

type Props = {
  file: OwnFile;
  /** The file is in: `kept` when it stays for the next visit. */
  onAdded: (kept: boolean) => void;
  exit: { href: string; label: string };
  keeper?: Keeper;
};

function Copy({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={page.button}
      onClick={() =>
        void navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => {},
        )
      }
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

export function OwnFileCard({ file, onAdded, exit, keeper = "browser" }: Props) {
  const { name, size } = file;
  const [at, setAt] = useState<AddProgress | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const stop = useRef<AbortController | null>(null);
  const folder = useId();

  const add = async (chosen: File | undefined) => {
    if (!chosen || at) return;
    const { signal } = (stop.current = new AbortController());
    setProblem(null);
    setAt({ step: "checking", bytes: 0 });
    let added: Added;
    try {
      added = await file.add(chosen, setAt, signal);
    } catch {
      added = {
        kind: "wrong",
        problem: `${keeper === "browser" ? "The browser" : keeper} couldn't read the file. Choose it again.`,
      };
    }
    if (signal.aborted) return;
    setAt(null);
    if (added.kind === "added") onAdded(added.kept);
    else setProblem(added.problem);
  };
  const cancel = () => {
    stop.current?.abort();
    setAt(null);
  };

  // The whole page takes the file: one dropped beside the card would otherwise take the browser away from it.
  const take = useRef(add);
  take.current = add;
  useEffect(() => {
    const onOver = (e: DragEvent) => {
      e.preventDefault();
      setOver(true);
    };
    // Between two elements of the page it has somewhere to go, and out of the window it hasn't.
    const onLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setOver(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      void take.current(e.dataTransfer?.files[0]);
    };
    window.addEventListener("dragover", onOver);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("drop", onDrop);
      stop.current?.abort();
    };
  }, []);

  if (at) {
    const { title, count, share } = busyWords(at, size, keeper);
    const done = Math.round(share * 100);
    return (
      <section className={page.card} aria-label={title}>
        <h2 role="status">{title}</h2>
        <p className={page.reason}>It stays on this computer. It isn’t sent anywhere.</p>
        <div
          className={css.track}
          role="progressbar"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={done}
        >
          <i style={{ inlineSize: `${done}%` }} />
        </div>
        <div className={css.foot}>
          <p>{count}</p>
          {/* The copy can't be stopped halfway, and takes seconds. */}
          {at.step === "checking" && (
            <button type="button" className={page.button} onClick={cancel}>
              Cancel
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className={page.card} aria-labelledby={`${folder}-title`}>
      <h2 id={`${folder}-title`}>{problem ? "That isn’t the right file" : "This server runs the full game"}</h2>
      {problem ? (
        <p className={page.reason} role="alert">
          {problem}
        </p>
      ) : (
        <p className={page.reason}>
          Add your own copy of one file, <code>{name}</code>, and play. {keeper === "browser" ? "This browser" : keeper}{" "}
          keeps it for next time.
        </p>
      )}
      <div className={css.drop} data-over={over || undefined}>
        <b>Drop {name} here</b>
        <input
          ref={picker}
          type="file"
          accept=".pk3"
          hidden
          onChange={(e) => {
            void add(e.target.files?.[0]);
            // The same file can be chosen again after a mistake.
            e.target.value = "";
          }}
        />
        <button type="button" className={page.main} onClick={() => picker.current?.click()}>
          {problem ? "Choose another file" : "Choose the file"}
        </button>
      </div>
      <div className={css.find}>
        <b id={folder}>Where is it?</b>
        <p>Steam on Windows:</p>
        <div className={css.path}>
          <code>{STEAM_FOLDER}</code>
          <Copy text={STEAM_FOLDER} />
        </div>
        <p>
          GOG or another install: the <code>baseq3</code> folder where the game is. A CD: <code>Quake3/baseq3</code>.
        </p>
      </div>
      <div className={css.ways}>
        <a className={page.button} href={STEAM_INSTALL}>
          Install it from Steam
        </a>
        <a className={page.button} href={exit.href}>
          {exit.label}
        </a>
      </div>
    </section>
  );
}
