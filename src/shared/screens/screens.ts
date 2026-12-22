import type { DisplayInfo, OutputTarget } from '../types'

export interface OutputTargetOptions {
  /** Fullscreen windows cover the whole display; false uses the work area. */
  fullscreen?: boolean
}

/**
 * Decides where the output window belongs given the current display list.
 * If the preferred display disappeared (unplugged projector, or the OS
 * collapsing to a single display in mirror mode) it falls back to the primary
 * display and reports fellBack, so the caller can keep the preference and
 * restore it when the display returns.
 */
export function resolveOutputTarget(
  displays: DisplayInfo[],
  preferredId: string | null,
  options: OutputTargetOptions = {}
): OutputTarget {
  if (!displays.length) {
    const bounds = { x: 0, y: 0, width: 1920, height: 1080 }
    return { displayId: 'fallback', bounds, fellBack: true }
  }
  const preferred = preferredId ? displays.find((d) => d.id === preferredId) : undefined
  const chosen = preferred ?? displays.find((d) => d.primary) ?? displays[0]
  const bounds = options.fullscreen === false ? chosen.workArea : chosen.bounds
  return { displayId: chosen.id, bounds, fellBack: !preferred }
}

/** True when the resolved target differs from the window's current one. */
export function targetChanged(current: { displayId: string; bounds: { x: number; y: number; width: number; height: number } } | null, next: OutputTarget): boolean {
  if (!current) return true
  return (
    current.displayId !== next.displayId ||
    current.bounds.x !== next.bounds.x ||
    current.bounds.y !== next.bounds.y ||
    current.bounds.width !== next.bounds.width ||
    current.bounds.height !== next.bounds.height
  )
}
