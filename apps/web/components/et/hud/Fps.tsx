// The FPS counter, beside the round map: the frames of the last second, and a dot for how that is, as Counter-Strike's has
// (components/game/overlay/FpsCounter.tsx). F8 shows and hides it, and so does the settings' switch.
import { fpsBand } from "@/lib/game/engine/frames";
import { Digits } from "../Digits";
import css from "./Corners.module.scss";

export const Fps = ({ fps }: { fps: number }) => (
  <p className={css.fps} data-band={fpsBand(fps)}>
    <i />
    <b>
      <Digits of={fps} />
    </b>
    fps
  </p>
);
