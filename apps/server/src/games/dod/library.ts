// Day of Defeat's server library, from a restored copy of its code on Valve's SDK (native/dayofdefeat.py).
import { gameLibrary } from '../goldsrc/game-library.ts'

/** The bundle's folder for it. */
export const BUNDLE_FOLDER = 'dayofdefeat'

export const library = gameLibrary('dod', BUNDLE_FOLDER, 'dod', 'Day of Defeat')
