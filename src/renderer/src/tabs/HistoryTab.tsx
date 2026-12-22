import { BookOpen, Clock, History, Trash2 } from 'lucide-react'
import type { AppState } from '@shared/types'
import { EmptyHero } from '../components/EmptyHero'
import { dispatch } from '../api'
import { expandSource } from '@shared/presentation/expand'
import { previewSlides, storesOf } from './BibleTab'

export function HistoryTab({ state }: { state: AppState }) {
  return (
    <div className="tab history-tab">
      <div className="row">
        <span className="muted">This session: {state.history.length} entries</span>
        <button onClick={() => dispatch({ type: 'history.clear' })} disabled={!state.history.length}><Trash2 size={12} /> Clear</button>
      </div>
      <ol className="history-list">
        {state.history.map((entry) => (
          <li key={entry.id}>
            <button
              onClick={() => {
                const translationId = entry.translationId ?? state.settings.bibleTranslationId ?? state.translations[0]?.id
                if (!translationId || !entry.bookNumber || !entry.chapter) return
                const slides = expandSource(
                  {
                    kind: 'bible', translationId, bookNumber: entry.bookNumber, chapter: entry.chapter,
                    verseStart: entry.verseStart ?? 1, verseEnd: entry.verseEnd ?? entry.verseStart ?? 1
                  },
                  storesOf(state)
                )
                previewSlides(slides, entry.reference)
              }}
            >
              <strong><BookOpen size={12} /> {entry.reference}</strong>
              <span className="muted"><Clock size={11} /> {new Date(entry.at).toLocaleTimeString()}</span>
            </button>
          </li>
        ))}
      </ol>
      {!state.history.length && (
        <EmptyHero icon={History} title="Nothing visited yet">
          Take a Bible verse live and it shows up here, newest first.
        </EmptyHero>
      )}
    </div>
  )
}
