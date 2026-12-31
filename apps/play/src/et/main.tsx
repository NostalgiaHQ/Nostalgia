// Nostalgia Server's page for playing an Enemy Territory server: the web client's screen for the game, joining the server it
// is served by over WebTransport. scripts/build.ts bundles it, apart from the other games' pages.
import { createRoot } from "react-dom/client";
import "./page.scss";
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
import { dressPage, get, openPage } from "../page/arena";
import { backTo } from "../page/back";
import { playSupport } from "../page/support";
import { ART } from "./art";

const exit = backTo(location.search);
const root = createRoot(document.getElementById("root")!);
// First of all, as nothing helps there: a phone would download the whole game and then have no keys for it.
const unsupported = hasMouse(window)
  ? playSupport(window.isSecureContext, typeof WebTransport !== "undefined")
  : ({ kind: "offline", message: NEEDS_MOUSE } as const);
const load = unsupported ?? (await loadServer(get));
if (load.kind === "offline") root.render(<EtOffline message={load.message} exit={exit} />);
else {
  const { server } = load;
  const mode = et.modes.find(({ id }) => id === server.mode);
  dressPage(server);
  const { storage, screen, session } = openPage("et", server, loadServer);
  root.render(
    <EtScreen
      {...screen}
      server={{ ...server, modeName: mode?.name ?? "" }}
      picture={mode ? `${ART}/${mode.picture}.webp` : null}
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
      exit={exit}
    />,
  );
}
