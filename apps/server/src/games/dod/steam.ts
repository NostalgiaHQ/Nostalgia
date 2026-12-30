// Day of Defeat's files from Steam, Half-Life's among them.
import { noSteam, steamDownload, type SteamGame } from '../goldsrc/steam.ts'
import { hasGameData } from './game-folder.ts'

const DOD: SteamGame = {
  mod: 'dod',
  has: hasGameData,
  brings: 'Half-Life and Day of Defeat',
  size: 'about 1 GB',
  name: 'Day of Defeat',
  holds: 'valve and dod'
}

/** What a host without SteamCMD is told when asked to download the game data. */
export const NO_STEAM = noSteam(DOD)

type Rest = Parameters<typeof steamDownload> extends [SteamGame, ...infer R] ? R : never
/** Downloads them into a folder with SteamCMD (goldsrc/steam.ts). */
export const downloadGame = (...rest: Rest): Promise<void> => steamDownload(DOD, ...rest)
