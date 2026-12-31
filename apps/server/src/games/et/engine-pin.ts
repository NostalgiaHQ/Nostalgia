// The build of ET: Legacy this version of Nostalgia Server installs: a release of our fork of it
// (github.com/NostalgiaHQ/Nostalgia-etlegacy), built by the fork's CI from the commit named here: the server and its game
// code for each system, the pack players' games need, and the browser client, which only plays on servers of its own
// release. Each file is checked by the size and SHA-256 here. scripts/pin-et-engine.ts writes this file: update it by
// hand, after testing the new build, and never delete a release a version of Nostalgia Server names.
import type { ForkRelease } from '../pinned-engine.ts'

export const ET_ENGINE_REPOSITORY = 'NostalgiaHQ/Nostalgia-etlegacy'

export const ET_ENGINE_RELEASES = `https://github.com/${ET_ENGINE_REPOSITORY}/releases/download`

/** The release's folder in the backup (src/main/backup.ts), apart from the other engines' releases of the same date. */
export const etBackupFolder = (release: string): string => `etlegacy-${release}`

export const ET_ENGINE_PIN: ForkRelease = {
  release: 'engine-2026-12-31',
  commit: '5c0f2bfff390695ce9d1934cae42e1b5426886be',
  files: {
    'etlded-linux-x64.tar.gz': {
      size: 17768907,
      sha256: '1b234bb4d9bcd3b229110efc65cf560ce37951316f609cf2eab5129215c1ec38'
    },
    'etlded-macos.tar.gz': {
      size: 18493913,
      sha256: '93d2a34afe706ad4351555e156d3f2cb8c2a039c863324d0e98b66ce0119c6bb'
    },
    'etlded-windows-x64.tar.gz': {
      size: 17710807,
      sha256: 'a12cede9cf9de85fa7bb0836ad4284746401f131f59d8848258b9bc664b297b8'
    },
    'etlegacy-web.tar.gz': {
      size: 1183427,
      sha256: 'd1c9ee46546343c26e7d9010d23010e3d7e83e64e7c8b87be301c47059056c48'
    }
  }
}
