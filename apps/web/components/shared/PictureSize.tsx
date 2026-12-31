// How many pixels the engine draws, and what that costs in this window.
import type { Box, PictureSize as Size } from "@/lib/shared/pictureSize";
import { Choice, Row } from "./controls";
import css from "./PictureSize.module.scss";
import { SIZES, sizeNote } from "./sizeNote";

type Props = { value: Size; box: Box; onChange: (size: Size) => void };

export function PictureSize({ value, box, onChange }: Props) {
  const { size, note, share } = sizeNote(value, box);
  return (
    <div className={css.size}>
      <Row label="Picture size">
        <Choice label="Picture size" options={SIZES} value={value} onChange={onChange} />
      </Row>
      <div className={css.meter} aria-hidden="true">
        <i style={{ inlineSize: `${Math.round(share * 100)}%` }} />
      </div>
      <p className={css.say}>
        Draws <b>{size}</b>, {note}
      </p>
    </div>
  );
}
