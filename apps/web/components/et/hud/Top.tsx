"use client";

// Under the clock, one line each: whose eyes one looks through, what is away from its place, a new rank, and what the
// server says in the middle of the picture.
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import { RankIcon, SignIcon } from "../Signs";
import { Clock } from "./Clock";
import css from "./Top.module.scss";
import { Watched } from "./Watched";

type Parts = Pick<HudParts, "clock" | "wait" | "watch" | "papers" | "centre" | "promotion" | "link">;

export function Top({ parts }: { parts: Parts }) {
  return (
    <div className={css.top}>
      <Clock parts={parts} />
      <Watched parts={parts} />
      <Link parts={parts} />
      <Papers parts={parts} />
      <Promotion parts={parts} />
      <Centre parts={parts} />
    </div>
  );
}

function Link({ parts }: { parts: Pick<HudParts, "link"> }) {
  const { lost } = useSource(parts.link);
  return (
    lost && (
      <p className={css.lost} role="alert">
        <SignIcon sign="clock" size={17} />
        No answer from the server
      </p>
    )
  );
}

/** Whose hands they are in: a tone of its own, and words. */
function Papers({ parts }: { parts: Pick<HudParts, "papers"> }) {
  return useSource(parts.papers).map(({ key, with: hands, text }) => (
    <p key={key} className={css.papers} data-with={hands}>
      <SignIcon sign="documents" size={16} />
      {text}
    </p>
  ));
}

function Promotion({ parts }: { parts: Pick<HudParts, "promotion"> }) {
  const news = useSource(parts.promotion);
  if (!news) return null;
  const { key, sign, title, text, rank } = news;
  return (
    <p key={key} className={css.promotion} role="status">
      {rank ? <RankIcon level={rank.level} size={22} /> : <SignIcon sign={sign} size={22} />}
      <b>{title}</b>
      <span>{text}</span>
    </p>
  );
}

function Centre({ parts }: { parts: Pick<HudParts, "centre"> }) {
  const { line, banner, near } = useSource(parts.centre);
  return (
    <>
      {banner && (
        <p key={banner.key} className={css.banner}>
          {banner.text}
        </p>
      )}
      {line && (
        <p key={line.key} className={css.line} role="status">
          {line.text}
        </p>
      )}
      {near && <p className={css.near}>{near}</p>}
    </>
  );
}
