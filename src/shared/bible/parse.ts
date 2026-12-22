import { XMLParser } from 'fast-xml-parser'
import type { BibleBook, BibleChapter, BibleVerse, Translation } from '../types'
import { bookName } from './books'

/** One entry of fast-xml-parser's preserveOrder output. */
type POEntry = Record<string, unknown>

function tagName(entry: POEntry): string | undefined {
  return Object.keys(entry).find((k) => k !== ':@')
}

function attrs(entry: POEntry): Record<string, string> {
  return (entry[':@'] as Record<string, string> | undefined) ?? {}
}

function childEntries(entry: POEntry): POEntry[] {
  const tag = tagName(entry)
  return tag ? ((entry[tag] as POEntry[] | undefined) ?? []) : []
}

function findAll(entries: POEntry[], tag: string): POEntry[] {
  const out: POEntry[] = []
  for (const entry of entries) {
    const name = tagName(entry)
    if (name === tag) out.push(entry)
    if (name && name !== '#text') out.push(...findAll(childEntries(entry), tag))
  }
  return out
}

/** Concatenates text in document order, so mixed content keeps its wording. */
function textOf(entries: POEntry[]): string {
  let text = ''
  for (const entry of entries) {
    const name = tagName(entry)
    if (name === '#text') text += String(entry['#text'])
    else if (name) text += textOf(childEntries(entry))
  }
  return text
}

/**
 * Parses a Bible XML file shaped like:
 * <bible translation="..."><testament name="Old"><book number="1">
 *   <chapter number="1"><verse number="1">In the beginning...</verse>...
 */
export function parseBibleXml(xml: string, id: string): Translation {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    preserveOrder: true,
    trimValues: false
  })
  const doc = parser.parse(xml) as POEntry[]
  const root = findAll(doc, 'bible')[0]
  if (!root) throw new Error('Not a Bible XML file: missing <bible> root')

  const name = attrs(root)['@_translation'] ?? 'Unknown translation'
  const books: BibleBook[] = []

  for (const testament of findAll(childEntries(root), 'testament')) {
    for (const book of findAll(childEntries(testament), 'book')) {
      const number = Number(attrs(book)['@_number'])
      const chapters: BibleChapter[] = []
      for (const chapter of findAll(childEntries(book), 'chapter')) {
        const verses: BibleVerse[] = []
        for (const verse of findAll(childEntries(chapter), 'verse')) {
          const text = textOf(childEntries(verse)).replace(/\s+/g, ' ').trim()
          if (!text) continue
          verses.push({ number: Number(attrs(verse)['@_number']), text })
        }
        if (verses.length) chapters.push({ number: Number(attrs(chapter)['@_number']), verses })
      }
      if (chapters.length) books.push({ number, name: bookName(number), chapters })
    }
  }

  if (!books.length) throw new Error('No books found in Bible XML')
  return { id, name, books }
}

export function findBook(translation: Translation, bookNumber: number): BibleBook | undefined {
  return translation.books.find((b) => b.number === bookNumber)
}

export function findChapter(
  translation: Translation,
  bookNumber: number,
  chapter: number
): BibleChapter | undefined {
  return findBook(translation, bookNumber)?.chapters.find((c) => c.number === chapter)
}

export function findVerse(
  translation: Translation,
  bookNumber: number,
  chapter: number,
  verse: number
): BibleVerse | undefined {
  return findChapter(translation, bookNumber, chapter)?.verses.find((v) => v.number === verse)
}

/** Returns the verses of a passage, in order, clamped to what exists. */
export function verseRange(
  translation: Translation,
  bookNumber: number,
  chapter: number,
  verseStart: number,
  verseEnd: number
): BibleVerse[] {
  const ch = findChapter(translation, bookNumber, chapter)
  if (!ch) return []
  const [lo, hi] = verseStart <= verseEnd ? [verseStart, verseEnd] : [verseEnd, verseStart]
  return ch.verses.filter((v) => v.number >= lo && v.number <= hi)
}
