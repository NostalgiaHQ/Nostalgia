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
  release: 'engine-2026-12-26.2',
  commit: 'bece7123d2fc1d5fb3a90f154d7a4465946d13a4',
  files: {
    'ioq3ded-linux-x64.tar.gz': {
      size: 744748,
      sha256: 'f6bafd4842151be48f15276113b12b4d4e238c6e163baa34feecf4045e15be42'
    },
    'ioq3ded-macos.tar.gz': {
      size: 1014507,
      sha256: '07bb9fd6da9501705cd478a01806137526f3c0f449d1f7e77b7f0991b00623e2'
    },
    'ioq3ded-windows-x64.tar.gz': {
      size: 702957,
      sha256: 'e026e33da04180abf3e09016193e230969afed4cb379f99dc056f357c558cf6c'
    },
    'ioquake3-web.tar.gz': {
      size: 983470,
      sha256: '4133fb82506f12dd41512ac8e631b4fe790c27c354c8c9bce631cf0f90f4f461'
    }
  }
}
