import type { NostalgiaApi } from '../shared/types.ts'

declare global {
  interface Window {
    /** The API the sandboxed preload exposes (src/preload/preload.ts). */
    nostalgia: NostalgiaApi
  }
}
