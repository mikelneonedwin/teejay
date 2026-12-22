import { useEffect, useMemo, useRef, useState } from 'react'
import type { Translation } from '@shared/types'
import { bookSuggestions, parseReference } from '@shared/bible/reference'
import { appendDigit } from '@shared/bible/segment'

export interface ReferenceSync {
  text: string
  token: number
}

type Segment = 'book' | 'chapter' | 'verse' | 'verseEnd'

const SEGMENT_ORDER: Segment[] = ['book', 'chapter', 'verse', 'verseEnd']

/**
 * EasyWorship-style reference field: three (or four) segments that autofill
 * while you type. Letters guess the book, Space or Right jumps to the next
 * segment, Left walks back, and any segment can be clicked to edit it.
 */
export function ReferenceInput({
  translation,
  sync,
  onChange,
  onGoLive
}: {
  translation: Translation | undefined
  /** Set by the parent when something else (a verse row) changes the reference. */
  sync?: ReferenceSync
  onChange: (text: string) => void
  onGoLive: (text: string) => void
}) {
  const [bookQuery, setBookQuery] = useState('')
  const [chapter, setChapter] = useState(1)
  const [verse, setVerse] = useState(1)
  const [verseEnd, setVerseEnd] = useState<number | null>(null)
  const [segment, setSegment] = useState<Segment>('book')
  const [buffer, setBuffer] = useState('')
  const [replaceBook, setReplaceBook] = useState(true)
  const hiddenRef = useRef<HTMLInputElement>(null)
  const lastEmitted = useRef<string | null>(null)

  const matches = useMemo(() => bookSuggestions(bookQuery), [bookQuery])
  const bookNumber = matches[0]?.bookNumber ?? null
  const book = translation?.books.find((b) => b.number === bookNumber)
  const maxChapter = book?.chapters.length ?? 0
  const chapterData = book?.chapters.find((c) => c.number === chapter)
  const maxVerse = chapterData?.verses[chapterData.verses.length - 1]?.number ?? 0

  const text = book ? `${book.name} ${chapter}:${verse}${verseEnd !== null && verseEnd !== verse ? `-${verseEnd}` : ''}` : ''

  // Clamp when a new book has fewer chapters or verses.
  useEffect(() => {
    if (!book) return
    if (chapter > book.chapters.length) setChapter(book.chapters.length)
    const ch = book.chapters.find((c) => c.number === chapter)
    const last = ch?.verses[ch.verses.length - 1]?.number ?? 0
    if (last && verse > last) setVerse(last)
    if (last && verseEnd !== null && verseEnd > last) setVerseEnd(last)
  }, [book, chapter, verse, verseEnd])

  // Tell the parent what is resolved right now, so preview follows typing.
  useEffect(() => {
    if (!text || text === lastEmitted.current) return
    lastEmitted.current = text
    onChange(text)
  }, [text, onChange])

  // External changes (clicking a verse row) walk the segments back too.
  const lastSyncToken = useRef(0)
  useEffect(() => {
    const token = sync?.token ?? 0
    if (token === lastSyncToken.current) return
    lastSyncToken.current = token
    if (!sync || !translation) return
    const parsed = parseReference(sync.text)
    if (!parsed.ok) return
    const found = translation.books.find((b) => b.number === parsed.value.bookNumber)
    if (!found) return
    setBookQuery(found.name)
    setChapter(parsed.value.chapter)
    setVerse(parsed.value.verseStart ?? 1)
    setVerseEnd(parsed.value.verseEnd && parsed.value.verseEnd !== parsed.value.verseStart ? parsed.value.verseEnd : null)
    setReplaceBook(true)
    setBuffer('')
  }, [sync, translation])

  const focus = () => hiddenRef.current?.focus()

  /** Entering a segment always starts that segment fresh, like selecting its text. */
  const enterSegment = (next: Segment) => {
    setSegment(next)
    setBuffer('')
    setReplaceBook(next === 'book')
    if (next === 'verseEnd' && verseEnd === null) setVerseEnd(verse)
  }

  /** A click on the field focuses it and lets the next key replace the active segment. */
  const focusField = () => {
    focus()
    setBuffer('')
    if (segment === 'book') setReplaceBook(true)
  }

  const advance = () => {
    const i = SEGMENT_ORDER.indexOf(segment)
    enterSegment(SEGMENT_ORDER[Math.min(SEGMENT_ORDER.length - 1, i + 1)])
  }

  const retreat = () => {
    const i = SEGMENT_ORDER.indexOf(segment)
    if (segment === 'verseEnd') setVerseEnd(null)
    enterSegment(SEGMENT_ORDER[Math.max(0, i - 1)])
  }

  const typeLetter = (letter: string) => {
    // Letters always edit the book, jumping back to it from chapter or verse.
    const fresh = replaceBook || segment !== 'book'
    setSegment('book')
    setBuffer('')
    setReplaceBook(false)
    const next = (fresh ? '' : bookQuery) + letter.toLowerCase()
    setBookQuery(next)
    const match = bookSuggestions(next)[0]
    if (match && match.bookNumber !== bookNumber) {
      setChapter(1)
      setVerse(1)
      setVerseEnd(null)
    }
  }

  const typeDigit = (digit: string) => {
    if (segment === 'book') {
      // Digits belong to the book ("1 The") unless they cannot match a book.
      const candidate = bookQuery + digit
      if (bookSuggestions(candidate).length) {
        setReplaceBook(false)
        setBookQuery(candidate)
        return
      }
      const number = Number(digit)
      if (!book?.chapters.some((c) => c.number === number)) return
      enterSegment('chapter')
      setBuffer(digit)
      setChapter(number)
      return
    }
    // Out of range digits are simply ignored.
    const chapterExists = (n: number) => Boolean(book?.chapters.some((c) => c.number === n))
    const verseExists = (n: number) => Boolean(chapterData?.verses.some((v) => v.number === n))
    // While typing the range end, allow intermediate prefixes: "1" on the way to "18".
    const endExists = (n: number) =>
      Boolean(chapterData?.verses.some((v) => v.number >= verse && String(v.number).startsWith(String(n))))
    const result = appendDigit(
      buffer,
      digit,
      segment === 'chapter' ? chapterExists : segment === 'verse' ? verseExists : endExists
    )
    if (!result) return
    setBuffer(result.buffer)
    if (segment === 'chapter') {
      setChapter(result.value)
      setVerse(1)
      setVerseEnd(null)
    } else if (segment === 'verse') {
      setVerse(result.value)
    } else {
      setVerseEnd(Math.max(verse, result.value))
    }
  }

  const backspace = () => {
    if (segment === 'book') {
      setReplaceBook(false)
      setBookQuery((q) => q.slice(0, -1))
      return
    }
    if (!buffer) {
      retreat()
      return
    }
    const nextBuffer = buffer.slice(0, -1)
    setBuffer(nextBuffer)
    const number = Number(nextBuffer)
    if (!nextBuffer) return
    if (segment === 'chapter') setChapter(number)
    else if (segment === 'verse') setVerse(number)
    else setVerseEnd(number)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === ' ') {
      e.preventDefault()
      // "1 The" is one book name, so a space after a leading number stays put.
      if (segment === 'book' && /\d$/.test(bookQuery)) {
        setBookQuery((q) => q + ' ')
      } else {
        advance()
      }
    } else if (e.key === 'ArrowRight' || e.key === ':') {
      e.preventDefault()
      advance()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      retreat()
    } else if (e.key === 'Backspace') {
      e.preventDefault()
      backspace()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (text) onGoLive(text)
    } else if (e.key === 'PageDown') {
      e.preventDefault()
      if (text) onGoLive(text)
    } else if (e.key === 'Escape') {
      setBookQuery('')
      setChapter(1)
      setVerse(1)
      setVerseEnd(null)
      enterSegment('book')
      onChange('')
    } else if (/^[a-zA-Z.]$/.test(e.key)) {
      typeLetter(e.key === '.' ? '' : e.key)
    } else if (/^\d$/.test(e.key)) {
      typeDigit(e.key)
    }
  }

  const typed = bookQuery.trim()
  const typedPrefix = book && book.name.toLowerCase().startsWith(typed) ? typed.length : 0
  const seg = (name: Segment) => `ref-seg ref-${name} ${segment === name ? 'active' : ''}`

  return (
    <div className="ref-input" onClick={focusField}>
      <input ref={hiddenRef} className="ref-input-hidden" autoFocus onKeyDown={onKeyDown} aria-label="Bible reference" />
      <span className={seg('book')} onClick={(e) => { e.stopPropagation(); enterSegment('book'); focus() }}>
        {book ? (
          <>
            {typedPrefix ? book.name.slice(0, typedPrefix) : ''}
            <span className="ref-completion">{typedPrefix ? book.name.slice(typedPrefix) : book.name}</span>
          </>
        ) : (
          <span className="ref-placeholder">Type a book…</span>
        )}
      </span>
      {book && (
        <>
          <span className="ref-sep"> </span>
          <span className={seg('chapter')} onClick={(e) => { e.stopPropagation(); enterSegment('chapter'); focus() }}>{chapter}</span>
          <span className="ref-sep">:</span>
          <span className={seg('verse')} onClick={(e) => { e.stopPropagation(); enterSegment('verse'); focus() }}>{verse}</span>
          {verseEnd !== null && (
            <>
              <span className="ref-sep">-</span>
              <span className={seg('verseEnd')} onClick={(e) => { e.stopPropagation(); enterSegment('verseEnd'); focus() }}>{verseEnd}</span>
            </>
          )}
        </>
      )}
    </div>
  )
}
