import { describe, expect, it } from 'vitest'
import { searchTerms, searchVerses } from './search'
import { parseBibleXml } from './parse'

const translation = parseBibleXml(
  `<bible translation="T"><testament name="New">
    <book number="45"><chapter number="5">
      <verse number="1">Hope does not disappoint us.</verse>
      <verse number="2">We rejoice in hope of the glory of God.</verse>
      <verse number="3">Not only that, but God is love.</verse>
    </chapter></book>
    <book number="46"><chapter number="13">
      <verse number="13">So faith, hope, love abide, these three.</verse>
    </chapter></book>
  </testament></bible>`,
  't'
)

describe('searchTerms', () => {
  it('splits words and keeps quoted phrases', () => {
    expect(searchTerms('hope love')).toEqual(['hope', 'love'])
    expect(searchTerms('"God is love" hope')).toEqual(['god is love', 'hope'])
    expect(searchTerms('   ')).toEqual([])
  })
})

describe('searchVerses', () => {
  it('finds every verse containing the word, in Bible order', () => {
    const hits = searchVerses(translation, 'hope')
    expect(hits.map((h) => `${h.bookName} ${h.chapter}:${h.verse}`)).toEqual([' Romans 5:1', 'Romans 5:2', '1 Corinthians 13:13'].map((s) => s.trim()))
  })
  it('requires all words', () => {
    expect(searchVerses(translation, 'hope glory')).toHaveLength(1)
  })
  it('matches quoted phrases only as a phrase', () => {
    expect(searchVerses(translation, '"God is love"')).toHaveLength(1)
    expect(searchVerses(translation, '"love God"')).toHaveLength(0)
  })
  it('respects the limit', () => {
    expect(searchVerses(translation, 'hope', 2)).toHaveLength(2)
  })
  it('returns nothing for an empty query', () => {
    expect(searchVerses(translation, '')).toEqual([])
  })
})
