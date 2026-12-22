import { useState } from 'react'
import { CalendarDays, ChevronDown, ChevronUp, Cross, Moon, Pencil, Plus, Sun, Wifi, X } from 'lucide-react'
import type { AppState } from '@shared/types'
import { dispatch, uid } from '../api'
import { expandPresentation } from '@shared/presentation/expand'
import { storesOf } from '../tabs/BibleTab'

export function previewScheduleItem(state: AppState, itemId: string): void {
  const schedule = state.schedules.find((s) => s.id === state.currentScheduleId)
  const item = schedule?.items.find((i) => i.id === itemId)
  const presentation = item ? state.presentations.find((p) => p.id === item.presentationId) : undefined
  if (!item || !presentation) return
  dispatch({
    type: 'preview.set',
    slides: expandPresentation(presentation, storesOf(state), item.startSlide, item.slideCount),
    label: item.label ?? presentation.name,
    origin: { presentationId: presentation.id, startSlide: item.startSlide, slideCount: item.slideCount }
  })
}

export function ScheduleSidebar({
  state,
  selectedItemId,
  onSelect
}: {
  state: AppState
  selectedItemId: string | null
  onSelect: (id: string | null) => void
}) {
  const [renaming, setRenaming] = useState(false)
  const schedule = state.schedules.find((s) => s.id === state.currentScheduleId)
  const active = state.activePane === 'schedule'

  const openItem = (itemId: string) => {
    onSelect(itemId)
    previewScheduleItem(state, itemId)
  }

  return (
    <aside className={`sidebar ${active ? 'active' : ''}`} onClick={() => dispatch({ type: 'pane.focus', pane: 'schedule' })}>
      <div className="sidebar-header">
        <div className="brand">
          <Cross size={15} />
          <span>Teejay</span>
        </div>
      </div>

      <div className="sidebar-toolbar">
        <CalendarDays size={13} />
        <select
          value={schedule?.id ?? ''}
          onChange={(e) => {
            if (e.target.value) dispatch({ type: 'schedule.load', id: e.target.value })
          }}
        >
          <option value="">Load schedule…</option>
          {state.schedules.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <button className="icon-btn" title="Rename schedule" disabled={!schedule} onClick={() => setRenaming(true)}>
          <Pencil size={13} />
        </button>
        <button
          className="icon-btn"
          title="New schedule"
          onClick={() => {
            const next = { id: uid('sched'), name: `Schedule ${state.schedules.length + 1}`, items: [], updatedAt: Date.now() }
            dispatch({ type: 'schedule.save', schedule: next })
          }}
        >
          <Plus size={14} />
        </button>
      </div>

      {renaming && (
        <input
          className="sidebar-name"
          autoFocus
          placeholder="Schedule name"
          value={schedule?.name ?? ''}
          onChange={(e) => schedule && dispatch({ type: 'schedule.save', schedule: { ...schedule, name: e.target.value, updatedAt: Date.now() } })}
          onBlur={() => setRenaming(false)}
          onKeyDown={(e) => { if (e.key === 'Enter') setRenaming(false) }}
        />
      )}

      <div className="sidebar-section">
        <span><CalendarDays size={11} /> Schedule</span>
        <span>{schedule?.items.length ?? 0}</span>
      </div>

      <ol className="thread-list">
        {schedule?.items.map((item, i) => {
          const presentation = state.presentations.find((p) => p.id === item.presentationId)
          const slideCount = presentation ? expandPresentation(presentation, storesOf(state), item.startSlide, item.slideCount).length : 0
          return (
            <li key={item.id} className={`thread-row ${item.id === selectedItemId ? 'selected' : ''}`} onClick={() => openItem(item.id)}>
              <span className="thread-avatar">{i + 1}</span>
              <span className="thread-body">
                <span className="thread-title">{item.label ?? presentation?.name ?? 'Missing presentation'}</span>
                <span className="thread-meta">{presentation?.name ?? '?'} · {slideCount} slides</span>
              </span>
              <span className="thread-actions" onClick={(e) => e.stopPropagation()}>
                <button className="icon-btn" disabled={i === 0} title="Move up" onClick={() => dispatch({ type: 'schedule.moveItem', itemId: item.id, toIndex: i - 1 })}><ChevronUp size={12} /></button>
                <button className="icon-btn" disabled={i === (schedule.items.length - 1)} title="Move down" onClick={() => dispatch({ type: 'schedule.moveItem', itemId: item.id, toIndex: i + 1 })}><ChevronDown size={12} /></button>
                <button className="icon-btn" title="Remove" onClick={() => { dispatch({ type: 'schedule.removeItem', itemId: item.id }); if (selectedItemId === item.id) onSelect(null) }}><X size={12} /></button>
              </span>
            </li>
          )
        })}
        {!schedule && <li className="thread-empty">Create or load a schedule to begin.</li>}
        {schedule && !schedule.items.length && <li className="thread-empty">Empty. Add songs, verses or media from the library.</li>}
      </ol>

      <div className="sidebar-footer">
        <span className="footer-note" title="Web remote"><Wifi size={11} /> remote :{state.settings.remotePort}</span>
        <button className="icon-btn" title="Toggle light and dark" onClick={() => dispatch({ type: 'settings.update', patch: { darkMode: !state.settings.darkMode } })}>
          {state.settings.darkMode ? <Sun size={13} /> : <Moon size={13} />}
        </button>
      </div>
    </aside>
  )
}
