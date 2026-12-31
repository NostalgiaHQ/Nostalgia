// The settings a player may change before the game and during it: the picture's size with what it costs, the weapon,
// the field of view, the mouse and the HUD.
import { fewerPixels } from "@/lib/game/setup/graphics";
import { type Box, pictureSize, type PictureSize } from "@/lib/shared/pictureSize";
import { FIELD_OF_VIEW, type Quake3Setup, SENSITIVITY } from "@/lib/quake3/setup";
import { Choice, Row, Slider, Switch } from "../shared/controls";
import css from "./Quake3.module.scss";

const SIZES: readonly { value: PictureSize; label: string }[] = [
  { value: "720", label: "720p" },
  { value: "1080", label: "1080p" },
  { value: "native", label: "Native" },
];

/** What a picture size draws in this window, and how much less that is than every pixel of the screen. */
export function sizeNote(size: PictureSize, box: Box): { size: string; note: string; share: number } {
  const picture = pictureSize({ size }, box);
  const less = fewerPixels(size, box.width, box.height, box.ratio);
  return {
    size: `${picture.width} × ${picture.height}`,
    note:
      less === 1
        ? "every pixel this window has."
        : `stretched to the window. ${less.toFixed(1)}× fewer pixels than Native, for more frames.`,
    share: 1 / less,
  };
}

type Props = { setup: Quake3Setup; box: Box; onChange: (setup: Quake3Setup) => void };

export function SetupRows({ setup, box, onChange }: Props) {
  const set = (part: Partial<Quake3Setup>) => onChange({ ...setup, ...part });
  const { size, note, share } = sizeNote(setup.size, box);
  return (
    <>
      <div className={css.size}>
        <Row label="Picture size">
          <Choice label="Picture size" options={SIZES} value={setup.size} onChange={(value) => set({ size: value })} />
        </Row>
        <div className={css.meter} aria-hidden="true">
          <i style={{ inlineSize: `${Math.round(share * 100)}%` }} />
        </div>
        <p className={css.say}>
          Draws <b>{size}</b>, {note}
        </p>
      </div>
      <Row label="Show my weapon">
        <Switch label="Show my weapon" on={setup.weapon} onChange={(weapon) => set({ weapon })} />
      </Row>
      <Row label="Field of view">
        <Slider
          label="Field of view"
          range={FIELD_OF_VIEW}
          value={setup.fieldOfView}
          onChange={(fieldOfView) => set({ fieldOfView })}
          show={(value) => `${value}°`}
        />
      </Row>
      <Row label="Mouse sensitivity">
        <Slider
          label="Mouse sensitivity"
          range={SENSITIVITY}
          value={setup.sensitivity}
          onChange={(sensitivity) => set({ sensitivity })}
          show={(value) => value.toFixed(1)}
        />
      </Row>
      <Row label="Nostalgia HUD">
        <Switch label="Nostalgia HUD" on={setup.hud} onChange={(hud) => set({ hud })} />
      </Row>
      {setup.hud && (
        <>
          <Row label="List my weapons">
            <Switch label="List my weapons" on={setup.weaponList} onChange={(weaponList) => set({ weaponList })} />
          </Row>
          <Row label="Emoticons in chat">
            <Switch label="Emoticons in chat" on={setup.emotes} onChange={(emotes) => set({ emotes })} />
          </Row>
        </>
      )}
    </>
  );
}
