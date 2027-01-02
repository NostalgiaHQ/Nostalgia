// Quake III Arena's page (quake3.html): the web app's screen for the game, in the page every game that connects by itself has
// in the window (directPage.tsx).
import "../../../../play/src/quake3/page.scss";
import { Quake3Offline } from "@/components/quake3/Quake3Offline";
import { Quake3Screen } from "@/components/quake3/Quake3Screen";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { ownFileFor } from "@/lib/quake3/ownFile";
import { loadServer } from "@/lib/quake3/server";
import { openSession } from "@/lib/quake3/session";
import { quake3 } from "../../../../server/src/games/quake3/game.ts";
import { ID_LICENCE } from "../../../../server/src/games/quake3/licence.ts";
import { startClientPage } from "../directPage";
import { keepQuake3, readQuake3 } from "./settings";

await startClientPage(
  {
    id: "quake3",
    modes: quake3.modes,
    firstMode: "q3ffa",
    load: loadServer,
    Offline: Quake3Offline,
  },
  async ({ server, store, listPacks, storage, profile, name, screen, session }) => (
    <Quake3Screen
      {...screen}
      setup={readQuake3(storage, profile, name)}
      own={await ownFileFor(server, listPacks, store)}
      licence={ID_LICENCE}
      keep={(setup) => keepQuake3(storage, profile, setup)}
      open={(setup, box, canvas, serverPassword) =>
        openSession({
          ...session(),
          setup,
          serverPassword,
          box,
          fetchEngine: (signal) => fetchEngine(location.href, signal),
          startEngine: (program, size, packs, hooks) => startEngine(program, canvas, size, packs, hooks),
        })
      }
    />
  ),
);
