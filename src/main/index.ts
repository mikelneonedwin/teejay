import electron from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync, copyFileSync, mkdirSync } from 'node:fs'
import type { Action } from '@shared/state/state'
import { reduce } from '@shared/state/state'
import { syncPanes } from '@shared/state/sync'
import { parseBibleXml } from '@shared/bible/parse'
import type { AppState, DisplayInfo, MediaItem } from '@shared/types'
import { loadState, mediaDir, scheduleSave } from './persistence'
import { listDisplays, loadRenderer, ScreenManager } from './windows'
import { RemoteServer } from './remote'
import { runSmoke } from './smoke'

// Electron's built-in module is CommonJS, so ESM only sees its default export.
const { app, BrowserWindow, dialog, ipcMain, net, protocol, screen } = electron

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
type BrowserWindow = Electron.BrowserWindow

protocol.registerSchemesAsPrivileged([
  { scheme: 'teejay-media', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
])

const smokeMode = Boolean(process.env['TEEJAY_SMOKE'])

let state: AppState = loadState()
let controlWindow: BrowserWindow | null = null
let outputWindow: BrowserWindow | null = null
let screenManager: ScreenManager | null = null
let remote: RemoteServer | null = null

function broadcast(): void {
  scheduleSave(() => state)
  controlWindow?.webContents.send('state', state)
  outputWindow?.webContents.send('state', state)
  remote?.broadcast(state)
}

function dispatch(action: Action): void {
  const before = state
  state = reduce(state, action)
  if (action.type === 'presentation.save' || action.type === 'presentation.delete' || action.type === 'song.save' || action.type === 'bible.import') {
    state = syncPanes(state)
  }
  if (state === before) return
  broadcast()
  if (
    action.type === 'settings.update' ||
    action.type === 'state.replace'
  ) {
    screenManager?.refresh()
    if (before.settings.remotePort !== state.settings.remotePort) {
      void remote?.restart(state.settings.remotePort)
    }
  }
}

function createControlWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1500,
    height: 940,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#0b0f14',
    title: 'Teejay',
    show: !smokeMode,
    autoHideMenuBar: true,
    webPreferences: {
      backgroundThrottling: false,
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  loadRenderer(win, 'index')
  win.on('closed', () => {
    controlWindow = null
  })
  return win
}

function createOutputWindow(): BrowserWindow {
  const target = screenManager?.target() ?? { displayId: 'primary', bounds: { x: 0, y: 0, width: 1920, height: 1080 }, fellBack: true }
  const win = new BrowserWindow({
    x: target.bounds.x,
    y: target.bounds.y,
    width: target.bounds.width,
    height: target.bounds.height,
    frame: false,
    show: false,
    backgroundColor: '#000000',
    title: 'Teejay Output',
    skipTaskbar: true,
    webPreferences: {
      backgroundThrottling: false,
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  loadRenderer(win, 'output')
  win.once('ready-to-show', () => { if (!smokeMode) win.show() })
  win.on('closed', () => {
    outputWindow = null
  })
  return win
}

async function importBible(parent: BrowserWindow): Promise<void> {
  const result = await dialog.showOpenDialog(parent, {
    title: 'Import Bible XML',
    filters: [{ name: 'Bible XML', extensions: ['xml'] }],
    properties: ['openFile']
  })
  if (result.canceled || !result.filePaths[0]) return
  const path = result.filePaths[0]
  try {
    const translation = parseBibleXml(readFileSync(path, 'utf8'), path)
    dispatch({ type: 'bible.import', translation })
  } catch (error) {
    dialog.showErrorBox('Could not import Bible', String(error))
  }
}

async function importMedia(parent: BrowserWindow): Promise<void> {
  const result = await dialog.showOpenDialog(parent, {
    title: 'Add media',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Images and video', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'mp4', 'webm', 'mov', 'mkv', 'mp3', 'wav'] },
      { name: 'All files', extensions: ['*'] }
    ]
  })
  if (result.canceled) return
  const dir = mediaDir()
  mkdirSync(dir, { recursive: true })
  for (const path of result.filePaths) {
    const name = path.split(/[\\/]/).pop() ?? 'media'
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : ''
    const dest = join(dir, id + ext)
    copyFileSync(path, dest)
    const kind: MediaItem['kind'] = /\.(mp4|webm|mov|mkv)$/i.test(name)
      ? 'video'
      : /\.(mp3|wav|ogg|m4a)$/i.test(name)
        ? 'audio'
        : /\.pptx$/i.test(name)
          ? 'pptx'
          : 'image'
    dispatch({
      type: 'media.add',
      item: { id, name, kind, path: dest }
    })
  }
}

function setupIpc(): void {  ipcMain.handle('state:get', () => state)
  ipcMain.on('action', (_event, action: Action) => dispatch(action))
  ipcMain.handle('bible:import', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) await importBible(win)
  })
  ipcMain.handle('media:import', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) await importMedia(win)
  })
  ipcMain.handle('displays:list', (): DisplayInfo[] => listDisplays())
}

void app.whenReady().then(async () => {
  protocol.handle('teejay-media', async (request) => {
    const url = new URL(request.url)
    const file = join(mediaDir(), decodeURIComponent(url.pathname))
    try {
      const response = await net.fetch(pathToFileURL(file).toString(), { headers: request.headers })
      const headers = new Headers(response.headers)
      headers.set('Access-Control-Allow-Origin', '*')
      return new Response(response.body, { status: response.status, headers })
    } catch {
      return new Response('Not found', { status: 404, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
  })

  screenManager = new ScreenManager(
    () => outputWindow,
    {
      getPreferredDisplayId: () => state.settings.outputDisplayId,
      onDisplaysChanged: (displays) => {
        controlWindow?.webContents.send('displays', displays, screenManager?.target())
      }
    }
  )

  setupIpc()
  controlWindow = createControlWindow()
  outputWindow = createOutputWindow()
  screenManager.start()

  remote = new RemoteServer({ getState: () => state, dispatch })
  try {
    await remote.start(state.settings.remotePort)
  } catch (error) {
    console.error('Remote server failed to start:', error)
  }

  if (process.env['TEEJAY_SMOKE']) {
    const watchdog = setTimeout(() => {
      console.log('E2E_WATCHDOG timeout')
      app.exit(2)
    }, 120000)
    const ok = await runSmoke({
      dispatch,
      getState: () => state,
      control: () => controlWindow,
      output: () => outputWindow,
      getDisplays: () => listDisplays(),
      biblePath: process.env['TEEJAY_SMOKE_BIBLE']
    })
    clearTimeout(watchdog)
    app.exit(ok ? 0 : 1)
    return
  }
  app.on('activate', () => {
    if (!controlWindow) controlWindow = createControlWindow()
  })
})


app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  void remote?.stop()
})
