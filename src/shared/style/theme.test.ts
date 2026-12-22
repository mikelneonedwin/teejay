import { describe, expect, it } from 'vitest'
import { clampMargin, mediaFitStyle, textBoxStyle, transitionCss, updateMargin, DEFAULT_THEME } from './theme'

describe('theme helpers', () => {
  it('clamps margins between 0 and 40', () => {
    expect(clampMargin(-5)).toBe(0)
    expect(clampMargin(12)).toBe(12)
    expect(clampMargin(99)).toBe(40)
    expect(clampMargin(Number.NaN)).toBe(0)
  })

  it('updates one margin and leaves the others alone', () => {
    const next = updateMargin(DEFAULT_THEME, 'left', 20)
    expect(next.margins).toEqual({ ...DEFAULT_THEME.margins, left: 20 })
    expect(DEFAULT_THEME.margins.left).toBe(8)
  })

  it('builds independent four side padding', () => {
    const style = textBoxStyle({ ...DEFAULT_THEME, margins: { top: 1, right: 2, bottom: 3, left: 4 }, align: 'right', fontSize: 50 })
    expect(style.padding).toBe('1% 2% 3% 4%')
    expect(style.textAlign).toBe('right')
    expect(style.fontSize).toBe('50px')
  })

  it('maps picture fits', () => {
    expect(mediaFitStyle('contain').objectFit).toBe('contain')
    expect(mediaFitStyle('cover').objectFit).toBe('cover')
    expect(mediaFitStyle('stretch').objectFit).toBe('fill')
  })

  it('builds transition css with durations', () => {
    expect(transitionCss({ ...DEFAULT_THEME, transition: { type: 'none', durationMs: 300 } })).toBe('none')
    expect(transitionCss({ ...DEFAULT_THEME, transition: { type: 'fade', durationMs: 250 } })).toBe('opacity 250ms ease')
  })
})
