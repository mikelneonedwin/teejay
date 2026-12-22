import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AppState } from '@shared/types'
import { createInitialState } from '@shared/state/state'

export function dataDir(): string {
  const custom = process.env['TEEJAY_DATA_DIR']
  const dir = custom ?? join(app.getPath('userData'), 'teejay')
  mkdirSync(dir, { recursive: true })
  mkdirSync(join(dir, 'media'), { recursive: true })
  return dir
}

export function mediaDir(): string {
  return join(dataDir(), 'media')
}

function statePath(): string {
  return join(dataDir(), 'state.json')
}

export function loadState(): AppState {
  const initial = createInitialState()
  const path = statePath()
  if (!existsSync(path)) return initial
  try {
    const saved = JSON.parse(readFileSync(path, 'utf8')) as Partial<AppState>
    return {
      ...initial,
      ...saved,
      settings: { ...initial.settings, ...(saved.settings ?? {}) },
      themes: saved.themes?.length ? saved.themes : initial.themes
    }
  } catch (error) {
    console.error('Could not read saved state, starting fresh:', error)
    return initial
  }
}

let timer: NodeJS.Timeout | null = null
export function scheduleSave(getState: () => AppState): void {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    try {
      writeFileSync(statePath(), JSON.stringify(getState(), null, 2))
    } catch (error) {
      console.error('Could not save state:', error)
    }
  }, 300)
}
