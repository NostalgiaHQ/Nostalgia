// The site's page for playing an OpenArena server: the web client's screen for the game, in the page every game that connects
// by itself has (direct/sitePage.tsx). scripts/page.ts bundles it, apart from the other games' pages. Its costume, for
// players from the game's own site, is the screen's own (components/openarena/_costume.scss).
import "../../../play/src/quake3/page.scss";
import "./fonts.scss";
import { OpenArenaOffline } from "@/components/openarena/OpenArenaOffline";
import { OpenArenaScreen } from "@/components/openarena/OpenArenaScreen";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { loadServer, placeIn } from "@/lib/openarena/server";
import { openSession } from "@/lib/openarena/game";
import { keepSetup, readSetup } from "@/lib/openarena/setup";
import { ART } from "../../../play/src/openarena/art";
import { openarena } from "../../../server/src/games/openarena/game.ts";
import { GPL } from "../../../server/src/games/openarena/licence.ts";
import { startSitePage } from "../direct/sitePage";

await startSitePage(
  {
    id: "openarena",
    modes: openarena.modes,
    unknownMode: "OpenArena",
    load: loadServer,
    Offline: OpenArenaOffline,
  },
  ({ ask, storage, screen, session }) => (
    <OpenArenaScreen
      {...screen}
      art={ART}
      setup={readSetup(storage)}
      licence={GPL}
      keep={(setup) => keepSetup(storage, setup)}
      open={(setup, box, canvas, serverPassword) =>
        openSession({
          ...session(),
          setup,
          serverPassword,
          box,
          fetchEngine: (signal) => fetchEngine(location.href, signal),
          startEngine: (program, size, packs, hooks) => startEngine(program, canvas, size, packs, hooks),
          place: async () => placeIn(await ask()),
        })
      }
    />
  ),
);
