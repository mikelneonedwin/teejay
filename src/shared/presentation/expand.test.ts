import { describe, expect, it } from 'vitest'
import { expandPresentation, expandSchedule, expandSource, moveScheduleItem, splitPresentationIntoSlots } from './expand'
import { parseBibleXml } from '../bible/parse'
import type { Presentation, Schedule, Song } from '../types'

const translation = parseBibleXml(
  `<bible translation="T"><testament name="New"><book number="43">
     <chapter number="3"><verse number="16">For God so loved the world.</verse><verse number="17">For God sent the Son.</verse><verse number="18">Whoever believes.</verse></chapter>
   </book></testament></bible>`,
  't'
)

const songs: Song[] = [
  { id: 's1', title: 'Grace', stanzas: [['line one', 'line two'], ['line three']], createdAt: 0, updatedAt: 0 }
]

const stores = { songs, translations: [translation] }

let n = 0
const id = () => `id${++n}`

describe('expandSource', () => {
  it('expands a bible passage into one slide per verse, in order', () => {
    const slides = expandSource({ kind: 'bible', translationId: 't', bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 18 }, stores)
    expect(slides).toHaveLength(3)
    expect(slides.map((s) => s.title)).toEqual(['John 3:16', 'John 3:17', 'John 3:18'])
    expect(slides[0].lines).toEqual(['For God so loved the world.'])
  })
  it('expands a song stanza', () => {
    const slides = expandSource({ kind: 'song', songId: 's1', stanzaIndex: 0 }, stores)
    expect(slides[0].lines).toEqual(['line one', 'line two'])
  })
  it('returns nothing for missing content', () => {
    expect(expandSource({ kind: 'song', songId: 'nope', stanzaIndex: 0 }, stores)).toEqual([])
  })
})

describe('presentations and schedules', () => {
  const presentation: Presentation = {
    id: 'p1',
    name: 'Sunday',
    slides: [
      { kind: 'song', songId: 's1', stanzaIndex: 0 },
      { kind: 'song', songId: 's1', stanzaIndex: 1 },
      { kind: 'bible', translationId: 't', bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 17 }
    ]
  }

  it('expands a slide range of a presentation', () => {
    expect(expandPresentation(presentation, stores, 1, 1)).toHaveLength(1)
    expect(expandPresentation(presentation, stores)).toHaveLength(4)
  })

  it('splits a presentation into schedule slots at cuts', () => {
    const items = splitPresentationIntoSlots(presentation, [2], id)
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ startSlide: 0, slideCount: 2 })
    expect(items[1]).toMatchObject({ startSlide: 2, slideCount: 1 })
  })

  it('expands a schedule in slot order', () => {
    const schedule: Schedule = {
      id: 'sch',
      name: 'Test',
      updatedAt: 0,
      items: [
        { id: 'i1', presentationId: 'p1', startSlide: 2, slideCount: 1 },
        { id: 'i2', presentationId: 'p1', startSlide: 0, slideCount: 1 }
      ]
    }
    const slides = expandSchedule(schedule, [presentation], stores)
    expect(slides.map((s) => s.title)).toEqual(['John 3:16', 'John 3:17', 'Grace'])
  })

  it('moves schedule items', () => {
    const items = [
      { id: 'a', presentationId: 'p', startSlide: 0, slideCount: 1 },
      { id: 'b', presentationId: 'p', startSlide: 1, slideCount: 1 },
      { id: 'c', presentationId: 'p', startSlide: 2, slideCount: 1 }
    ]
    expect(moveScheduleItem(items, 'a', 2).map((i) => i.id)).toEqual(['b', 'c', 'a'])
    expect(moveScheduleItem(items, 'c', 0).map((i) => i.id)).toEqual(['c', 'a', 'b'])
    expect(moveScheduleItem(items, 'zzz', 0)).toEqual(items)
  })
})
