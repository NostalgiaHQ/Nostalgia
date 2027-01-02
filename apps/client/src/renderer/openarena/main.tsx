// OpenArena's page (openarena.html): the web app's screen for the game, with the character the profile has, in the page every
// game that connects by itself has in the window (directPage.tsx).
import "../../../../play/src/quake3/page.scss";
import "../../../../play/src/openarena/fonts.scss";
import { OpenArenaOffline } from "@/components/openarena/OpenArenaOffline";
import { OpenArenaScreen } from "@/components/openarena/OpenArenaScreen";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { loadServer, placeIn } from "@/lib/openarena/server";
import { openSession } from "@/lib/openarena/game";
import { ART } from "../pictures";
import { openarena } from "../../../../server/src/games/openarena/game.ts";
import { GPL } from "../../../../server/src/games/openarena/licence.ts";
import { startClientPage } from "../directPage";
import { keepOpenArena, readOpenArena } from "./settings";

await startClientPage(
  {
    id: "openarena",
    modes: openarena.modes,
    unknownMode: "OpenArena",
    firstMode: "oaffa",
    load: loadServer,
    Offline: OpenArenaOffline,
  },
  ({ ask, storage, profile, name, screen, session }) => (
    <OpenArenaScreen
      {...screen}
      art={ART}
      setup={readOpenArena(storage, profile, name)}
      licence={GPL}
      keep={(setup) => keepOpenArena(storage, profile, setup)}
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
