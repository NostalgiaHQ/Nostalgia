// The build of ioquake3 this version of Frag16 Server installs: a release of our fork of it
// (github.com/NostalgiaHQ/Nostalgia-ioquake3), built by the fork's CI from the commit named here. Each file is checked
// by the size and SHA-256 here. scripts/pin-quake3-engine.ts writes this file: update it by hand, after testing the
// new build, and never delete a release a version of Frag16 Server names.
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
  release: 'engine-2026-12-26',
  commit: '378a21db1ca6c2c1ca61aa31ad912664fd8467d2',
  files: {
    'ioq3ded-linux-x64.tar.gz': {
      size: 744750,
      sha256: '242b506feae80918cc5e425c442ae1d0ca4122ecb8876cece8a68625814a37b9'
    },
    'ioq3ded-macos.tar.gz': {
      size: 1014514,
      sha256: '996385156fbc621468ee6ae854eedf2ad1d3488f3cff75e2420cceba95747631'
    },
    'ioq3ded-windows-x64.tar.gz': {
      size: 702959,
      sha256: '6fa04308a010ea7a577674de27fe2116b73a61c48dced4061ef7a0f5ca4996b6'
    },
    'ioquake3-web.tar.gz': {
      size: 983209,
      sha256: '2c006dfeef6bc269563264155cb615968cb725f915e459681f9d817538d9bf59'
    }
  }
}
