import type { DisplaySlide, Presentation, Schedule, ScheduleItem, SlideSource, Song, Translation } from '../types'
import { bookName } from '../bible/books'
import { verseRange } from '../bible/parse'

export interface ContentStores {
  songs: Song[]
  translations: Translation[]
  mediaNames?: Record<string, string>
}

export function storesFromState(state: { songs: Song[]; translations: Translation[]; media: { id: string; name: string }[] }): ContentStores {
  return {
    songs: state.songs,
    translations: state.translations,
    mediaNames: Object.fromEntries(state.media.map((m) => [m.id, m.name]))
  }
}

let counter = 0
export function slideId(prefix = 's'): string {
  counter += 1
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}`
}

function shorten(text: string, max = 90): string {
  return text.length <= max ? text : text.slice(0, max - 1) + '…'
}

/** Expands one slide source into the concrete slides shown on screen. */
export function expandSource(source: SlideSource, stores: ContentStores): DisplaySlide[] {
  switch (source.kind) {
    case 'song': {
      const song = stores.songs.find((s) => s.id === source.songId)
      const stanza = song?.stanzas[source.stanzaIndex]
      if (!song || !stanza) return []
      return [
        {
          id: slideId(),
          kind: 'text',
          lines: stanza,
          title: song.title,
          reference: `Verse ${source.stanzaIndex + 1}`,
          source
        }
      ]
    }
    case 'bible': {
      const translation = stores.translations.find((t) => t.id === source.translationId)
      if (!translation) return []
      const verses = verseRange(
        translation,
        source.bookNumber,
        source.chapter,
        source.verseStart,
        source.verseEnd
      )
      const book = bookName(source.bookNumber)
      return verses.map((v) => ({
        id: slideId(),
        kind: 'text' as const,
        lines: [v.text],
        title: `${book} ${source.chapter}:${v.number}`,
        reference: `${book} ${source.chapter}:${v.number} (${translation.name})`,
        source
      }))
    }
    case 'text':
      return [{ id: slideId(), kind: 'text', lines: source.text.split('\n'), source }]
    case 'embed':
      return [{ id: slideId(), kind: 'embed', lines: [], title: source.url, source }]
    case 'camera':
      return [{ id: slideId(), kind: 'camera', lines: [], title: 'Live feed', source }]
    case 'image':
    case 'video':
      return [
        {
          id: slideId(),
          kind: source.kind,
          lines: [],
          mediaId: source.mediaId,
          title: stores.mediaNames?.[source.mediaId],
          source
        }
      ]
    case 'pptx':
      return [
        {
          id: slideId(),
          kind: 'pptx',
          lines: [],
          mediaId: source.deckId,
          title: `PowerPoint slide ${source.slideIndex + 1}`,
          source
        }
      ]
    default:
      return []
  }
}

export function expandPresentation(
  presentation: Presentation,
  stores: ContentStores,
  startSlide = 0,
  slideCount = presentation.slides.length
): DisplaySlide[] {
  const end = Math.min(presentation.slides.length, startSlide + slideCount)
  return presentation.slides
    .slice(startSlide, end)
    .flatMap((source) => expandSource(source, stores))
}

export function expandSchedule(schedule: Schedule, presentations: Presentation[], stores: ContentStores): DisplaySlide[] {
  const out: DisplaySlide[] = []
  for (const item of schedule.items) {
    const presentation = presentations.find((p) => p.id === item.presentationId)
    if (!presentation) continue
    out.push(...expandPresentation(presentation, stores, item.startSlide, item.slideCount))
  }
  return out
}

/** Splits a presentation into schedule items at the given cut points (slide indexes). */
export function splitPresentationIntoSlots(
  presentation: Presentation,
  cuts: number[],
  makeId: () => string
): ScheduleItem[] {
  const points = [...new Set([0, ...cuts.filter((c) => c > 0 && c < presentation.slides.length), presentation.slides.length])].sort((a, b) => a - b)
  const items: ScheduleItem[] = []
  for (let i = 0; i < points.length - 1; i++) {
    items.push({
      id: makeId(),
      presentationId: presentation.id,
      startSlide: points[i],
      slideCount: points[i + 1] - points[i],
      label: `${presentation.name} part ${i + 1}`
    })
  }
  return items
}

/** Moves one schedule item to a new index, keeping the rest in order. */
export function moveScheduleItem(items: ScheduleItem[], itemId: string, toIndex: number): ScheduleItem[] {
  const from = items.findIndex((i) => i.id === itemId)
  if (from === -1) return items
  const copy = [...items]
  const [item] = copy.splice(from, 1)
  const target = Math.max(0, Math.min(toIndex, copy.length))
  copy.splice(target, 0, item)
  return copy
}

export function summarizeSlides(slides: DisplaySlide[]): string {
  if (!slides.length) return 'Empty'
  const first = slides[0]
  const label = first.title ?? shorten(first.lines.join(' ') || first.kind)
  return slides.length > 1 ? `${label} +${slides.length - 1}` : label
}
