"use client";

// The latest deaths, under the map: who, with what, whom, each in their side's colour.
import { useEffect, useState } from "react";
import type { FrontLink } from "@/lib/game/dod/attach";
import { pictureName } from "@/lib/game/dod/weapons";
import { namer } from "@/lib/game/engine/players";
import { FEED_MS, visibleKills } from "@/lib/game/match/killFeed";
import { useMatch } from "@/lib/game/match/useMatch";
import type { Pictures } from "@/lib/game/model/pictures";
import { useWake } from "../overlay/useWake";
import css from "./Front.module.scss";

/** The game's own white picture of a weapon, by its name in the game's HUD list; its name until it loads. */
export function WeaponMark({ picture, pictures }: { picture: string; pictures: Pick<Pictures, "hud"> }) {
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    let live = true;
    setUrl(undefined);
    void pictures.hud(`d_${picture}`).then((found) => {
      if (live) setUrl(found);
    });
    return () => {
      live = false;
    };
  }, [picture, pictures]);
  const name = pictureName(picture);
  return url ? <img className={css.weapon} src={url} alt={name} title={name} /> : <span>{name}</span>;
}

export function FrontFeed({ link, me }: { link: FrontLink; me: number | null }) {
  const { store, players } = link;
  const kills = useMatch(store, (s) => s.kills);
  const roster = useMatch(store, (s) => s.players);
  const [now, setNow] = useState(() => Date.now());
  const shown = visibleKills(kills, now);
  useWake(shown[0] ? shown[0].at + FEED_MS : null, setNow);
  if (shown.length === 0) return null;
  const nameOf = namer(players);
  const who = (index: number) => {
    const team = roster[index]?.team;
    return (
      <b className={team === "T" ? css.allies : team === "CT" ? css.axis : undefined}>
        {index === me ? "You" : (nameOf(index) ?? "A player")}
      </b>
    );
  };
  return (
    <ol className={css.feed} aria-label="Kills">
      {shown.map(({ killer, victim, weapon, at }) => (
        <li key={`${at}-${killer}-${victim}`} data-mine={killer === me || victim === me || undefined}>
          {killer > 0 && killer !== victim && who(killer)}
          <WeaponMark picture={weapon} pictures={link} />
          {who(victim)}
        </li>
      ))}
    </ol>
  );
}
