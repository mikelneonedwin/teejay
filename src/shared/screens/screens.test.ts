import { describe, expect, it } from 'vitest'
import { resolveOutputTarget, targetChanged } from './screens'
import type { DisplayInfo } from '../types'

const laptop: DisplayInfo = {
  id: 'laptop',
  label: 'Laptop',
  bounds: { x: 0, y: 0, width: 1920, height: 1080 },
  workArea: { x: 0, y: 30, width: 1920, height: 1050 },
  scaleFactor: 1,
  primary: true,
  internal: true
}

const projector: DisplayInfo = {
  id: 'projector',
  label: 'Projector',
  bounds: { x: 1920, y: 0, width: 1280, height: 720 },
  workArea: { x: 1920, y: 0, width: 1280, height: 720 },
  scaleFactor: 1,
  primary: false
}

describe('resolveOutputTarget', () => {
  it('uses the preferred display when present', () => {
    const target = resolveOutputTarget([laptop, projector], 'projector')
    expect(target).toEqual({ displayId: 'projector', bounds: projector.bounds, fellBack: false })
  })

  it('falls back to primary when the preferred display is gone (unplugged or mirror mode)', () => {
    const target = resolveOutputTarget([laptop], 'projector')
    expect(target.displayId).toBe('laptop')
    expect(target.fellBack).toBe(true)
  })

  it('restores the projector when it comes back after extend is restored', () => {
    const before = resolveOutputTarget([laptop], 'projector')
    const after = resolveOutputTarget([laptop, projector], 'projector')
    expect(before.displayId).toBe('laptop')
    expect(after.displayId).toBe('projector')
    expect(after.fellBack).toBe(false)
  })

  it('handles mirror mode where the OS reports a single display', () => {
    const mirrored: DisplayInfo = { ...laptop, id: 'mirror', label: 'Mirror', primary: true }
    const target = resolveOutputTarget([mirrored], 'projector')
    expect(target.displayId).toBe('mirror')
    expect(target.fellBack).toBe(true)
  })

  it('uses the work area when not fullscreen', () => {
    const target = resolveOutputTarget([laptop], null, { fullscreen: false })
    expect(target.bounds).toEqual(laptop.workArea)
  })

  it('survives an empty display list', () => {
    expect(resolveOutputTarget([], 'projector').displayId).toBe('fallback')
  })
})

describe('targetChanged', () => {
  it('detects moves and resizes', () => {
    const target = resolveOutputTarget([laptop, projector], 'projector')
    expect(targetChanged(null, target)).toBe(true)
    expect(targetChanged({ displayId: 'projector', bounds: projector.bounds }, target)).toBe(false)
    expect(targetChanged({ displayId: 'laptop', bounds: laptop.bounds }, target)).toBe(true)
    const resized = { ...target, bounds: { ...target.bounds, width: 1920 } }
    expect(targetChanged({ displayId: 'projector', bounds: projector.bounds }, resized)).toBe(true)
  })
})
