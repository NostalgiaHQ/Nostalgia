// Nostalgia Server's page for playing a Quake III Arena server: the web client's Quake III Arena screen, joining the server
// it is served by over WebTransport. scripts/build.ts bundles it, apart from Counter-Strike's page.
import { createRoot } from "react-dom/client";
import "./page.scss";
import { Quake3Offline } from "@/components/quake3/Quake3Offline";
import { Quake3Screen } from "@/components/quake3/Quake3Screen";
import { fetchEngine, startEngine } from "@/lib/quake3/engine";
import { ownFileFor } from "@/lib/quake3/ownFile";
import { listPacks } from "@/lib/shared/packs";
import { loadServer } from "@/lib/quake3/server";
import { openSession } from "@/lib/quake3/session";
import { keepSetup, readSetup } from "@/lib/quake3/setup";
import { quake3 } from "../../../server/src/games/quake3/game.ts";
import { ID_LICENCE } from "../../../server/src/games/quake3/licence.ts";
import { dressPage, get, openPage } from "../page/arena";
import { backTo } from "../page/back";
import { playSupport } from "../page/support";
import { ART } from "./art";

/** How long the server has to list its packs before the page opens. It reads each once, the largest for a second. */
const LIST_MS = 15_000;

const exit = backTo(location.search);
const root = createRoot(document.getElementById("root")!);
const unsupported = playSupport(window.isSecureContext, typeof WebTransport !== "undefined");
const load = unsupported ?? (await loadServer(get));
if (load.kind === "offline") root.render(<Quake3Offline message={load.message} exit={exit} />);
else {
  const { server } = load;
  const mode = quake3.modes.find(({ id }) => id === server.mode);
  dressPage(server);
  const { storage, store, screen, session } = openPage("quake3", server, loadServer);
  const own = await ownFileFor(server, () => listPacks(get, AbortSignal.timeout(LIST_MS)), store);
  root.render(
    <Quake3Screen
      {...screen}
      server={{ ...server, modeName: mode?.name ?? "" }}
      picture={mode?.picture ? `${ART}/${mode.picture}.webp` : null}
      setup={readSetup(storage)}
      own={own}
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
      exit={exit}
    />,
  );
}
