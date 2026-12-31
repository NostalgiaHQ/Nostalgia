// A character, whole, as the game's own model (design/openarena-play/figures). It says nothing the page doesn't in words.
type Props = {
  art: string;
  /** A character, or one in a team's colours: sarge-blue, liz-red. */
  of: string;
  className: string | undefined;
};

export function Figure({ art, of, className }: Props) {
  return <img className={className} src={`${art}/${of}.webp`} alt="" draggable={false} />;
}
