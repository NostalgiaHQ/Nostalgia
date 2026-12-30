// The server library of a game whose own we build (hl_amd64.so and its like), which native/build.py makes from an open
// copy of the game's code. It ships beside the engine, in the bundle AMX Mod X is in, and goes into a server's engine
// folder as the server starts, so a new version of Nostalgia Server brings its own.
import fs from 'node:fs'
import path from 'node:path'
import type { Mod } from './query.ts'

const EXTENSIONS: Readonly<Partial<Record<NodeJS.Platform, string>>> = { darwin: 'dylib', linux: 'so', win32: 'dll' }

export type GameLibrary = {
  /** The bundle's folder for it, and for what else is built for this game. */
  folder: string
  /** The name the engine looks for on this system, from the game's own `dlls/<base>`. */
  fileName(platform?: NodeJS.Platform, arch?: string): string | undefined
  /** The bundle or the engine folder has the library: on macOS the engine's own download may bring one too. */
  has(root: string, bundle: string | null): boolean
  /** Puts the bundle's library in the engine folder, unless that one is there. Throws when neither has any. */
  install(root: string, bundle: string | null): void
}

const there = (file: string | undefined): file is string => !!file && fs.existsSync(file)

/** The library of the game in the folder `mod`, called `base` there, which is `name` to the host. */
export function gameLibrary(mod: Mod, folder: string, base: string, name: string): GameLibrary {
  const fileName = (platform = process.platform, arch: string = process.arch) => {
    const extension = EXTENSIONS[platform]
    return extension && `${base}_${arch === 'x64' ? 'amd64' : arch}.${extension}`
  }
  const file = fileName()
  const installedAt = (root: string) => file && path.join(root, mod, 'dlls', file)
  const bundledAt = (bundle: string | null) => (file && bundle ? path.join(bundle, folder, file) : undefined)
  return {
    folder,
    fileName,
    has: (root, bundle) => there(bundledAt(bundle)) || there(installedAt(root)),
    install(root, bundle) {
      const from = bundledAt(bundle)
      const to = installedAt(root)
      if (there(from) && to) {
        if (there(to) && fs.readFileSync(from).equals(fs.readFileSync(to))) return
        fs.mkdirSync(path.dirname(to), { recursive: true })
        fs.copyFileSync(from, to)
      } else if (!there(to)) throw Error(`This build of Nostalgia Server lacks ${name}'s game library.`)
    }
  }
}
