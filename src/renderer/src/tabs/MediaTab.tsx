import { useState } from 'react'
import { CalendarPlus, Camera, FileText, Film, Globe, Image as ImageIcon, Layers, Plus, Video } from 'lucide-react'
import type { AppState, MediaItem } from '@shared/types'
import { dispatch, mediaUrl, uid } from '../api'
import { addSlidesToSchedule, previewSlides, storesOf } from './BibleTab'
import { expandSource } from '@shared/presentation/expand'
import { pptxSlideCount } from '../components/PptxSlide'
import { EmptyHero } from '../components/EmptyHero'

export function MediaTab({ state }: { state: AppState }) {
  const [embedInput, setEmbedInput] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const preview = (item: MediaItem, slideIndex = 0) => {
    const source =
      item.kind === 'video'
        ? ({ kind: 'video', mediaId: item.id } as const)
        : item.kind === 'pptx'
          ? ({ kind: 'pptx', deckId: item.id, slideIndex } as const)
          : ({ kind: 'image', mediaId: item.id } as const)
    previewSlides(expandSource(source, storesOf(state)), item.name)
  }

  const previewEmbed = (kind: 'embed' | 'camera') => {
    const source = kind === 'embed' ? ({ kind: 'embed', url: embedInput } as const) : ({ kind: 'camera' } as const)
    previewSlides(expandSource(source, storesOf(state)), kind === 'embed' ? 'Web video' : 'Live feed')
  }

  const importDeck = async (item: MediaItem) => {
    setBusy(item.id)
    try {
      const count = await pptxSlideCount(item)
      if (!count) return
      const presentationId = uid('pres')
      dispatch({
        type: 'presentation.save',
        presentation: {
          id: presentationId,
          name: item.name,
          slides: Array.from({ length: count }, (_, i) => ({ kind: 'pptx' as const, deckId: item.id, slideIndex: i }))
        }
      })
      dispatch({
        type: 'schedule.addItem',
        item: { id: uid('item'), presentationId, startSlide: 0, slideCount: count, label: item.name }
      })
      preview(item, 0)
    } catch (error) {
      console.error('PPTX import failed', error)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="tab media-tab">
      <div className="row">
        <button onClick={() => void window.teejay.importMedia()}><Plus size={13} /> Add media</button>
        <span className="muted">{state.media.length} items</span>
      </div>
      <div className="row">
        <button onClick={() => previewEmbed('camera')}><Camera size={13} /> Live feed</button>
        <input className="grow" placeholder="YouTube or web video URL" value={embedInput} onChange={(e) => setEmbedInput(e.target.value)} />
        <button disabled={!embedInput.trim()} onClick={() => previewEmbed('embed')}><Globe size={13} /> Open</button>
      </div>
      {!state.media.length && (
        <EmptyHero icon={Film} title="No media yet" actions={<button onClick={() => void window.teejay.importMedia()}><Plus size={13} /> Add pictures or videos</button>}>
          Pictures and videos can be slides or backgrounds, and PowerPoint decks can be imported too.
        </EmptyHero>
      )}
      {Boolean(state.media.length) && <div className="media-grid">
        {state.media.map((item) => {
          const url = mediaUrl(item)
          return (
            <div key={item.id} className="media-card" onClick={() => preview(item)}>
              <div className="media-thumb">
                {item.kind === 'image' && url && <img src={url} alt={item.name} />}
                {item.kind === 'video' && url && <video src={url} muted preload="metadata" />}
                {item.kind === 'video' && <span className="thumb-icon"><Video size={14} /></span>}
                {item.kind === 'image' && <span className="thumb-icon"><ImageIcon size={13} /></span>}
                {item.kind === 'pptx' && <span className="pptx-badge"><FileText size={16} /> PPTX</span>}
                {item.kind !== 'image' && item.kind !== 'video' && item.kind !== 'pptx' && <span className="muted">{item.kind}</span>}
              </div>
              <div className="media-name">{item.name}</div>
              {item.kind === 'pptx' ? (
                <button className="mini" disabled={busy === item.id} onClick={(e) => { e.stopPropagation(); void importDeck(item) }}>
                  {busy === item.id ? 'Reading deck…' : (<><Layers size={12} /> Import slides</>)}
                </button>
              ) : (
                <button
                  className="mini"
                  onClick={(e) => {
                    e.stopPropagation()
                    addSlidesToSchedule(
                      expandSource(item.kind === 'video' ? { kind: 'video', mediaId: item.id } : { kind: 'image', mediaId: item.id }, storesOf(state)),
                      item.name,
                      state
                    )
                  }}
                >
                  <CalendarPlus size={12} /> Schedule
                </button>
              )}
            </div>
          )
        })}
      </div>}
    </div>
  )
}
