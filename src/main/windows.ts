import electron from 'electron'
import { join } from 'node:path'
import type { DisplayInfo, OutputTarget } from '@shared/types'
import { resolveOutputTarget, targetChanged } from '@shared/screens/screens'

// Electron's built-in module is CommonJS, so ESM only sees its default export.
const { BrowserWindow, app, screen } = electron
type BrowserWindow = Electron.BrowserWindow

export function listDisplays(): DisplayInfo[] {
  const primaryId = String(screen.getPrimaryDisplay().id)
  return screen.getAllDisplays().map((d) => ({
    id: String(d.id),
    label: d.label || `Display ${d.id}`,
    bounds: { x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height },
    workArea: { x: d.workArea.x, y: d.workArea.y, width: d.workArea.width, height: d.workArea.height },
    scaleFactor: d.scaleFactor,
    primary: String(d.id) === primaryId,
    internal: d.internal
  }))
}

export interface ScreenManagerDeps {
  getPreferredDisplayId: () => string | null
  onDisplaysChanged: (displays: DisplayInfo[], target: OutputTarget) => void
}

/**
 * Keeps the output window on the right display across extend/mirror switches:
 * the preferred display is remembered, and when it disappears we park the
 * output on the primary display until it comes back.
 */
export class ScreenManager {
  private current: { displayId: string; bounds: OutputTarget['bounds'] } | null = null
  private started = false

  constructor(
    private getOutputWindow: () => BrowserWindow | null,
    private deps: ScreenManagerDeps
  ) {}

  start(): void {
    if (this.started) return
    this.started = true
    screen.on('display-added', () => this.refresh())
    screen.on('display-removed', () => this.refresh())
    screen.on('display-metrics-changed', () => this.refresh())
    this.refresh()
  }

  target(): OutputTarget {
    return resolveOutputTarget(listDisplays(), this.deps.getPreferredDisplayId())
  }

  refresh(): OutputTarget {
    const displays = listDisplays()
    const target = resolveOutputTarget(displays, this.deps.getPreferredDisplayId())
    const win = this.getOutputWindow()
    if (win && !win.isDestroyed() && targetChanged(this.current, target)) {
      win.setBounds(target.bounds)
      this.current = { displayId: target.displayId, bounds: target.bounds }
    } else if (!this.current) {
      this.current = { displayId: target.displayId, bounds: target.bounds }
    }
    this.deps.onDisplaysChanged(displays, target)
    return target
  }
}

export function rendererFile(window: 'index' | 'output'): string {
  return join(__dirname, '../renderer', `${window}.html`)
}

export function loadRenderer(win: BrowserWindow, page: 'index' | 'output'): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl && !app.isPackaged) {
    void win.loadURL(`${devUrl}/${page}.html`)
  } else {
    void win.loadFile(rendererFile(page))
  }
}
