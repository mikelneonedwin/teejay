import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { DisplaySlide, MediaItem, Theme } from '@shared/types'
import { mediaFitStyle, textBoxStyle, transitionCss } from '@shared/style/theme'
import { toEmbedUrl } from '@shared/media/embed'
import { mediaUrl } from '../api'
import { PptxSlide } from './PptxSlide'

/** Live camera feed, used for the "live feed" slide. */
function CameraView() {
  const ref = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: false })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        stream = s
        if (ref.current) {
          ref.current.srcObject = s
          void ref.current.play()
        }
      })
      .catch((e: unknown) => setError(`Camera unavailable: ${String(e)}`))
    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])
  return (
    <div className="stage-layer">
      {error ? <div className="slide-empty">{error}</div> : <video ref={ref} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
    </div>
  )
}

const STAGE_W = 1920
const STAGE_H = 1080

/** Fixed 1920x1080 design space scaled to fit its container, so thumbnails and the projector match. */
export function Stage({ children, background }: { children: ReactNode; background?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      const { width, height } = el.getBoundingClientRect()
      setScale(Math.min(width / STAGE_W, height / STAGE_H))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={ref} className="stage" style={{ background }}>
      <div className="stage-inner" style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale})` }}>
        {children}
      </div>
    </div>
  )
}

function MediaLayer({ item, fit, playing, background }: { item?: MediaItem; fit: Theme['background']['fit']; playing: boolean; background?: boolean }) {
  const url = mediaUrl(item)
  if (!item || !url) return null
  const style = { ...mediaFitStyle(fit), ...(background ? { position: 'absolute' as const, inset: 0, width: '100%', height: '100%' } : { width: '100%', height: '100%' }) }
  if (item.kind === 'video') {
    return <video key={item.id} src={url} style={style} autoPlay muted={!playing} loop={background} playsInline />
  }
  return <img key={item.id} src={url} style={style} alt={item.name} draggable={false} />
}

export function SlideView({
  slide,
  theme,
  media,
  playing = false,
  animate = false
}: {
  slide: DisplaySlide | undefined
  theme: Theme
  media: MediaItem[]
  playing?: boolean
  animate?: boolean
}) {
  const backgroundItem = theme.background.mediaId ? media.find((m) => m.id === theme.background.mediaId) : undefined
  const slideItem = slide?.mediaId ? media.find((m) => m.id === slide.mediaId) : undefined
  const animation = animate && theme.transition.type !== 'none'
    ? { animationName: theme.transition.type === 'slide' ? 'slide-in' : theme.transition.type === 'zoom' ? 'zoom-in' : 'fade-in', animationDuration: `${theme.transition.durationMs}ms`, animationTimingFunction: 'ease' }
    : undefined

  return (
    <Stage background={theme.background.color}>
      {backgroundItem && (
        <div className="stage-layer">
          <MediaLayer item={backgroundItem} fit={theme.background.fit} playing={playing} background />
        </div>
      )}
      <div key={slide?.id ?? 'empty'} className="slide-anim" style={{ position: 'absolute', inset: 0, transition: transitionCss(theme), ...animation }}>
        {!slide && <div className="slide-empty">No slide</div>}
        {slide && (slide.kind === 'image' || slide.kind === 'video') && (
          <div className="stage-layer">
            <MediaLayer item={slideItem} fit={theme.background.fit} playing={playing} />
          </div>
        )}
        {slide && slide.kind === 'text' && (
          <div style={{ ...textBoxStyle(theme), position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '0.25em', lineHeight: 1.25, whiteSpace: 'pre-wrap' }}>
            {slide.lines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        )}
        {slide && slide.kind === 'embed' && slide.source?.kind === 'embed' && (
          <iframe
            title="Embedded video"
            src={toEmbedUrl(slide.source.url) ?? 'about:blank'}
            style={{ border: 0, width: '100%', height: '100%' }}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}
        {slide && slide.kind === 'camera' && <CameraView />}
        {slide && slide.kind === 'pptx' && (slideItem ? <PptxSlide media={slideItem} slideIndex={slide.source?.kind === 'pptx' ? slide.source.slideIndex : 0} /> : (
          <div className="slide-empty">
            <div>{slide.title}</div>
            <div className="muted">PowerPoint file not found</div>
          </div>
        ))}
      </div>
    </Stage>
  )
}
