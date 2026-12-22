import { useState } from 'react'
import { CalendarPlus, LayoutList, Play, Plus, Scissors, Trash2, X } from 'lucide-react'
import { EmptyHero } from '../components/EmptyHero'
import type { AppState, Presentation } from '@shared/types'
import { dispatch, uid } from '../api'
import { expandPresentation, expandSource, splitPresentationIntoSlots } from '@shared/presentation/expand'
import { previewSlides, storesOf } from './BibleTab'

export function PresentationsTab({ state }: { state: AppState }) {
  const [selectedId, setSelectedId] = useState<string | null>(state.presentations[0]?.id ?? null)
  const selected = state.presentations.find((p) => p.id === selectedId)

  const create = () => {
    const p: Presentation = { id: uid('pres'), name: `Presentation ${state.presentations.length + 1}`, slides: [] }
    dispatch({ type: 'presentation.save', presentation: p })
    setSelectedId(p.id)
  }

  const save = (p: Presentation) => dispatch({ type: 'presentation.save', presentation: p })

  return (
    <div className="tab presentations-tab">
      <div className="row">
        <select value={selectedId ?? ''} onChange={(e) => setSelectedId(e.target.value)}>
          {state.presentations.map((p) => (
            <option key={p.id} value={p.id}>{p.name} ({p.slides.length})</option>
          ))}
        </select>
        <button onClick={create}><Plus size={13} /> New</button>
      </div>

      {!state.presentations.length && (
        <EmptyHero icon={LayoutList} title="No presentations yet" actions={<button onClick={create}><Plus size={13} /> New presentation</button>}>
          A presentation is a reusable set of slides you can slot into any schedule.
        </EmptyHero>
      )}

      {selected && (
        <div className="editor">
          <input
            value={selected.name}
            onChange={(e) => save({ ...selected, name: e.target.value })}
            placeholder="Presentation name"
          />
          <div className="row">
            <button
              disabled={!state.preview.slides.length}
              onClick={() => {
                const sources = state.preview.slides.map((s) => s.source).filter((s): s is NonNullable<typeof s> => Boolean(s))
                save({ ...selected, slides: [...selected.slides, ...sources] })
              }}
            >
              <Plus size={12} /> Add preview slides
            </button>
            <button onClick={() => previewSlides(expandPresentation(selected, storesOf(state)), selected.name)}><Play size={12} /> Preview all</button>
            <button
              onClick={() => {
                dispatch({
                  type: 'schedule.addItem',
                  item: { id: uid('item'), presentationId: selected.id, startSlide: 0, slideCount: selected.slides.length, label: selected.name }
                })
              }}
              disabled={!selected.slides.length}
            >
              <CalendarPlus size={12} /> Add whole to schedule
            </button>
            <button
              onClick={() => {
                const items = splitPresentationIntoSlots(selected, selected.slides.map((_, i) => i).slice(1, -1).filter((i) => i % 3 === 0), () => uid('item'))
                for (const item of items) dispatch({ type: 'schedule.addItem', item })
              }}
              disabled={selected.slides.length < 2}
            >
              <Scissors size={12} /> Split into slots
            </button>
            <button className="danger" onClick={() => { dispatch({ type: 'presentation.delete', id: selected.id }); setSelectedId(null) }}><Trash2 size={12} /> Delete</button>
          </div>

          <ol className="presentation-slides">
            {selected.slides.map((source, i) => {
              const slide = expandSource(source, storesOf(state))[0]
              return (
                <li key={i}>
                  <span className="slide-list-num">{i + 1}</span>
                  <span className="slide-list-text">{slide?.title ?? slide?.lines.join(' ') ?? source.kind}</span>
                  <button
                    onClick={() => {
                      dispatch({
                        type: 'schedule.addItem',
                        item: { id: uid('item'), presentationId: selected.id, startSlide: i, slideCount: 1, label: `${selected.name} slide ${i + 1}` }
                      })
                    }}
                    title="Slot just this slide into the schedule"
                  >
                    <Plus size={11} /> slot
                  </button>
                  <button onClick={() => save({ ...selected, slides: selected.slides.filter((_, j) => j !== i) })}><X size={11} /></button>
                </li>
              )
            })}
            {!selected.slides.length && <li className="muted"><LayoutList size={12} /> Empty. Preview something, then Add preview slides.</li>}
          </ol>
        </div>
      )}
    </div>
  )
}
