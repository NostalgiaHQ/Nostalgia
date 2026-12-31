// Nostalgia Server's page for playing an OpenArena server: the web client's OpenArena screen, joining the server it is
// served by over WebTransport. scripts/build.ts bundles it, apart from the other games' pages.
import { createRoot } from "react-dom/client";
import "../quake3/page.scss";
import "./fonts.scss";
import { OpenArenaOffline } from "@/components/openarena/OpenArenaOffline";
import { OpenArenaScreen } from "@/components/openarena/OpenArenaScreen";
import { openSession } from "@/lib/openarena/game";
import { loadServer, placeIn } from "@/lib/openarena/server";
import { keepSetup, readSetup } from "@/lib/openarena/setup";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { openarena } from "../../../server/src/games/openarena/game.ts";
import { GPL } from "../../../server/src/games/openarena/licence.ts";
import { dressPage, get, openPage } from "../page/arena";
import { backTo } from "../page/back";
import { playSupport } from "../page/support";
import { ART } from "./art";

const exit = backTo(location.search);
const root = createRoot(document.getElementById("root")!);
const unsupported = playSupport(window.isSecureContext, typeof WebTransport !== "undefined");
const load = unsupported ?? (await loadServer(get));
if (load.kind === "offline") root.render(<OpenArenaOffline message={load.message} exit={exit} />);
else {
  const { server } = load;
  const mode = openarena.modes.find(({ id }) => id === server.mode);
  dressPage(server);
  const { storage, screen, session } = openPage("openarena", server, loadServer);
  root.render(
    <OpenArenaScreen
      {...screen}
      server={{ ...server, modeName: mode?.name ?? "OpenArena" }}
      picture={mode?.picture ? `${ART}/${mode.picture}.webp` : null}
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
          place: async () => placeIn(await loadServer(get)),
        })
      }
      exit={exit}
    />,
  );
}
