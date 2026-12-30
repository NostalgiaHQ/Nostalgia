// The file that gives a running server its join password. The password goes to an engine in no other way: any user of the
// computer can read a command line, and on Windows the engine writes each console command it gets into its log.
import fs from 'node:fs'
import path from 'node:path'

/** In the server's own game folder, which players can't download it from (main/downloads.ts serves no .cfg). */
export const PASSWORD_FILE = 'nostalgia_password.cfg'

/** The console line that has the engine take the password from the file, as it is now. */
export const READ_PASSWORD = `exec ${PASSWORD_FILE}`

/** Writes the line that sets the password into the game folder `folder`, for this user only. */
export function writePassword(folder: string, line: string): void {
  const file = path.join(folder, PASSWORD_FILE)
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(file, line + '\n', { mode: 0o600 })
  // A file from before keeps the rights it had.
  fs.chmodSync(file, 0o600)
}
