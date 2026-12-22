import { contextBridge, ipcRenderer } from 'electron'
import type { Action } from '@shared/state/state'
import type { AppState, DisplayInfo } from '@shared/types'

const api = {
  getState: (): Promise<AppState> => ipcRenderer.invoke('state:get'),
  dispatch: (action: Action): void => ipcRenderer.send('action', action),
  onState: (callback: (state: AppState) => void): (() => void) => {
    const listener = (_event: unknown, state: AppState) => callback(state)
    ipcRenderer.on('state', listener)
    return () => ipcRenderer.removeListener('state', listener)
  },
  onDisplays: (callback: (displays: DisplayInfo[]) => void): (() => void) => {
    const listener = (_event: unknown, displays: DisplayInfo[]) => callback(displays)
    ipcRenderer.on('displays', listener)
    return () => ipcRenderer.removeListener('displays', listener)
  },
  importBible: (): Promise<void> => ipcRenderer.invoke('bible:import'),
  importMedia: (): Promise<void> => ipcRenderer.invoke('media:import'),
  listDisplays: (): Promise<DisplayInfo[]> => ipcRenderer.invoke('displays:list')
}

export type TeejayApi = typeof api

contextBridge.exposeInMainWorld('teejay', api)
