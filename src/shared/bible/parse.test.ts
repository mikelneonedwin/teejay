import { describe, expect, it } from 'vitest'
import { parseBibleXml, verseRange } from './parse'

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<bible translation="Test Bible">
  <testament name="New">
    <book number="43">
      <chapter number="3">
        <verse number="16">For God so loved <note>the world</note>.</verse>
        <verse number="17">For God sent the Son.</verse>
      </chapter>
    </book>
  </testament>
</bible>`

describe('parseBibleXml', () => {
  it('parses translation name, books, chapters and verses', () => {
    const t = parseBibleXml(XML, 't1')
    expect(t.name).toBe('Test Bible')
    expect(t.books).toHaveLength(1)
    expect(t.books[0].number).toBe(43)
    expect(t.books[0].name).toBe('John')
    expect(t.books[0].chapters[0].verses[0]).toEqual({ number: 16, text: 'For God so loved the world.' })
  })

  it('rejects non-bible XML', () => {
    expect(() => parseBibleXml('<other/>', 'x')).toThrow()
  })

  it('returns verse ranges in order', () => {
    const t = parseBibleXml(XML, 't1')
    expect(verseRange(t, 43, 3, 16, 17).map((v) => v.number)).toEqual([16, 17])
    expect(verseRange(t, 43, 3, 17, 16).map((v) => v.number)).toEqual([16, 17])
    expect(verseRange(t, 43, 99, 1, 2)).toEqual([])
  })
})
