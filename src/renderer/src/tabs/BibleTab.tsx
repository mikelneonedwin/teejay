import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, FileUp, List, Search, X } from 'lucide-react'
import type { AppState, DisplaySlide } from '@shared/types'
import { dispatch, uid } from '../api'
import { bookName } from '@shared/bible/books'
import { bookSuggestions, completeBook, parseReference, selectPassage } from '@shared/bible/reference'
import { searchVerses } from '@shared/bible/search'
import { expandSource, type ContentStores } from '@shared/presentation/expand'
import { ReferenceInput, type ReferenceSync } from '../components/ReferenceInput'

export function storesOf(state: AppState): ContentStores {
  return {
    songs: state.songs,
    translations: state.translations,
    mediaNames: Object.fromEntries(state.media.map((m) => [m.id, m.name]))
  }
}

export function previewSlides(slides: DisplaySlide[], label: string, index = 0): void {
  dispatch({ type: 'preview.set', slides, index, label })
}

/** Adds slides to the schedule by wrapping them in a presentation slot. */
export function addSlidesToSchedule(slides: DisplaySlide[], name: string, state: AppState): void {
  if (!slides.length) return
  const sources = slides.map((s) => s.source).filter((s): s is NonNullable<typeof s> => Boolean(s))
  if (!sources.length) return
  const presentationId = uid('pres')
  dispatch({
    type: 'presentation.save',
    presentation: { id: presentationId, name, slides: sources }
  })
  dispatch({
    type: 'schedule.addItem',
    item: { id: uid('item'), presentationId, startSlide: 0, slideCount: sources.length, label: name }
  })
  void state
}

type SearchMode = 'reference' | 'keyword'

interface ChapterView {
  error: string | null
  suggestions: { bookNumber: number; name: string }[]
  bookNumber: number
  chapter: number
  label: string
  verses: { number: number; text: string }[]
  /** Index of the typed verse (or first verse). */
  anchor: number
  /** Index of the typed range end, same as anchor for a single verse. */
  rangeEnd: number
  slides: DisplaySlide[]
  /** Preview index for the typed reference. */
  index: number
}

const EMPTY_VIEW: ChapterView = {
  error: null, suggestions: [], bookNumber: 0, chapter: 0, label: '', verses: [], anchor: 0, rangeEnd: 0, slides: [], index: 0
}

export function BibleTab({ state }: { state: AppState }) {
  const translation =
    state.translations.find((t) => t.id === state.settings.bibleTranslationId) ?? state.translations[0]
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<SearchMode>('reference')
  const [selected, setSelected] = useState(0)
  const [shiftEnd, setShiftEnd] = useState<number | null>(null)
  const [sync, setSync] = useState<ReferenceSync>({ text: '', token: 0 })
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const stores = storesOf(state)

  const chapterView: ChapterView | null = useMemo(() => {
    if (!translation || mode !== 'reference' || !query.trim()) return null
    const parsed = parseReference(query)
    if (!parsed.ok) return { ...EMPTY_VIEW, error: parsed.error, suggestions: bookSuggestions(query) }
    const selection = selectPassage(translation, parsed.value)
    if (!selection) return { ...EMPTY_VIEW, error: 'Passage not found' }
    const slides = expandSource(
      { kind: 'bible', translationId: translation.id, bookNumber: selection.bookNumber, chapter: selection.chapter, verseStart: selection.verseStart, verseEnd: selection.verseEnd },
      stores
    )
    return {
      error: null,
      suggestions: [],
      bookNumber: selection.bookNumber,
      chapter: selection.chapter,
      label: selection.label,
      verses: selection.verses,
      anchor: selection.anchorIndex,
      rangeEnd: selection.rangeEndIndex,
      slides,
      index: selection.previewIndex
    }
  }, [translation, mode, query, stores])

  const keyword = useMemo(() => {
    if (!translation || mode !== 'keyword' || !query.trim()) return { hits: [], slides: [] as DisplaySlide[] }
    const hits = searchVerses(translation, query)
    const slides = hits
      .map((h) => expandSource({ kind: 'bible', translationId: translation.id, bookNumber: h.bookNumber, chapter: h.chapter, verseStart: h.verse, verseEnd: h.verse }, stores)[0])
      .filter((s): s is DisplaySlide => Boolean(s))
    return { hits, slides }
  }, [translation, mode, query, stores])

  const rows = useMemo(() => {
    if (mode === 'reference') {
      const view = chapterView
      return (view?.verses ?? []).map((v) => ({ key: String(v.number), reference: `${view?.label}:${v.number}`, text: v.text }))
    }
    return keyword.hits.map((h) => ({ key: `${h.bookNumber}-${h.chapter}-${h.verse}`, reference: `${h.bookName} ${h.chapter}:${h.verse}`, text: h.text }))
  }, [mode, chapterView, keyword])

  /** Builds the chapter slides for a reference text, at the verse's index. */
  const chapterPreview = (text: string) => {
    if (!translation) return null
    const parsed = parseReference(text)
    if (!parsed.ok) return null
    const selection = selectPassage(translation, parsed.value)
    if (!selection) return null
    const slides = expandSource(
      { kind: 'bible', translationId: translation.id, bookNumber: selection.bookNumber, chapter: selection.chapter, verseStart: selection.verseStart, verseEnd: selection.verseEnd },
      stores
    )
    return { slides, label: selection.label, index: selection.previewIndex }
  }

  // Keep the list selection on the typed verse.
  useEffect(() => {
    if (mode === 'reference' && chapterView && !chapterView.error) setSelected(chapterView.anchor)
  }, [mode, chapterView])

  useEffect(() => {
    listRef.current?.querySelector('.bible-result.selected')?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  // Typing a reference previews it immediately, EasyWorship style.
  const lastAutoPreview = useRef('')
  useEffect(() => {
    if (mode !== 'reference' || !query || query === lastAutoPreview.current) return
    lastAutoPreview.current = query
    const preview = chapterPreview(query)
    if (preview) previewSlides(preview.slides, preview.label, preview.index)
  })

  /** EasyWorship keeps the search text and the highlighted verse in sync. */
  const syncQueryToSelection = (index: number, view: ChapterView) => {
    const verse = view.verses[index]
    if (!verse) return
    const text = `${bookName(view.bookNumber)} ${view.chapter}:${verse.number}`
    setQuery(text)
    setSync((s) => ({ text, token: s.token + 1 }))
    setShiftEnd(null)
  }

  const previewVerse = (index: number, view: ChapterView) => {
    const verse = view.verses[index]
    if (!verse) return
    const slides = expandSource(
      {
        kind: 'bible',
        translationId: translation!.id,
        bookNumber: view.bookNumber,
        chapter: view.chapter,
        verseStart: view.verses[0].number,
        verseEnd: view.verses[view.verses.length - 1].number
      },
      stores
    )
    previewSlides(slides, view.label, index)
  }

  const previewSelection = () => {
    if (mode === 'reference') {
      if (chapterView?.slides.length) previewSlides(chapterView.slides, chapterView.label, chapterView.index)
    } else if (keyword.slides.length) {
      previewSlides(keyword.slides, query.trim(), selected)
    }
  }

  const clickRow = (index: number, shiftKey: boolean) => {
    if (mode === 'keyword') {
      setSelected(index)
      previewSlides(keyword.slides, query.trim(), index)
      return
    }
    const view = chapterView
    if (!view || view.error) return
    if (shiftKey) {
      const [a, b] = [Math.min(selected, index), Math.max(selected, index)]
      const start = view.verses[a]
      const end = view.verses[b]
      if (!start || !end) return
      setShiftEnd(b)
      const slides = expandSource(
        { kind: 'bible', translationId: translation!.id, bookNumber: view.bookNumber, chapter: view.chapter, verseStart: start.number, verseEnd: end.number },
        stores
      )
      previewSlides(slides, `${view.label}:${start.number}-${end.number}`)
      return
    }
    setSelected(index)
    setShiftEnd(null)
    syncQueryToSelection(index, view)
    previewVerse(index, view)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = Math.min(rows.length - 1, selected + 1)
      setSelected(next)
      if (chapterView && !chapterView.error) syncQueryToSelection(next, chapterView)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const prev = Math.max(0, selected - 1)
      setSelected(prev)
      if (chapterView && !chapterView.error) syncQueryToSelection(prev, chapterView)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      previewSelection()
    } else if (e.key === 'PageDown') {
      e.preventDefault()
      previewSelection()
      dispatch({ type: 'live.take' })
    } else if (e.key === ' ' && mode === 'reference') {
      const completed = completeBook(query)
      if (completed) {
        e.preventDefault()
        setQuery(completed)
      }
    } else if (e.key === 'Escape') {
      setQuery('')
      setShiftEnd(null)
    }
  }

  const onChange = (value: string) => {
    setQuery(value)
    setShiftEnd(null)
  }

  const suggestions = chapterView?.suggestions ?? []
  const showEmpty = !query.trim()
  const highlightStart = shiftEnd !== null ? Math.min(selected, shiftEnd) : chapterView?.anchor ?? 0
  const highlightEnd = shiftEnd !== null ? Math.max(selected, shiftEnd) : chapterView?.rangeEnd ?? 0

  const searchBox = (
    <div className="composer bible-search" onClick={() => { if (mode === 'keyword') inputRef.current?.focus() }}>
      <div className="bible-search-row">
        <button
          className={`icon-btn mode-toggle ${mode}`}
          title={mode === 'reference' ? 'Reference search, switch to keyword' : 'Keyword search, switch to reference'}
          onClick={() => setMode(mode === 'reference' ? 'keyword' : 'reference')}
        >
          {mode === 'reference' ? <List size={15} /> : <Search size={15} />}
        </button>
        {mode === 'reference' ? (
          <ReferenceInput
            translation={translation}
            sync={sync}
            onChange={(text) => setQuery(text)}
            onGoLive={(text) => {
              setQuery(text)
              const preview = chapterPreview(text)
              if (preview) {
                previewSlides(preview.slides, preview.label, preview.index)
                dispatch({ type: 'live.take' })
              }
            }}
          />
        ) : (
          <>
            <input
              ref={inputRef}
              autoFocus
              value={query}
              placeholder='Search words or "an exact phrase". all words must match'
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={onKeyDown}
            />
            {query && (
              <button className="icon-btn" title="Clear" onClick={() => { setQuery(''); setShiftEnd(null) }}>
                <X size={14} />
              </button>
            )}
          </>
        )}
      </div>
      <div className="composer-footer">
        <span className="composer-chip">{translation?.name ?? 'No Bible imported'}</span>
        <span className="composer-hint">
          {mode === 'reference' ? 'Space completes the book · arrows pick · Enter previews · Page Down goes live' : 'arrows pick · Enter previews · Page Down goes live'}
        </span>
      </div>
    </div>
  )

  return (
    <div className="tab bible-tab">
      <div className="row">
        <BookOpen size={14} className="muted" />
        <select
          value={translation?.id ?? ''}
          onChange={(e) => dispatch({ type: 'settings.update', patch: { bibleTranslationId: e.target.value } })}
        >
          {state.translations.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <button className="icon-btn" title="Import Bible XML" onClick={() => void window.teejay.importBible()}>
          <FileUp size={14} />
        </button>
      </div>

      <div className={`bible-body ${showEmpty ? 'is-empty' : ''}`}>
        <div className={`bible-hero-copy ${showEmpty ? '' : 'hidden'}`}>
          <BookOpen size={28} className="hero-icon" />
          <h2>Seek a verse</h2>
          <p>Type a reference, or switch the icon on the left to search the verse text.</p>
        </div>

        {searchBox}

        {!translation && !showEmpty && <div className="bible-hint muted">Import a Bible XML file first, then type a reference.</div>}

        {showEmpty ? (
          <>
            <div className="hero-chips">
              {['jn 3:16', '1 cor 13:4-7', 'rom 8', 'hope love'].map((example) => (
                <button key={example} onClick={() => onChange(example)}>{example}</button>
              ))}
            </div>
            {!translation && <p className="muted">Import a Bible XML file to start.</p>}
          </>
        ) : (
          <div className="bible-results" ref={listRef}>
            {suggestions.length > 1 && (
              <div className="bible-suggestions">
                {suggestions.map((s) => (
                  <button key={s.bookNumber} className="bible-result" onClick={() => { setQuery(s.name + ' '); inputRef.current?.focus() }}>
                    <span className="bible-result-ref">{s.bookNumber}</span>
                    <span className="bible-result-text">{s.name}</span>
                  </button>
                ))}
              </div>
            )}

            {chapterView?.error && !suggestions.length && <div className="bible-hint muted">{chapterView.error}</div>}

            {rows.map((row, i) => (
              <div
                key={row.key}
                className={`bible-result ${i === selected ? 'selected' : ''} ${mode === 'reference' && i >= highlightStart && i <= highlightEnd ? 'in-range' : ''}`}
                onClick={(e) => clickRow(i, e.shiftKey)}
                onDoubleClick={() => { clickRow(i, false); dispatch({ type: 'live.take' }) }}
              >
                <span className="bible-result-ref">{row.reference}</span>
                <span className="bible-result-text">{row.text}</span>
              </div>
            ))}

            {mode === 'keyword' && query.trim() && !rows.length && <div className="bible-hint muted">No verses match.</div>}
            {mode === 'keyword' && rows.length >= 300 && <div className="bible-hint muted">Showing the first 300 matches. Add more words to narrow it down.</div>}
          </div>
        )}
      </div>
    </div>
  )
}
