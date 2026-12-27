// Sandboxed preload: exposes a small, typed API to the renderer. Bundled to CommonJS, as sandboxed preloads require.
import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopBridge } from '../shared/desktop.ts'

async function invoke(channel: 'server' | 'fleet' | 'hide', arg?: unknown): Promise<unknown> {
  const { result, error } = (await ipcRenderer.invoke(channel, arg)) as { result?: unknown; error?: string }
  if (error) throw Error(error)
  return result
}

const bridge: DesktopBridge = {
  mac: process.platform === 'darwin',
  server: call => invoke('server', call),
  fleet: call => invoke('fleet', call),
  hide: () => invoke('hide'),
  onServer: callback => void ipcRenderer.on('server', (_, news) => callback(news)),
  onFleet: callback => void ipcRenderer.on('fleet', (_, news) => callback(news))
}

contextBridge.exposeInMainWorld('nostalgiaDesktop', bridge)
