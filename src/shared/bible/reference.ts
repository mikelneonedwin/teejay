import { BOOK_NAMES } from './books'
import type { BibleVerse, Translation } from '../types'
import { findBook } from './parse'

export interface ParsedReference {
  bookNumber: number
  chapter: number
  verseStart?: number
  verseEnd?: number
}

/** Extra abbreviations commonly typed in EasyWorship-style references. */
const EXTRA_ALIASES: Record<number, string[]> = {
  1: ['gen', 'ge', 'gn'], 2: ['ex', 'exo', 'exod'], 3: ['lev', 'le', 'lv'], 4: ['num', 'nu', 'nm', 'nb'],
  5: ['deut', 'dt', 'de', 'deu'], 6: ['josh', 'jos', 'jsh'], 7: ['judg', 'jdg', 'jg', 'jdgs'], 8: ['ruth', 'rth', 'ru'],
  9: ['1 sam', '1sa', '1sm', '1sam', '1 s'], 10: ['2 sam', '2sa', '2sm', '2sam', '2 s'],
  11: ['1 kgs', '1 kings', '1ki', '1kgs', '1 k'], 12: ['2 kgs', '2 kings', '2ki', '2kgs', '2 k'],
  13: ['1 chr', '1ch', '1chron', '1 cr'], 14: ['2 chr', '2ch', '2chron', '2 cr'],
  15: ['ezr', 'ezra'], 16: ['neh', 'ne'], 17: ['est', 'esth', 'es'], 18: ['job', 'jb'], 19: ['ps', 'psa', 'psalm', 'psalms', 'pss', 'p'],
  20: ['prov', 'pr', 'pro', 'prv'], 21: ['eccl', 'ec', 'ecc', 'qoh'], 22: ['song', 'song of solomon', 'sos', 'cant', 'canticles', 'ss'],
  23: ['isa', 'is', 'isy'], 24: ['jer', 'je', 'jr'], 25: ['lam', 'la'], 26: ['ezek', 'eze', 'ezk'], 27: ['dan', 'da', 'dn'],
  28: ['hos', 'ho'], 29: ['joel', 'jl'], 30: ['amos', 'am'], 31: ['obad', 'ob'], 32: ['jonah', 'jon', 'jnh'], 33: ['mic', 'mi'],
  34: ['nah', 'na'], 35: ['hab', 'hb'], 36: ['zeph', 'zep', 'zp'], 37: ['hag', 'hg'], 38: ['zech', 'zec', 'zc'], 39: ['mal', 'ml'],
  40: ['matt', 'mt', 'mat'], 41: ['mark', 'mk', 'mrk', 'mr'], 42: ['luke', 'lk', 'luk'], 43: ['john', 'jn', 'jhn', 'joh'],
  44: ['acts', 'ac', 'act'], 45: ['rom', 'ro', 'rm'], 46: ['1 cor', '1co', '1cor', '1 co'], 47: ['2 cor', '2co', '2cor', '2 co'],
  48: ['gal', 'ga'], 49: ['eph', 'ephes'], 50: ['phil', 'php', 'philip'], 51: ['col', 'co'], 52: ['1 thess', '1th', '1thes', '1 th'],
  53: ['2 thess', '2th', '2thes', '2 th'], 54: ['1 tim', '1ti', '1tm'], 55: ['2 tim', '2ti', '2tm'], 56: ['titus', 'tit'], 57: ['phlm', 'phm', 'philem'],
  58: ['heb', 'he'], 59: ['james', 'jas', 'jm', 'ja'], 60: ['1 pet', '1pe', '1pet', '1 pt', '1 p'], 61: ['2 pet', '2pe', '2pet', '2 pt', '2 p'],
  62: ['1 john', '1jn', '1 jn', '1 j', '1jo'], 63: ['2 john', '2jn', '2 jn', '2 j', '2jo'], 64: ['3 john', '3jn', '3 jn', '3 j', '3jo'],
  65: ['jude', 'jud', 'jd'], 66: ['rev', 're', 'rv', 'apocalypse', 'apoc']
}

const aliasToBook = new Map<string, number>()
BOOK_NAMES.forEach((name, i) => aliasToBook.set(name.toLowerCase(), i + 1))
for (const [book, aliases] of Object.entries(EXTRA_ALIASES)) {
  for (const alias of aliases) {
    if (!aliasToBook.has(alias)) aliasToBook.set(alias, Number(book))
  }
}
const aliasesByLength = [...aliasToBook.keys()].sort((a, b) => b.length - a.length)

function uniqueBookForPrefix(prefix: string): number | null {
  if (!prefix) return null
  const exact = aliasToBook.get(prefix)
  if (exact !== undefined) return exact
  const canonical = BOOK_NAMES.map((name, i) => ({ name: name.toLowerCase(), book: i + 1 })).filter((x) => x.name.startsWith(prefix))
  if (canonical.length === 1) return canonical[0].book
  const matches = new Set<number>()
  for (const [alias, book] of aliasToBook) {
    if (alias.startsWith(prefix)) matches.add(book)
  }
  return matches.size === 1 ? [...matches][0] : null
}

/**
 * Books whose name or abbreviation starts with the typed prefix, best guess
 * first: an exact abbreviation beats a book-name prefix, which beats any
 * other abbreviation, and ties go in Bible order.
 */
export function bookSuggestions(prefix: string): { bookNumber: number; name: string }[] {
  const text = normalize(prefix)
  if (!text) return []
  const rank = new Map<number, number>()
  const add = (book: number, score: number) => {
    const current = rank.get(book)
    if (current === undefined || score < current) rank.set(book, score)
  }
  const exact = aliasToBook.get(text)
  if (exact !== undefined) add(exact, 0)
  BOOK_NAMES.forEach((name, i) => {
    if (name.toLowerCase().startsWith(text)) add(i + 1, 1)
  })
  for (const [alias, book] of aliasToBook) {
    if (alias.startsWith(text)) add(book, 2)
  }
  return [...rank.entries()]
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
    .map(([bookNumber]) => ({ bookNumber, name: BOOK_NAMES[bookNumber - 1] }))
}

/**
 * Completes a partly typed book name to its full name, EasyWorship style:
 * "1 The" becomes "1 Thessalonians ". Ambiguous prefixes are left alone.
 */
export function completeBook(input: string): string | null {
  const text = normalize(input)
  if (!text) return null
  if (/\d+\s*[: ]\s*\d/.test(text)) return null
  const book = uniqueBookForPrefix(text)
  if (book === null) return null
  return BOOK_NAMES[book - 1] + ' '
}

function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Parses references like "John 3:16", "jn 3:16-18", "1 cor 13 4-7" or "rom 8".
 * When no book is typed, `defaultBook` (the currently selected one) is used.
 */
export function parseReference(
  input: string,
  defaultBook?: number
): { ok: true; value: ParsedReference } | { ok: false; error: string } {
  const text = normalize(input)
  if (!text) return { ok: false, error: 'Empty reference' }

  let bookNumber = defaultBook
  let rest = text
  let foundBook = false
  for (const alias of aliasesByLength) {
    if (text === alias || text.startsWith(alias + ' ') || text.startsWith(alias + ':')) {
      bookNumber = aliasToBook.get(alias)
      rest = text.slice(alias.length).trim().replace(/^:/, '').trim()
      foundBook = true
      break
    }
  }
  // Partly typed book names like "1 the 1:3" work too, as long as they are unambiguous.
  if (!foundBook) {
    const words = text.split(' ')
    for (let i = words.length - 1; i >= 1; i--) {
      const candidate = words.slice(0, i).join(' ')
      const remainder = words.slice(i).join(' ')
      if (!/^\d/.test(remainder)) continue
      const book = uniqueBookForPrefix(candidate)
      if (book !== null) {
        bookNumber = book
        rest = remainder
        foundBook = true
        break
      }
    }
  }
  // A leading number without a book match, e.g. "3 16" for chapter 3 verse 16.
  if (bookNumber === undefined) return { ok: false, error: `Unknown book in "${input}"` }
  if (foundBook && !rest) return { ok: true, value: { bookNumber, chapter: 1 } }

  const match = rest.match(/^(\d+)(?:\s*[: ]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?$/)
  if (!match) return { ok: false, error: `Cannot read "${input}"` }

  const chapter = Number(match[1])
  const verseStart = match[2] === undefined ? undefined : Number(match[2])
  const verseEnd = match[3] === undefined ? verseStart : Number(match[3])
  return { ok: true, value: { bookNumber, chapter, verseStart, verseEnd } }
}

export interface PassageSelection {
  bookNumber: number
  chapter: number
  label: string
  /** Every verse of the chapter, for the verse list. */
  verses: BibleVerse[]
  /** Range used for slides: the whole chapter for a single verse, the range otherwise. */
  verseStart: number
  verseEnd: number
  /** Index of the typed verse in the chapter. */
  anchorIndex: number
  /** Index of the typed range end, equal to anchor for a single verse. */
  rangeEndIndex: number
  isRange: boolean
  /** Slide index to focus in the preview. */
  previewIndex: number
}

/**
 * Everything the Bible tab needs to show a typed reference: the chapter list,
 * the highlighted range, and which slides to preview.
 */
export function selectPassage(translation: Translation, ref: ParsedReference): PassageSelection | null {
  const book = findBook(translation, ref.bookNumber)
  const chapter = book?.chapters.find((c) => c.number === ref.chapter)
  if (!book || !chapter || !chapter.verses.length) return null
  const first = chapter.verses[0].number
  const last = chapter.verses[chapter.verses.length - 1].number
  const anchorVerse = ref.verseStart ?? first
  const endVerse = ref.verseEnd ?? anchorVerse
  const anchorIndex = Math.max(0, chapter.verses.findIndex((v) => v.number === anchorVerse))
  const endIndex = chapter.verses.findIndex((v) => v.number === endVerse)
  const rangeEndIndex = Math.max(anchorIndex, endIndex)
  const isRange = ref.verseStart !== undefined && endVerse !== anchorVerse
  return {
    bookNumber: ref.bookNumber,
    chapter: ref.chapter,
    label: `${book.name} ${ref.chapter}`,
    verses: chapter.verses,
    verseStart: isRange ? anchorVerse : first,
    verseEnd: isRange ? endVerse : last,
    anchorIndex,
    rangeEndIndex,
    isRange,
    previewIndex: isRange ? 0 : anchorIndex
  }
}

/** Resolves a parsed reference, expanding a bare chapter or verse to real bounds. */
export function resolveReference(
  translation: Translation,
  ref: ParsedReference
): { ok: true; value: { bookNumber: number; chapter: number; verseStart: number; verseEnd: number } } | { ok: false; error: string } {
  const book = findBook(translation, ref.bookNumber)
  if (!book) return { ok: false, error: 'Book not in this translation' }
  const chapter = book.chapters.find((c) => c.number === ref.chapter)
  if (!chapter) return { ok: false, error: `${book.name} has no chapter ${ref.chapter}` }
  const first = chapter.verses[0]?.number ?? 1
  const last = chapter.verses[chapter.verses.length - 1]?.number ?? 1
  const start = ref.verseStart ?? first
  const end = ref.verseEnd ?? (ref.verseStart === undefined ? last : ref.verseStart)
  const clampedStart = Math.max(first, Math.min(start, last))
  const clampedEnd = Math.max(first, Math.min(end, last))
  return {
    ok: true,
    value: { bookNumber: ref.bookNumber, chapter: ref.chapter, verseStart: Math.min(clampedStart, clampedEnd), verseEnd: Math.max(clampedStart, clampedEnd) }
  }
}
