// The settings a player may change before the game and during it: the picture's size with what it costs, the view, the
// mouse, the sound and the chat. They need no game, and take their colours from whatever they stand in: the desktop
// client shows them in a profile's settings.
import { type EtSetup, FIELD_OF_VIEW, SENSITIVITY, VOLUME } from "@/lib/et/setup";
import type { Box } from "@/lib/shared/pictureSize";
import { Row, Slider, Switch } from "../shared/controls";
import { PictureSize } from "../shared/PictureSize";

export type SetupRowsProps = { setup: EtSetup; box: Box; onChange: (setup: EtSetup) => void };

export function SetupRows({ setup, box, onChange }: SetupRowsProps) {
  const set = (part: Partial<EtSetup>) => onChange({ ...setup, ...part });
  return (
    <>
      <PictureSize value={setup.size} box={box} onChange={(size) => set({ size })} />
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
      <Row label="Inverted mouse">
        <Switch label="Inverted mouse" on={setup.inverted} onChange={(inverted) => set({ inverted })} />
      </Row>
      <Row label="Volume">
        <Slider
          label="Volume"
          range={VOLUME}
          value={setup.volume}
          onChange={(volume) => set({ volume })}
          show={(value) => `${value}%`}
        />
      </Row>
      <Row label="Show my weapon">
        <Switch label="Show my weapon" on={setup.weapon} onChange={(weapon) => set({ weapon })} />
      </Row>
      <Row label="FPS counter (F8)">
        <Switch label="FPS counter" on={setup.fps} onChange={(fps) => set({ fps })} />
      </Row>
      <Row label="Emoticons in chat">
        <Switch label="Emoticons in chat" on={setup.emotes} onChange={(emotes) => set({ emotes })} />
      </Row>
    </>
  );
}
