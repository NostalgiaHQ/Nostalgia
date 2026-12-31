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
  release: 'engine-2026-12-31.2',
  commit: 'd385aab994314cf97e8ae89d5756a2a0220c363d',
  files: {
    'etlded-linux-x64.tar.gz': {
      size: 17768655,
      sha256: '2c1dfebd26dd28a71f0d12f516313c60d247796c24478bca14c17a069851f5bc'
    },
    'etlded-macos.tar.gz': {
      size: 18495173,
      sha256: 'd974c159d0d24f8a39f3f5a1c952e2f89d785f6a3d26a7e2c8ff41577191d93f'
    },
    'etlded-windows-x64.tar.gz': {
      size: 17713489,
      sha256: '9125cc6e95a6675cfb3c20d04128f499c3512916f4b16ca656752ad079ac6d1c'
    },
    'etlegacy-web.tar.gz': {
      size: 1184172,
      sha256: 'b5b0c8dd815846b38df40e7a76e7cc3e983d4b2eb24a34ff4dfd5e52c309a5c6'
    }
  }
}
