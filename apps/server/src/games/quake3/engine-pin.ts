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
  release: 'engine-2026-12-31',
  commit: '78396c4a4e5da144bd85d4a52cd1a51617bdf5eb',
  files: {
    'ioq3ded-linux-x64.tar.gz': {
      size: 746871,
      sha256: 'f141a95b822dbe394a190bdce2a65863993101faa3abd0ddda2a30202e840797'
    },
    'ioq3ded-macos.tar.gz': {
      size: 1017142,
      sha256: '99cfc10b789e7e5e055350d2441fbd344affe1c7c015bb256a23b91e3a420a93'
    },
    'ioq3ded-windows-x64.tar.gz': {
      size: 705850,
      sha256: 'd1a1d2a71447165fe18b70021c460a870ac3410d46b6be144db8e559e1520d18'
    },
    'ioquake3-web.tar.gz': {
      size: 985583,
      sha256: '5232daf1c2ba9e8308a31f5d6f840e5a253cac9c397fd243becd90a156112aab'
    }
  }
}
