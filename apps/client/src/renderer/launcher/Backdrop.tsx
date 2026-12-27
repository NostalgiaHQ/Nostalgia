// A screen's backdrop: the picked server's picture, full bleed, under a shade that keeps words readable. Blurred behind
// the screens that aren't about a server.
import { useState } from "react";
import css from "./Launcher.module.scss";
import type { Mode } from "./list";

/** `pictures` best first: one that doesn't load gives way to the next, and with none left the mode's colours show. */
export function Backdrop({ pictures, mode, soft }: { pictures: readonly string[]; mode?: Mode; soft?: boolean }) {
  const [failed, setFailed] = useState<readonly string[]>([]);
  const src = pictures.find((picture) => !failed.includes(picture));
  return (
    <div className={css.wall} data-soft={soft || undefined} data-mode={mode} aria-hidden="true">
      {src && (
        <img key={src} src={src} alt="" decoding="async" onError={() => setFailed((sources) => [...sources, src])} />
      )}
    </div>
  );
}
