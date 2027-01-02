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
  release: 'engine-2027-01-02',
  commit: '025a354e778a8395bb0ea5ff3af55025e76a79c9',
  files: {
    'etlded-linux-x64.tar.gz': {
      size: 17826773,
      sha256: 'c31950f36924ad11f4f2a5a89ebb1e89b0de366dec40f619d7725cab1da929df'
    },
    'etlded-macos.tar.gz': {
      size: 18593155,
      sha256: '99f3150d65fbff05e46553b1e461314bfc2a6c223ebff435ad565de4e415af01'
    },
    'etlded-windows-x64.tar.gz': {
      size: 17765415,
      sha256: 'e1491732934ef9a924b1beabb73f76d69a3f249297c308491a31fbc09bbfdeb5'
    },
    'etlegacy-web.tar.gz': {
      size: 1183750,
      sha256: 'c66d303bed154b706df6f897fea8a690db9fe4ec64887e962e10cbd678e9946a'
    }
  }
}
