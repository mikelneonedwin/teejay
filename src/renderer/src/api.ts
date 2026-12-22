import { useEffect, useState } from 'react'
import type { Action } from '@shared/state/state'
import type { AppState, MediaItem } from '@shared/types'

declare global {
  interface Window {
    teejay: {
      getState: () => Promise<AppState>
      dispatch: (action: Action) => void
      onState: (callback: (state: AppState) => void) => () => void
      onDisplays: (callback: (displays: import('@shared/types').DisplayInfo[]) => void) => () => void
      importBible: () => Promise<void>
      importMedia: () => Promise<void>
      listDisplays: () => Promise<import('@shared/types').DisplayInfo[]>
    }
  }
}

export function dispatch(action: Action): void {
  window.teejay.dispatch(action)
}

export function useAppState(): AppState | null {
  const [state, setState] = useState<AppState | null>(null)
  useEffect(() => {
    let disposed = false
    void window.teejay.getState().then((s) => {
      if (!disposed) setState(s)
    })
    const off = window.teejay.onState(setState)
    return () => {
      disposed = true
      off()
    }
  }, [])
  return state
}

export function useDisplays(): import('@shared/types').DisplayInfo[] {
  const [displays, setDisplays] = useState<import('@shared/types').DisplayInfo[]>([])
  useEffect(() => {
    void window.teejay.listDisplays().then(setDisplays)
    return window.teejay.onDisplays(setDisplays)
  }, [])
  return displays
}

export function mediaUrl(item: MediaItem | undefined): string | undefined {
  if (!item) return undefined
  const file = item.path.split(/[\\/]/).pop()
  return file ? `teejay-media://media/${encodeURIComponent(file)}` : undefined
}

export function useMediaUrl(media: MediaItem[], mediaId: string | undefined): string | undefined {
  return mediaUrl(media.find((m) => m.id === mediaId))
}

export function uid(prefix = 'id'): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}
