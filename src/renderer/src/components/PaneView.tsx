import { Camera, ChevronLeft, ChevronRight, Eye, FileText, Globe, Image, Play, Radio, Type, Video } from 'lucide-react'
import type { DisplaySlide, MediaItem, SlideKind, Theme } from '@shared/types'
import { dispatch } from '../api'
import { SlideView } from './SlideView'

const KIND_ICONS: Record<SlideKind, typeof Type> = { text: Type, image: Image, video: Video, pptx: FileText, embed: Globe, camera: Camera }

interface Props {
  name: 'preview' | 'live'
  label: string
  slides: DisplaySlide[]
  index: number
  active: boolean
  theme: Theme
  media: MediaItem[]
  playing?: boolean
}

function step(name: 'preview' | 'live', delta: number): void {
  dispatch(name === 'preview' ? { type: 'preview.step', delta } : { type: 'live.step', delta })
}

function select(name: 'preview' | 'live', index: number): void {
  dispatch(name === 'preview' ? { type: 'preview.select', index } : { type: 'live.select', index })
}

/** Co-presenter style: current slide big on top, previous and next below left/right. */
export function PaneView({ name, label, slides, index, active, theme, media, playing }: Props) {
  const current = slides[index]
  const prev = slides[index - 1]
  const next = slides[index + 1]
  const Icon = name === 'preview' ? Eye : Radio
  return (
    <section className={`pane ${active ? 'active' : ''}`} onClick={() => dispatch({ type: 'pane.focus', pane: name })}>
      <header className="pane-header">
        <Icon size={12} />
        <span className="pane-name">{name}</span>
        <span className="pane-label">{label || 'Empty'}</span>
        <span className="pane-counter">{slides.length ? `${index + 1} / ${slides.length}` : '0 / 0'}</span>
      </header>
      <div className="pane-main">
        <SlideView slide={current} theme={theme} media={media} playing={playing} animate />
      </div>
      <div className="pane-sides">
        <button className="side-thumb" disabled={index <= 0} onClick={() => select(name, index - 1)} title="Previous">
          <SlideView slide={prev} theme={theme} media={media} />
        </button>
        <div className="pane-controls">
          <button className="icon-btn" onClick={() => step(name, -1)} disabled={index <= 0} aria-label="Previous slide"><ChevronLeft size={14} /></button>
          {name === 'preview' && (
            <button className="take" onClick={() => dispatch({ type: 'live.take' })} disabled={!slides.length}><Play size={11} /> Go live</button>
          )}
          <button className="icon-btn" onClick={() => step(name, 1)} disabled={index >= slides.length - 1} aria-label="Next slide"><ChevronRight size={14} /></button>
        </div>
        <button className="side-thumb" disabled={index >= slides.length - 1} onClick={() => select(name, index + 1)} title="Next">
          <SlideView slide={next} theme={theme} media={media} />
        </button>
      </div>
      {slides.length > 1 && (
        <ol className="slide-list">
          {slides.map((slide, i) => (
            <li key={slide.id} className={i === index ? 'current' : ''} onClick={(e) => { e.stopPropagation(); select(name, i) }}>
              <span className="slide-list-num">{i + 1}</span>
              {(() => {
                const KindIcon = KIND_ICONS[slide.kind] ?? Type
                return <KindIcon size={11} className="slide-list-icon" />
              })()}
              <span className="slide-list-text">{slide.title ?? (slide.lines.join(' ') || slide.kind)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
