// A game site's mark and address, as the play page's corner shows them.
import type { GameSite } from "@nostalgia/protocol/gameSites";
import { MARKS } from "@nostalgia/theme/src/gameMarks";
import type { Brand } from "@/components/game/Brand";

export function brandOf(site: GameSite | undefined): Brand | undefined {
  if (!site) return undefined;
  const { box, paths } = MARKS[site.game];
  return {
    name: site.host,
    mark: <svg viewBox={box} aria-hidden="true" dangerouslySetInnerHTML={{ __html: paths }} />,
  };
}
