// Half-Life's server library, from FWGS's portable copy of Valve's SDK (native/halflife.py).
import { gameLibrary } from '../goldsrc/game-library.ts'

/** The bundle's folder for it. */
export const BUNDLE_FOLDER = 'halflife'

export const library = gameLibrary('valve', BUNDLE_FOLDER, 'hl', 'Half-Life')
export const { fileName: libraryName, has: hasLibrary, install: installLibrary } = library
