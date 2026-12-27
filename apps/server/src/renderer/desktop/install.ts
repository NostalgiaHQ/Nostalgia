// Puts the desktop app's API where the shared parts look for it. The page's entry imports it before those parts; modules
// run in import order.
import { desktopApi } from './api.ts'

window.nostalgia = desktopApi
