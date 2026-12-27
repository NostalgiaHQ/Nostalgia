// Half-Life's server library (hl_amd64.so and its like), which native/build.py makes from FWGS's portable copy of
// Valve's SDK. It ships beside the engine, in the bundle AMX Mod X is in, and goes into a server's engine folder as the
// server starts, so a new version of Nostalgia Server brings its own.
import fs from 'node:fs'
import path from 'node:path'

/** The bundle's folder for it. */
export const BUNDLE_FOLDER = 'halflife'

const EXTENSIONS: Readonly<Partial<Record<NodeJS.Platform, string>>> = { darwin: 'dylib', linux: 'so', win32: 'dll' }

/** The name the engine looks for on this system, from the game's own `dlls/hl`. */
export function libraryName(platform = process.platform, arch = process.arch): string | undefined {
  const extension = EXTENSIONS[platform]
  return extension && `hl_${arch === 'x64' ? 'amd64' : arch}.${extension}`
}

const LIBRARY = libraryName()

/** Where the library is in an engine folder. */
const installedAt = (root: string): string | undefined => LIBRARY && path.join(root, 'valve', 'dlls', LIBRARY)
const bundledAt = (bundle: string | null): string | undefined =>
  LIBRARY && bundle ? path.join(bundle, BUNDLE_FOLDER, LIBRARY) : undefined

const there = (file: string | undefined): file is string => !!file && fs.existsSync(file)

/** The bundle or the engine folder has the library: on macOS the engine's own download brings one too. */
export const hasLibrary = (root: string, bundle: string | null): boolean =>
  there(bundledAt(bundle)) || there(installedAt(root))

/** Puts the bundle's library in the engine folder, unless that one is there. Throws when neither has any. */
export function installLibrary(root: string, bundle: string | null): void {
  const from = bundledAt(bundle)
  const to = installedAt(root)
  if (there(from) && to) {
    if (there(to) && fs.readFileSync(from).equals(fs.readFileSync(to))) return
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(from, to)
  } else if (!there(to)) throw Error("This build of Nostalgia Server lacks Half-Life's game library.")
}
