// The site's page for playing a Quake III Arena server: the web client's Quake III Arena screen, in the page every game that
// connects by itself has (direct/sitePage.tsx). scripts/page.ts bundles it, apart from Counter-Strike's page.
import "../../../play/src/quake3/page.scss";
import "../costume/quake3.scss";
import { Quake3Offline } from "@/components/quake3/Quake3Offline";
import { Quake3Screen } from "@/components/quake3/Quake3Screen";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { ownFileFor } from "@/lib/quake3/ownFile";
import { loadServer } from "@/lib/quake3/server";
import { openSession } from "@/lib/quake3/session";
import { keepSetup, readSetup } from "@/lib/quake3/setup";
import { quake3 } from "../../../server/src/games/quake3/game.ts";
import { ID_LICENCE } from "../../../server/src/games/quake3/licence.ts";
import { startSitePage } from "../direct/sitePage";

await startSitePage(
  {
    id: "quake3",
    modes: quake3.modes,
    load: loadServer,
    Offline: Quake3Offline,
  },
  async ({ server, store, listPacks, storage, screen, session }) => (
    <Quake3Screen
      {...screen}
      setup={readSetup(storage)}
      own={await ownFileFor(server, listPacks, store)}
      licence={ID_LICENCE}
      keep={(setup) => keepSetup(storage, setup)}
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
