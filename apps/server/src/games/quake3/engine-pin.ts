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
  release: 'engine-2026-12-29',
  commit: '84fd8420f8281f14d3739618952c64ae99ff2299',
  files: {
    'ioq3ded-linux-x64.tar.gz': {
      size: 744756,
      sha256: '0e855ede4559f7a36e178e132def79c2cc54346cc2614bb28b3bd2de7b37262b'
    },
    'ioq3ded-macos.tar.gz': {
      size: 1014528,
      sha256: 'cbb37f229de9fa3cfbdd4efdd50a8190131f729ef795e1e37c919721ccf60163'
    },
    'ioq3ded-windows-x64.tar.gz': {
      size: 703468,
      sha256: '79640cf2c73baab03b895807d21913f575c90015bcd00a0d95aee380b9f08969'
    },
    'ioquake3-web.tar.gz': {
      size: 983920,
      sha256: '9652bf78f9ea9a39caeb5d187d86b4882fa2e1beee747c5ffb4b866ced5de710'
    }
  }
}
