import { describe, expect, it } from 'vitest'
import { appendDigit } from './segment'

const isValid = (n: number) => n >= 1 && n <= 36

describe('appendDigit', () => {
  it('accepts digits that form an existing number', () => {
    expect(appendDigit('', '3', isValid)).toEqual({ buffer: '3', value: 3 })
    expect(appendDigit('3', '6', isValid)).toEqual({ buffer: '36', value: 36 })
    expect(appendDigit('1', '0', isValid)).toEqual({ buffer: '10', value: 10 })
  })
  it('ignores digits that leave the valid range', () => {
    expect(appendDigit('3', '9', isValid)).toBeNull()
    expect(appendDigit('36', '1', isValid)).toBeNull()
    expect(appendDigit('', '0', isValid)).toBeNull()
  })
  it('strips leading zeros', () => {
    expect(appendDigit('0', '1', isValid)).toEqual({ buffer: '1', value: 1 })
  })
})
