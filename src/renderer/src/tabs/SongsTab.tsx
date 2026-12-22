import { useMemo, useState, type ReactElement } from 'react'
import { Check, Eye, Music, Play, Plus, Search, Trash2, X } from 'lucide-react'
import type { AppState, Song } from '@shared/types'
import { dispatch, uid } from '../api'
import { searchSongs } from '@shared/songs/search'
import { expandSource } from '@shared/presentation/expand'
import { addSlidesToSchedule, previewSlides, storesOf } from './BibleTab'
import { EmptyHero } from '../components/EmptyHero'

interface Draft {
  id: string
  title: string
  author: string
  stanzas: string[][]
  createdAt: number
}

function toDraft(song?: Song): Draft {
  return song
    ? { id: song.id, title: song.title, author: song.author ?? '', stanzas: song.stanzas.map((s) => [...s]), createdAt: song.createdAt }
    : { id: uid('song'), title: '', author: '', stanzas: [['']], createdAt: Date.now() }
}

export function SongsTab({ state }: { state: AppState }) {
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const results = useMemo(() => searchSongs(state.songs, query), [state.songs, query])

  const save = () => {
    if (!draft || !draft.title.trim()) return
    const song: Song = {
      id: draft.id,
      title: draft.title.trim(),
      author: draft.author.trim() || undefined,
      stanzas: draft.stanzas.map((s) => s.filter((line) => line.trim() !== '')).filter((s) => s.length > 0),
      createdAt: draft.createdAt,
      updatedAt: Date.now()
    }
    dispatch({ type: 'song.save', song })
    setDraft(null)
  }

  const previewStanza = (song: Song, stanzaIndex: number) => {
    const slides = expandSource({ kind: 'song', songId: song.id, stanzaIndex }, storesOf(state))
    previewSlides(slides, `${song.title} verse ${stanzaIndex + 1}`)
  }

  return (
    <div className="tab songs-tab">
      <div className="row">
        <div className="search-box grow">
          <Search size={13} />
          <input className="grow" placeholder="Search every line of every song…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <button onClick={() => setDraft(toDraft())}><Plus size={13} /> New</button>
      </div>

      {query ? (
        <div className="search-results">
          {results.map((result) => (
            <div key={result.song.id} className="search-result">
              <div className="search-title" onClick={() => setDraft(toDraft(result.song))}>
                {result.song.title} <span className="muted">score {result.score}</span>
              </div>
              {result.matches.slice(0, 4).map((m, i) => (
                <div key={i} className={`match-line ${m.isFirstLine ? 'first-line' : ''}`} onClick={() => previewStanza(result.song, m.stanzaIndex)}>
                  <span className="muted">v{m.stanzaIndex + 1}l{m.lineIndex + 1}</span> {highlight(m.line, query)}
                </div>
              ))}
            </div>
          ))}
          {!results.length && <div className="muted">No songs match “{query}”</div>}
        </div>
      ) : (
        <>
          <div className="song-list">
            {state.songs.map((song) => (
              <div key={song.id} className="song-row" onClick={() => setDraft(toDraft(song))}>
                <strong>{song.title}</strong>
                <span className="muted">{song.stanzas.length} verses</span>
              </div>
            ))}
          </div>
          {!state.songs.length && (
            <EmptyHero icon={Music} title="No songs yet" actions={<button onClick={() => setDraft(toDraft())}><Plus size={13} /> New song</button>}>
              Write your own songs and lyrics, then search every line.
            </EmptyHero>
          )}
        </>
      )}

      {draft && (
        <div className="editor">
          <h3>{state.songs.some((s) => s.id === draft.id) ? 'Edit song' : 'New song'}</h3>
          <input placeholder="Title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <input placeholder="Author (optional)" value={draft.author} onChange={(e) => setDraft({ ...draft, author: e.target.value })} />
          {draft.stanzas.map((stanza, si) => (
            <div key={si} className="stanza-editor">
              <div className="row">
                <span className="muted">Verse {si + 1}</span>
                <button onClick={() => previewStanza({ id: draft.id, title: draft.title, author: draft.author, stanzas: draft.stanzas, createdAt: draft.createdAt, updatedAt: Date.now() }, si)} disabled={!draft.title}><Eye size={12} /> Preview</button>
                <button onClick={() => setDraft({ ...draft, stanzas: draft.stanzas.filter((_, i) => i !== si) })} disabled={draft.stanzas.length <= 1}><X size={12} /> Remove</button>
              </div>
              <textarea
                rows={3}
                placeholder="One line per row"
                value={stanza.join('\n')}
                onChange={(e) => {
                  const stanzas = draft.stanzas.map((s, i) => (i === si ? e.target.value.split('\n') : s))
                  setDraft({ ...draft, stanzas })
                }}
              />
            </div>
          ))}
          <div className="row">
            <button onClick={() => setDraft({ ...draft, stanzas: [...draft.stanzas, ['']] })}><Plus size={12} /> Add verse</button>
            <button className="primary" onClick={save} disabled={!draft.title.trim()}><Check size={12} /> Save</button>
            <button onClick={() => setDraft(null)}><X size={12} /> Cancel</button>
            {state.songs.some((s) => s.id === draft.id) && (
              <button className="danger" onClick={() => { dispatch({ type: 'song.delete', id: draft.id }); setDraft(null) }}><Trash2 size={12} /> Delete</button>
            )}
          </div>
          {state.songs.some((s) => s.id === draft.id) && (
            <button
              onClick={() => {
                const slides = draft.stanzas.flatMap((_, si) => expandSource({ kind: 'song', songId: draft.id, stanzaIndex: si }, storesOf(state)))
                addSlidesToSchedule(slides, draft.title, state)
              }}
            >
              <Play size={12} /> Add whole song to schedule
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function highlight(line: string, query: string): ReactElement {
  const terms = query.split(/\s+/).filter(Boolean).map((t) => t.toLowerCase())
  if (!terms.length) return <>{line}</>
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const parts = line.split(new RegExp(`(${escaped.join('|')})`, 'ig'))
  return (
    <>
      {parts.map((part, i) => (terms.includes(part.toLowerCase()) ? <mark key={i}>{part}</mark> : <span key={i}>{part}</span>))}
    </>
  )
}
