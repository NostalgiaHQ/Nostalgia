// A player's face, from the game's own packs. Until it is read, or without one, its place stays empty.
import { useEffect, useState } from "react";
import type { HudLink } from "@/lib/quake3/hud/link";
import css from "./Arena.module.scss";

export function Face({ link, head }: { link: HudLink; head: string | undefined }) {
  const [face, setFace] = useState<{ head: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!head) return;
    let live = true;
    void link.portraits(head).then((url) => {
      if (live) setFace({ head, url });
    });
    return () => {
      live = false;
    };
  }, [link, head]);
  const url = face && face.head === head ? face.url : null;
  return <span className={css.face}>{url && <img src={url} alt="" />}</span>;
}
