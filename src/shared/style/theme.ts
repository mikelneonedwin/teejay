import type { Theme } from '../types'

export const DEFAULT_THEME: Theme = {
  id: 'default',
  name: 'Default',
  fontFamily: 'Inter, Segoe UI, sans-serif',
  fontSize: 64,
  align: 'center',
  margins: { top: 8, right: 8, bottom: 8, left: 8 },
  color: '#ffffff',
  background: { color: '#101418', fit: 'cover' },
  transition: { type: 'fade', durationMs: 400 },
  textShadow: true
}

export const DARK_THEME: Theme = {
  ...DEFAULT_THEME,
  id: 'dark',
  name: 'Dark',
  background: { color: '#000000', fit: 'cover' },
  color: '#f5f5f5'
}

export const LIGHT_THEME: Theme = {
  ...DEFAULT_THEME,
  id: 'light',
  name: 'Light',
  background: { color: '#ffffff', fit: 'cover' },
  color: '#111827'
}

export function clampMargin(value: number): number {
  if (Number.isNaN(value)) return 0
  return Math.max(0, Math.min(40, value))
}

export function updateMargin(theme: Theme, side: keyof Theme['margins'], value: number): Theme {
  return { ...theme, margins: { ...theme.margins, [side]: clampMargin(value) } }
}

/** CSS for the slide text box, resolution independent via percentages. */
export function textBoxStyle(theme: Theme): Record<string, string> {
  return {
    padding: `${theme.margins.top}% ${theme.margins.right}% ${theme.margins.bottom}% ${theme.margins.left}%`,
    fontFamily: theme.fontFamily,
    fontSize: `${theme.fontSize}px`,
    textAlign: theme.align,
    color: theme.color,
    textTransform: theme.uppercase ? 'uppercase' : 'none',
    textShadow: theme.textShadow ? '0 2px 12px rgba(0,0,0,0.55)' : 'none'
  }
}

export function mediaFitStyle(fit: Theme['background']['fit']): Record<string, string> {
  switch (fit) {
    case 'contain':
      return { objectFit: 'contain' }
    case 'stretch':
      return { objectFit: 'fill' }
    case 'cover':
    default:
      return { objectFit: 'cover' }
  }
}

export function transitionCss(theme: Theme): string {
  const { type, durationMs } = theme.transition
  if (type === 'none') return 'none'
  const ms = Math.max(0, Math.min(10000, durationMs))
  return type === 'fade' ? `opacity ${ms}ms ease` : type === 'slide' ? `transform ${ms}ms ease` : `transform ${ms}ms ease, opacity ${ms}ms ease`
}
