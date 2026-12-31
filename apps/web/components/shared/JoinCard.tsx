// The card while the player waits: the engine and the game files on their way, then the map and the server. Between two
// maps only the last two show.
import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "../Icons";
import type { JoinView, Step } from "@/lib/shared/join";
import { megabytes, SILENT_MS, type Speed, speedAt, spoken, stepState, timeLeft, waited } from "./progress";
import css from "./JoinCard.module.scss";
import { useLostFocus } from "./useLostFocus";

type Props = { view: JoinView; server: string; map: string; onCancel: () => void };

function StepRow({ step, now, name, note }: { step: Step; now: Step; name: string; note?: string }) {
  const state = stepState(step, now);
  return (
    <li data-state={state} aria-current={state === "now" ? "step" : undefined}>
      <i>{state === "done" && <CheckIcon />}</i>
      {name}
      {note && <span>{note}</span>}
    </li>
  );
}

export function JoinCard({ view, server, map, onCancel }: Props) {
  const { step, files, played } = view;
  const [speed, setSpeed] = useState<Speed | null>(null);
  const downloading = (step === "files" || step === "engine") && !!files && files.download > 0;
  // What was here already came at once, so only the download counts for the speed.
  const come = files ? files.received - (files.total - files.download) : 0;
  useEffect(() => {
    if (downloading) setSpeed((last) => speedAt(last, Math.max(0, come), performance.now()));
  }, [downloading, come]);
  // Nothing has come for a while: the last speed says nothing any more.
  const name = files?.name ?? null;
  const [silent, setSilent] = useState(false);
  useEffect(() => {
    setSilent(false);
    if (!downloading || name === null) return;
    const late = setTimeout(() => setSilent(true), SILENT_MS);
    return () => clearTimeout(late);
  }, [downloading, name, come]);
  const perSecond = silent ? 0 : (speed?.perSecond ?? 0);
  const heading = useRef<HTMLHeadingElement>(null);
  useLostFocus(heading);
  const title = played ? "Loading the next map" : downloading ? "Downloading game files" : `Joining ${server}`;
  const done = Math.round(waited(view) * 100);
  return (
    <section className={css.card} aria-label={title}>
      <h2 ref={heading} tabIndex={-1}>
        {title}
      </h2>
      <p className={css.spoken} role="status">
        {spoken(view, silent)}
      </p>
      {downloading && (
        <div className={css.count}>
          <b>
            {megabytes(files.received)} <span>of {megabytes(files.total)} MB</span>
          </b>
          <em>{Math.floor((files.received / files.total) * 100)}%</em>
        </div>
      )}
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
      {downloading && (
        <div className={css.speed}>
          <span>
            {silent ? "Waiting for the server" : (name ?? "Getting the files ready")}
            {name !== null && perSecond > 0 && ` · ${megabytes(perSecond)} MB a second`}
          </span>
          <span>{timeLeft(files.total - files.received, perSecond)}</span>
        </div>
      )}
      <ol className={css.steps}>
        {!played && (
          <>
            <StepRow step="engine" now={step} name="Engine" />
            <StepRow
              step="files"
              now={step}
              name="Game files"
              note={files && !files.download ? "on this device" : files ? `${megabytes(files.total)} MB` : undefined}
            />
          </>
        )}
        <StepRow step="map" now={step} name={played ? "Map" : `Map ${map}`} />
        <StepRow step="join" now={step} name={`Join ${server}`} />
      </ol>
      <div className={css.foot}>
        <p>
          {played
            ? "The match goes on when it has loaded."
            : files && !files.download
              ? "Nothing to download: the game files are already here."
              : "Kept on this device, so next time starts in seconds."}
        </p>
        <button type="button" className={css.button} onClick={onCancel}>
          {played ? "Leave" : "Cancel"}
        </button>
      </div>
    </section>
  );
}
