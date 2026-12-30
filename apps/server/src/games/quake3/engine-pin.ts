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
  release: 'engine-2026-12-30.3',
  commit: '1a382706b13ee0e74d22ff49ad8647506017ad2f',
  files: {
    'ioq3ded-linux-x64.tar.gz': {
      size: 746914,
      sha256: '124d99efc679ecb1c76ce6c38c853a1dbb3d8a710b78791444f2d54176d475ce'
    },
    'ioq3ded-macos.tar.gz': {
      size: 1017147,
      sha256: '17cac788e0a74f4af7328ca4255dac0733a7364acdaf60584c9d8de0974aad2e'
    },
    'ioq3ded-windows-x64.tar.gz': {
      size: 705842,
      sha256: 'f24e6dd2da111f6f309d22a18cd0c169474b769aa8117ccd297e01603247d60e'
    },
    'ioquake3-web.tar.gz': {
      size: 983911,
      sha256: '9df84c653f0d2a52ea44b97a40d514d5ce4cc293e251ed6253a231ca400e1cf7'
    }
  }
}
