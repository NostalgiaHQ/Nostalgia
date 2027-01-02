// The site's page for playing an Enemy Territory server: the web client's screen for the game, in the page every game that
// connects by itself has (direct/sitePage.tsx). scripts/page.ts bundles it, apart from the other games' pages.
import "../../../play/src/et/page.scss";
import "../costume/et.scss";
import { EtOffline } from "@/components/et/EtOffline";
import { EtScreen } from "@/components/et/EtScreen";
import { fetchEngine, startEngine } from "@/lib/et/engine";
import { openHud } from "@/lib/et/hud/link";
import { loadServer } from "@/lib/et/server";
import { openSession } from "@/lib/et/session";
import { keepSetup, readSetup } from "@/lib/et/setup";
import { hasMouse, NEEDS_MOUSE } from "@/lib/et/tab";
import { et } from "../../../server/src/games/et/game.ts";
import { ET_LICENCE } from "../../../server/src/games/et/licence.ts";
import { startSitePage } from "../direct/sitePage";

await startSitePage(
  {
    id: "et",
    modes: et.modes,
    load: loadServer,
    Offline: EtOffline,
    // First of all, as nothing helps there: a phone would download the whole game and then have no keys for it.
    unsupported: hasMouse(window) ? undefined : NEEDS_MOUSE,
  },
  ({ storage, screen, session }) => (
    <EtScreen
      {...screen}
      setup={readSetup(storage)}
      licence={ET_LICENCE}
      keep={(setup) => keepSetup(storage, setup)}
      open={(setup, box, canvas, serverPassword) =>
        openSession({
          ...session(),
          setup,
          serverPassword,
          box,
          openHud,
          fetchEngine: (signal) => fetchEngine(location.href, signal),
          startEngine: (program, size, packs, hooks) => startEngine(program, canvas, size, packs, hooks),
        })
      }
    />
  ),
);
