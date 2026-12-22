import { describe, expect, it } from 'vitest'
import { bookSuggestions, completeBook, parseReference, resolveReference, selectPassage } from './reference'
import { parseBibleXml } from './parse'

const translation = parseBibleXml(
  `<bible translation="T"><testament name="New"><book number="43">
     <chapter number="3"><verse number="16">a</verse><verse number="17">b</verse><verse number="18">c</verse></chapter>
   </book></testament></bible>`,
  't'
)

describe('parseReference', () => {
  it('parses full book names with chapter and verse', () => {
    expect(parseReference('John 3:16')).toEqual({ ok: true, value: { bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 16 } })
  })
  it('parses common abbreviations', () => {
    expect(parseReference('jn 3:16-18')).toEqual({ ok: true, value: { bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 18 } })
    expect(parseReference('1 cor 13:4')).toEqual({ ok: true, value: { bookNumber: 46, chapter: 13, verseStart: 4, verseEnd: 4 } })
  })
  it('parses numbered books without a space and with periods', () => {
    expect(parseReference('1Cor. 13:4-7')).toEqual({ ok: true, value: { bookNumber: 46, chapter: 13, verseStart: 4, verseEnd: 7 } })
  })
  it('parses chapter only', () => {
    expect(parseReference('rom 8')).toEqual({ ok: true, value: { bookNumber: 45, chapter: 8, verseStart: undefined, verseEnd: undefined } })
  })
  it('parses a space separated verse', () => {
    expect(parseReference('John 3 16')).toEqual({ ok: true, value: { bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 16 } })
  })
  it('parses partly typed book names', () => {
    expect(parseReference('1 the 1:3')).toEqual({ ok: true, value: { bookNumber: 52, chapter: 1, verseStart: 3, verseEnd: 3 } })
    expect(parseReference('joh 3:16')).toEqual({ ok: true, value: { bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 16 } })
  })
  it('uses the default book when omitted', () => {
    expect(parseReference('3:16', 43)).toEqual({ ok: true, value: { bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 16 } })
  })
  it('fails on unknown books and garbage', () => {
    expect(parseReference('xyz 3:16').ok).toBe(false)
    expect(parseReference('hello').ok).toBe(false)
  })
})

describe('completeBook', () => {
  it('completes unambiguous book names', () => {
    expect(completeBook('1 the')).toBe('1 Thessalonians ')
    expect(completeBook('jn')).toBe('John ')
    expect(completeBook('gen')).toBe('Genesis ')
  })
  it('leaves ambiguous or already numbered input alone', () => {
    expect(completeBook('ma')).toBeNull()
    expect(completeBook('john 3')).toBeNull()
    expect(completeBook('')).toBeNull()
  })
})

describe('bookSuggestions', () => {
  it('guesses the first book for a single letter, in Bible order', () => {
    expect(bookSuggestions('e')[0].name).toBe('Exodus')
  })
  it('prefers exact abbreviations and full-name prefixes', () => {
    expect(bookSuggestions('jn')[0].name).toBe('John')
    expect(bookSuggestions('ec')[0].name).toBe('Ecclesiastes')
    expect(bookSuggestions('1 the')[0].name).toBe('1 Thessalonians')
  })
  it('returns nothing for an empty prefix', () => {
    expect(bookSuggestions('  ')).toEqual([])
  })
})

describe('resolveReference', () => {
  it('expands a bare chapter to every verse', () => {
    expect(resolveReference(translation, { bookNumber: 43, chapter: 3 })).toEqual({
      ok: true,
      value: { bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 18 }
    })
  })
  it('clamps out of range verses', () => {
    expect(resolveReference(translation, { bookNumber: 43, chapter: 3, verseStart: 1, verseEnd: 99 })).toEqual({
      ok: true,
      value: { bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 18 }
    })
  })
  it('reports a missing chapter', () => {
    expect(resolveReference(translation, { bookNumber: 43, chapter: 99 }).ok).toBe(false)
  })
})

describe('selectPassage', () => {
  it('lists the whole chapter and previews from a single verse', () => {
    const sel = selectPassage(translation, { bookNumber: 43, chapter: 3, verseStart: 17, verseEnd: 17 })!
    expect(sel.verses.map((v) => v.number)).toEqual([16, 17, 18])
    expect(sel.anchorIndex).toBe(1)
    expect(sel.rangeEndIndex).toBe(1)
    expect(sel.verseStart).toBe(16)
    expect(sel.verseEnd).toBe(18)
    expect(sel.previewIndex).toBe(1)
    expect(sel.isRange).toBe(false)
  })
  it('keeps a typed range as the slide range', () => {
    const sel = selectPassage(translation, { bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 18 })!
    expect(sel.isRange).toBe(true)
    expect(sel.verseStart).toBe(16)
    expect(sel.verseEnd).toBe(18)
    expect(sel.previewIndex).toBe(0)
    expect(sel.rangeEndIndex).toBe(2)
  })
  it('returns null for a missing chapter', () => {
    expect(selectPassage(translation, { bookNumber: 43, chapter: 99 })).toBeNull()
  })
})
