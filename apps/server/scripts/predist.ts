// Runs before `npm run dist`: fresh icons, AMX Mod X where it can be built (Apple Silicon, Linux x64, Windows x64), and
// Nostalgia's map pack, which every app ships.
import { supported } from '../src/games/goldsrc/amxx.ts'
import { prepareAmxx } from './build-amxx.ts'
import { BUILD_FOLDER, fetchPack } from './fetch-maps.ts'
import { renderIcons } from './icons.ts'

renderIcons()
if (supported) prepareAmxx(!!process.env.NOSTALGIA_AMXX_BUILT)
await fetchPack(BUILD_FOLDER)
