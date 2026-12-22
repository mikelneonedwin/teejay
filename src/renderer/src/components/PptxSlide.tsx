import { useEffect, useRef, useState } from 'react'
import type { MediaItem } from '@shared/types'
import { PptxViewer, RECOMMENDED_ZIP_LIMITS } from '@aiden0z/pptx-renderer'
import { mediaUrl } from '../api'

const bufferCache = new Map<string, ArrayBuffer>()

export async function pptxSlideCount(media: MediaItem): Promise<number> {
  const url = mediaUrl(media)
  if (!url) return 0
  const { parseZip, buildPresentation } = await import('@aiden0z/pptx-renderer')
  const buffer = await loadBuffer(media, url)
  const files = await parseZip(buffer, RECOMMENDED_ZIP_LIMITS)
  const presentation = buildPresentation(files)
  return presentation.slides.length
}

async function loadBuffer(media: MediaItem, url: string): Promise<ArrayBuffer> {
  const cached = bufferCache.get(media.path)
  if (cached) return cached
  const buffer = await (await fetch(url)).arrayBuffer()
  bufferCache.set(media.path, buffer)
  return buffer
}

/** Renders one slide of an imported PowerPoint deck in the browser. */
export function PptxSlide({ media, slideIndex }: { media: MediaItem; slideIndex: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let viewer: PptxViewer | null = null
    const run = async () => {
      const url = mediaUrl(media)
      if (!url || !ref.current) return
      const buffer = await loadBuffer(media, url)
      if (cancelled || !ref.current) return
      viewer = await PptxViewer.open(buffer, ref.current, {
        renderMode: 'slide',
        zipLimits: RECOMMENDED_ZIP_LIMITS,
        externalMedia: 'block'
      })
      if (cancelled) {
        viewer.destroy()
        return
      }
      await viewer.goToSlide(slideIndex)
    }
    setError(null)
    run().catch((e: unknown) => setError(String(e)))
    return () => {
      cancelled = true
      viewer?.destroy()
    }
  }, [media.id, media.path, slideIndex])

  return (
    <div className="pptx-stage" ref={ref}>
      {error && <div className="slide-empty">{error}</div>}
    </div>
  )
}
