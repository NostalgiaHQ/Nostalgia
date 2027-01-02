"use client";

// The supply crate (design/tower-defence-turrets.html): a notice as it comes down, and a mark over it with how far it is, at
// the side of the screen while it is out of sight. Nobody has to press anything: walking up to it opens it.
import { useEffect, useRef } from "react";
import type { MatchLink } from "@/lib/game/match/attach";
import { useMatch } from "@/lib/game/match/useMatch";
import { CRATE_FALL_MS, crateMark, crateSpot } from "@/lib/game/td/crate";
import { useShowing } from "../overlay/useShowing";
import css from "./Td.module.scss";

const CrateIcon = () => (
  <svg className={css.icon} viewBox="0 0 20 20" aria-hidden="true">
    <path fill="currentColor" d="M2 7a8 6 0 0 1 16 0l-6 5H8zM7 13h6v6H7z" />
  </svg>
);

type Props = { link: Pick<MatchLink, "store" | "view" | "hands"> };

function Mark({ link: { store, view, hands } }: Props) {
  const mark = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const [{ td }, el] = [store.get(), mark.current];
      const spot = td && crateSpot(td);
      if (!el || !spot || !view || !hands) return;
      const { x, y, past, metres } = crateMark(view.read(), spot, hands.toScreen(spot));
      const { clientWidth: width, clientHeight: height } = el.parentElement!;
      el.style.transform = `translate(${((x + 1) / 2) * width}px, ${((1 - y) / 2) * height}px)`;
      el.dataset.past = past ?? "";
      const text = `${metres} m`;
      if (far.current && far.current.textContent !== text) far.current.textContent = text;
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [store, view, hands]);
  return (
    <div className={css.crates} aria-hidden="true">
      <div ref={mark} className={css.crateMark}>
        <div>
          <CrateIcon />
          <span ref={far} />
        </div>
      </div>
    </div>
  );
}

export function TdCrate({ link }: Props) {
  const since = useMatch(link.store, (s) => s.td?.crate?.since ?? null);
  const news = useShowing(since, CRATE_FALL_MS);
  const alive = useMatch(link.store, (s) => s.hud.health > 0);
  if (since === null) return null;
  return (
    <>
      {alive && link.view && link.hands && <Mark link={link} />}
      {news && (
        <div key={since} className={css.crateNews} role="status">
          <CrateIcon />
          <span>
            <b>Supply crate</b>
            First one to reach it keeps it
          </span>
        </div>
      )}
    </>
  );
}
