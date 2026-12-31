// The engine's own file system, in its memory: where the page puts the packs, and reads them again for its HUD.
import type { PackFile } from "./packFiles";

/** What the page uses of the file system Emscripten gives a program. */
export type EngineFiles = {
  mkdirTree(path: string): void;
  writeFile(path: string, data: Uint8Array, options?: { canOwn?: boolean }): void;
  open(path: string, flags: "r"): object;
  read(file: object, into: Uint8Array, offset: number, length: number, at: number): number;
  close(file: object): void;
};

/** A pack where the engine has it, read a part at a time. */
export const packIn = (FS: EngineFiles, path: string, size: number): PackFile => ({
  size,
  read(at, length) {
    const bytes = new Uint8Array(length);
    const file = FS.open(path, "r");
    try {
      FS.read(file, bytes, 0, length, at);
    } finally {
      FS.close(file);
    }
    return bytes;
  },
});
