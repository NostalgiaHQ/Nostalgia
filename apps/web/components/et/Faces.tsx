// A soldier for each class, for the round health bars and the class cards. The drawings are the theme's, which the game's
// own site shows too. Whoever shows a face cuts it to a circle.
import { FACE_BOX, FACES } from "@nostalgia/theme/src/etFaces";
import type { ClassName, Side } from "@/lib/et/hud/classes";

export interface FaceProps {
  cls: ClassName;
  side?: Side;
  /** Its side in px. */
  size?: number;
  className?: string;
}

export const Face = ({ cls, side = "allies", size = 46, className }: FaceProps) => (
  <svg
    className={className}
    viewBox={FACE_BOX}
    width={size}
    height={size}
    style={{ width: size, height: size }}
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: FACES[side][cls] }}
  />
);
