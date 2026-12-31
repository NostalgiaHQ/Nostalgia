// id Software's licence for the files a server sends its players. It allows free copies only with the licence beside
// them, so the page that brings the copies shows it.
import { TextWindow } from "./TextWindow";

export type Licence = { title: string; text: string };

/** The licence in its owner's words, paragraph by paragraph. */
export function LicenceText({ title, text }: Licence) {
  return (
    <>
      <h3>{title}</h3>
      {text
        .split("\n\n")
        .filter((paragraph) => paragraph.trim())
        .map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
    </>
  );
}

type Props = {
  licence: Licence;
  /** Whose files they are, and that they come under this licence. */
  about: string;
  onClose: () => void;
};

export const LicenceWindow = ({ licence, about, onClose }: Props) => (
  <TextWindow title="Licence of the game files" about={about} label="Licence" onClose={onClose}>
    <LicenceText {...licence} />
  </TextWindow>
);
