// Every game's main-process side, by its id. A new game adds its driver here and its entry in shared/games.ts.
import { cs16Driver } from '../games/cs16/driver.ts'
import { dodDriver } from '../games/dod/driver.ts'
import type { GameDriver } from '../games/driver.ts'
import { etDriver } from '../games/et/driver.ts'
import { hldmDriver } from '../games/hldm/driver.ts'
import { openArenaDriver } from '../games/openarena/driver.ts'
import { quake3Driver } from '../games/quake3/driver.ts'
import type { GameId, Settings } from '../shared/games.ts'

export type { GameDriver }

const drivers: Readonly<Record<GameId, GameDriver<Settings>>> = {
  cs16: cs16Driver,
  quake3: quake3Driver,
  hldm: hldmDriver,
  dod: dodDriver,
  et: etDriver,
  openarena: openArenaDriver
}

export const driverOf = (game: GameId): GameDriver<Settings> => drivers[game]
