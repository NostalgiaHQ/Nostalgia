// Counter-Strike's files from Steam, Half-Life's among them.
import { noSteam, steamDownload, type SteamGame } from '../goldsrc/steam.ts'
import { hasGameData } from './game-folder.ts'

const CSTRIKE: SteamGame = {
  mod: 'cstrike',
  has: hasGameData,
  brings: 'Half-Life and Counter-Strike',
  size: 'about 600 MB',
  name: 'Counter-Strike 1.6',
  holds: 'valve and cstrike'
}

/** What a host without SteamCMD is told when asked to download the game data. */
export const NO_STEAM = noSteam(CSTRIKE)

type Rest = Parameters<typeof steamDownload> extends [SteamGame, ...infer R] ? R : never
/** Downloads them into a folder with SteamCMD (goldsrc/steam.ts). */
export const downloadGame = (...rest: Rest): Promise<void> => steamDownload(CSTRIKE, ...rest)
