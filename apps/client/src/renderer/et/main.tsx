// Enemy Territory's page (et.html): the web app's screen for the game, in the page every game that connects by itself has in
// the window (directPage.tsx).
import "../../../../play/src/et/page.scss";
import { EtOffline } from "@/components/et/EtOffline";
import { EtScreen } from "@/components/et/EtScreen";
import { fetchEngine, startEngine } from "@/lib/et/engine";
import { openHud } from "@/lib/et/hud/link";
import { loadServer } from "@/lib/et/server";
import { openSession } from "@/lib/et/session";
import { et } from "../../../../server/src/games/et/game.ts";
import { ET_LICENCE } from "../../../../server/src/games/et/licence.ts";
import { startClientPage } from "../directPage";
import { keepEt, readEt } from "./settings";

await startClientPage(
  {
    id: "et",
    modes: et.modes,
    firstMode: "etobj",
    load: loadServer,
    Offline: EtOffline,
  },
  ({ storage, profile, name, screen, session }) => (
    <EtScreen
      {...screen}
      setup={readEt(storage, profile, name)}
      licence={ET_LICENCE}
      keep={(setup) => keepEt(storage, profile, setup)}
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
