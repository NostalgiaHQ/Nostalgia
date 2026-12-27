// The build of ioquake3 this version of Nostalgia Server installs: a release of our fork of it
// (github.com/NostalgiaHQ/Nostalgia-ioquake3), built by the fork's CI from the commit named here. Each file is checked
// by the size and SHA-256 here. scripts/pin-quake3-engine.ts writes this file: update it by hand, after testing the
// new build, and never delete a release a version of Nostalgia Server names.
import type { PinnedFile } from '../../main/engine-pin.ts'

export type Quake3EnginePin = {
  /** The release's tag on the fork. */
  release: string
  /** The fork's commit the release was built from. */
  commit: string
  files: Readonly<Record<string, PinnedFile>>
}

export const QUAKE3_ENGINE_REPOSITORY = 'NostalgiaHQ/Nostalgia-ioquake3'

export const QUAKE3_ENGINE_RELEASES = `https://github.com/${QUAKE3_ENGINE_REPOSITORY}/releases/download`

/** The release's folder in the backup (src/main/backup.ts), apart from the Xash3D releases of the same date. */
export const quake3BackupFolder = (release: string): string => `ioquake3-${release}`

export const QUAKE3_ENGINE_PIN: Quake3EnginePin = {
  release: 'engine-2026-12-27',
  commit: 'daa163adc2e747e4905c435168c7207ec1b7db2f',
  files: {
    'ioq3ded-linux-x64.tar.gz': {
      size: 744742,
      sha256: '64de3b416568d5b8080aa03586cd2cd099a86ffff994772b53eb8d3638189449'
    },
    'ioq3ded-macos.tar.gz': {
      size: 1014512,
      sha256: '51993a66fa6e044e636ecd3587b66131400f7e3027f8f82c3f3540fcf58cabe2'
    },
    'ioq3ded-windows-x64.tar.gz': {
      size: 703458,
      sha256: '048175714cebbd5540df77da40302ca1f4a392bb03a8870b947ed7b0fa3315df'
    },
    'ioquake3-web.tar.gz': {
      size: 983484,
      sha256: '136f93f0de9d6d63658e42677a3ed312dd9b2feebcf8b3915d371563e1fc4ffe'
    }
  }
}
