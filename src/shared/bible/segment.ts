/**
 * Appends a typed digit to a numeric segment (chapter or verse).
 * Returns null when the resulting number does not exist, so the caller can
 * simply ignore the keystroke, EasyWorship style.
 */
export function appendDigit(
  buffer: string,
  digit: string,
  isValid: (value: number) => boolean
): { buffer: string; value: number } | null {
  const next = (buffer + digit).replace(/^0+/, '')
  if (!next) return null
  const value = Number(next)
  if (!Number.isFinite(value) || !isValid(value)) return null
  return { buffer: next, value }
}
