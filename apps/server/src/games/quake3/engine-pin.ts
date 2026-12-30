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
  release: 'engine-2026-12-30.2',
  commit: '7855b8afe6b6ef7612ad78ba6fa96873f3e35afb',
  files: {
    'ioq3ded-linux-x64.tar.gz': {
      size: 746218,
      sha256: 'ade91c2257c7dc89698e60559d5598cae0594e91cc881c322f55938af807e1c7'
    },
    'ioq3ded-macos.tar.gz': {
      size: 1016446,
      sha256: 'e150d826080294482f9f0fad34fc17b7c8e68ca0938aad342e2307f25334b84a'
    },
    'ioq3ded-windows-x64.tar.gz': {
      size: 705102,
      sha256: '067b56aa795609722595a005a9b78b2fe4d2c7e7deb04a971f00930f5d04b4aa'
    },
    'ioquake3-web.tar.gz': {
      size: 983923,
      sha256: 'e101dcfaf9f7da9f4f81001265aadb5a51af670ea4da08d17c7649ddf5efdd15'
    }
  }
}
