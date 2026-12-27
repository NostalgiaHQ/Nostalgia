import type { DesktopBridge } from '../shared/desktop.ts'
import type { NostalgiaApi } from '../shared/types.ts'

declare global {
  interface Window {
    /** The calls and news of the server the page shows, which each page installs (docker/install.ts, desktop/install.ts). */
    nostalgia: NostalgiaApi
    /** What the sandboxed preload exposes in the desktop app (src/preload/preload.ts). */
    nostalgiaDesktop: DesktopBridge
  }
}
