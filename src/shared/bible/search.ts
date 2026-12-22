import type { Translation } from '../types'

export interface VerseHit {
  bookNumber: number
  bookName: string
  chapter: number
  verse: number
  text: string
}

/** Splits "hope love "God is love"" into terms, keeping quoted phrases together. */
export function searchTerms(query: string): string[] {
  const terms: string[] = []
  const pattern = /"([^"]+)"|(\S+)/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(query))) {
    const term = (match[1] ?? match[2]).trim().toLowerCase()
    if (term) terms.push(term)
  }
  return terms
}

/**
 * Contextual search over every verse, EasyWorship style: all words must match,
 * and a quoted phrase must match as a whole. Results stay in Bible order.
 */
export function searchVerses(translation: Translation, query: string, limit = 300): VerseHit[] {
  const terms = searchTerms(query)
  if (!terms.length) return []
  const hits: VerseHit[] = []
  for (const book of translation.books) {
    for (const chapter of book.chapters) {
      for (const verse of chapter.verses) {
        const lower = verse.text.toLowerCase()
        if (!terms.every((term) => lower.includes(term))) continue
        hits.push({ bookNumber: book.number, bookName: book.name, chapter: chapter.number, verse: verse.number, text: verse.text })
        if (hits.length >= limit) return hits
      }
    }
  }
  return hits
}
