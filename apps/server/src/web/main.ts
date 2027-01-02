// The Docker image's entry: Nostalgia Server's servers (main/fleet.ts) and its web server. Bundled to dist-web/web.cjs,
// next to the pages in dist-web/web/ and, when the image has them, the play pages in dist-web/play/ (apps/play). Quake III
// Arena's, OpenArena's and Enemy Territory's are folders of their own there, quake3/, openarena/ and et/: the play/ of such
// a server serves its page's files and what the page asks for (games/<game>/play.ts).
//   NOSTALGIA_DATA      the data volume: settings, the engine folders and each game's own files (default /data)
//   NOSTALGIA_ENGINE    the engine the image was built with (default /opt/nostalgia-game-server/engine-v1)
//   NOSTALGIA_AMXX      the AMX Mod X bundle (default /opt/nostalgia-game-server/<bundle name>)
//   NOSTALGIA_MAP_PACK  Nostalgia's map pack (default /opt/nostalgia-game-server/map-pack)
//   NOSTALGIA_WEB_PORT  the web server's TCP port, which no game server may take (default 8080)
//   NOSTALGIA_STEAMCMD  SteamCMD, for downloading the game data (default /opt/steamcmd/steamcmd.sh, where the image has it)
//   NOSTALGIA_STEAM_TOOL DepotDownloader, for downloading a game the host owns on Steam (default
//                    /opt/depotdownloader/DepotDownloader, where the image has it)
//   NOSTALGIA_GAME_DATA set to steam to download Counter-Strike's missing game data at start, for hosts that never open
//                    the page
//   NOSTALGIA_LISTED    set to 0 to keep the server off Xash3D's master servers and the site's list (listed by default)
//   NOSTALGIA_REGISTRY  the site's server list, which a listed server registers with; 0 keeps it off that list only
//   NOSTALGIA_ADDRESS   the address players reach this host at (an IP address or a name), for their map downloads
//   NOSTALGIA_VERSION   the image's version, which the list and the version check use (set when the image is built)
import fs from 'node:fs'
import path from 'node:path'
import * as amxx from '../games/goldsrc/amxx.ts'
import type { Controller } from '../main/controller.ts'
import { createFleet, serverPaths } from '../main/fleet.ts'
import { SKIES } from '../../../../packages/content/src/skies.ts'
import { GITHUB_RELEASES } from '../../../../packages/protocol/src/githubReleases.ts'
import { hasGameData } from '../games/cs16/game-folder.ts'
import type { GameId } from '../shared/games.ts'
import { PACK_FILES, PACK_FOLDER, packAt } from '../games/cs16/map-pack.ts'
import { createEtPlay, playServer as etPlayServer } from '../games/et/play.ts'
import { createOpenArenaPlay, playServer as openArenaPlayServer } from '../games/openarena/play.ts'
import { createQuake3Play, playServer as quake3PlayServer } from '../games/quake3/play.ts'
import { editionPlayed } from '../games/quake3/run.ts'
import { volumeFolder } from '../main/game-folders.ts'
import { driverOf } from '../main/games.ts'
import { createServices, servicesPort } from '../main/services.ts'
import { registryUrl } from '../main/registry.ts'
import { createAdminLock } from './admin-lock.ts'
import { createWebServer } from './http.ts'
import { BUNDLES, loadPlay, playFolders, type PlayHost, playServer, webMod } from './play.ts'
import { imageEngine, seedEngine } from './seed.ts'

const data = process.env.NOSTALGIA_DATA ?? '/data'
const admin = createAdminLock(data)
const folder = (id: GameId): string => volumeFolder(data, id)
const seed = process.env.NOSTALGIA_ENGINE ?? '/opt/nostalgia-game-server/engine-v1'
const quake3Seed = process.env.NOSTALGIA_QUAKE3_SEED ?? '/opt/nostalgia-game-server/quake3-engine-v1'
const etSeed = process.env.NOSTALGIA_ET_SEED ?? '/opt/nostalgia-game-server/et-engine-v1'
const openarenaSeed = process.env.NOSTALGIA_OPENARENA_SEED ?? '/opt/nostalgia-game-server/openarena-engine-v1'
const port = Number(process.env.NOSTALGIA_WEB_PORT ?? 8080)
if (port === servicesPort()) throw Error('Use different ports for NOSTALGIA_SERVICES_PORT and NOSTALGIA_WEB_PORT.')
const steamcmd = process.env.NOSTALGIA_STEAMCMD ?? '/opt/steamcmd/steamcmd.sh'
const steamTool = process.env.NOSTALGIA_STEAM_TOOL ?? '/opt/depotdownloader/DepotDownloader'
const pack = packAt(process.env.NOSTALGIA_MAP_PACK ?? path.join('/opt/nostalgia-game-server', PACK_FOLDER))

/** Each server's play page, made the first time it's asked for. */
const plays = new Map<number, { folder: string | null; host?: PlayHost }>()
// The container's log shows each server's console too, from the lines written while its controller started.
const attach = (id: number, controller: Controller) => {
  const line = (message: string) => console.log(`[server ${id}] ${message}`)
  for (const { message } of controller.server.logs) line(message)
  controller.server.on('log', ({ message }: { message: string }) => line(message))
}
const services = createServices(servicesPort(), registryUrl(process.env.NOSTALGIA_REGISTRY))
const fleet = createFleet({
  data,
  folder,
  webPort: port,
  steam: fs.existsSync(steamcmd) ? [steamcmd] : undefined,
  steamTool: fs.existsSync(steamTool) ? [steamTool] : undefined,
  host: {
    bundle: amxx.supported
      ? (process.env.NOSTALGIA_AMXX ?? path.join('/opt/nostalgia-game-server', amxx.bundleName))
      : null,
    pack,
    packFetch: fetch,
    hasTray: false,
    // In a container the game data is in the volume (`folder`), and the servers listen on every interface: Docker's
    // port mapping decides who reaches them. They are listed on the master servers unless the host says not to.
    // Docker can't tell who is local: every player, and the host too, arrives from the gateway's address.
    fixed: { lan: true, listed: process.env.NOSTALGIA_LISTED !== '0', localAdmin: false },
    services,
    directDir: path.join(__dirname, 'direct'),
    registry: registryUrl(process.env.NOSTALGIA_REGISTRY),
    version: process.env.NOSTALGIA_VERSION ?? 'dev',
    install: 'docker',
    releases: GITHUB_RELEASES,
    address: process.env.NOSTALGIA_ADDRESS || undefined
  },
  // Each server writes into its engine folder (configs, AMX Mod X, plugin data), so each has its own copy of the
  // image's engine in the volume, copied again when the image's engine changes.
  seed: (root, id) => {
    const from = imageEngine(id, {
      cs16: seed,
      quake3: quake3Seed,
      hldm: seed,
      dod: seed,
      et: etSeed,
      openarena: openarenaSeed
    })
    if (from && seedEngine(from, root)) console.log(`Nostalgia Server: copied the image's engine to ${root}.`)
  },
  attach,
  detach: id => plays.delete(id)
})

/** A GoldSrc game's play page: the game client apps/play builds, where the image has it. */
function goldSrcPlay(id: number, controller: Controller, pack: string | null): PlayHost | undefined {
  const { game, folder } = controller.settings()
  const mod = webMod(driverOf(game).mod)
  return (
    mod &&
    loadPlay({
      ...playFolders({
        dir: path.join(__dirname, 'play'),
        mod,
        folder,
        root: serverPaths(data, id).root,
        packFiles: pack && path.join(pack, PACK_FILES)
      }),
      skies: path.join(__dirname, 'direct', SKIES),
      bundles: path.join(data, BUNDLES),
      running: () => playServer({ state: controller.server.state, settings: controller.settings() }),
      run: () => controller.server.run
    })
  )
}

/** Quake III Arena's play page: its own page, where the image has it, the server, and the packs a player's game needs. */
function quake3Play(id: number, controller: Controller): PlayHost {
  return createQuake3Play({
    page: path.join(__dirname, 'play', 'quake3'),
    where: () => {
      const settings = controller.settings()
      return {
        folder: settings.folder,
        root: serverPaths(data, id).root,
        edition: editionPlayed(controller.server.run, settings.folder),
        // A server that changed its game has no players of this one left to send files to.
        playerFiles: settings.game === 'quake3' ? settings.playerFiles : 'own'
      }
    },
    running: () => {
      const { state, run } = controller.server
      const settings = controller.settings()
      return settings.game === 'quake3'
        ? quake3PlayServer({ state, settings, edition: editionPlayed(run, settings.folder) })
        : null
    }
  })
}

/** Enemy Territory's play page, likewise: its own page, where the image has it, the server and its packs. */
function etPlay(id: number, controller: Controller): PlayHost {
  return createEtPlay({
    page: path.join(__dirname, 'play', 'et'),
    where: () => ({ folder: controller.settings().folder, root: serverPaths(data, id).root }),
    running: () => {
      const settings = controller.settings()
      return settings.game === 'et' ? etPlayServer({ state: controller.server.state, settings }) : null
    }
  })
}

/** OpenArena's play page: its own page, where the image has it, the server, and the packs a player's game needs. */
function openArenaPlay(id: number, controller: Controller): PlayHost {
  return createOpenArenaPlay({
    page: path.join(__dirname, 'play', 'openarena'),
    where: () => {
      const { game, folder } = controller.settings()
      // A server that changed its game has no players of this one left to send files to.
      return { folder: game === 'openarena' ? folder : '', root: serverPaths(data, id).root }
    },
    running: () => {
      const settings = controller.settings()
      return settings.game === 'openarena' ? openArenaPlayServer({ state: controller.server.state, settings }) : null
    }
  })
}

/** How each game's play page is made. */
const PLAY: Readonly<
  Record<GameId, (id: number, controller: Controller, pack: string | null) => PlayHost | undefined>
> = {
  cs16: goldSrcPlay,
  quake3: quake3Play,
  hldm: goldSrcPlay,
  dod: goldSrcPlay,
  et: etPlay,
  openarena: openArenaPlay
}

function play(id: number): PlayHost | undefined {
  const controller = fleet.get(id)
  if (!controller) return undefined
  const folder = controller.pack()
  const cached = plays.get(id)
  if (cached?.folder === folder) return cached.host
  const host = PLAY[controller.settings().game](id, controller, folder)
  // The page asks for a ticket as it joins: the game's packets then go over the WebTransport bridge, whatever the game.
  if (host) {
    host.connect = origin => {
      const { state, run } = controller.server
      return state.status === 'Online' && run ? services.localPlay(run.settings.port, origin) : undefined
    }
    host.joinCheck = controller.joinCheck
  }
  plays.set(id, { folder, host })
  return host
}

const server = createWebServer(
  {
    handlers: fleet.handlers,
    events: fleet.events,
    server: id => fleet.get(id),
    upload: fleet.upload,
    first: () => fleet.ids()[0]
  },
  path.join(__dirname, 'web'),
  play,
  admin
)
server.listen(port, () =>
  console.log(
    `Nostalgia Server: the control page is at http://localhost:${port}/ (port ${port} in the container)` +
      (fs.existsSync(path.join(__dirname, 'play', 'host.cjs')) ? ', with a play page for each server.' : '.')
  )
)
// The servers that were running when the container stopped start again, before a download that would hold them back.
void fleet.resume()
if (process.env.NOSTALGIA_GAME_DATA === 'steam' && !hasGameData(folder('cs16'))) {
  // A failed download is in the log already; the page offers it again.
  void Promise.resolve(fleet.handlers.downloadGame({ game: 'cs16' })).catch(() => {})
}

let stopping = false
async function stop(signal: string): Promise<void> {
  if (stopping) return
  stopping = true
  console.log(`Nostalgia Server: ${signal}, stopping.`)
  server.close()
  server.closeAllConnections()
  await fleet.close()
  process.exit(0)
}
process.on('SIGTERM', () => void stop('SIGTERM'))
process.on('SIGINT', () => void stop('SIGINT'))
