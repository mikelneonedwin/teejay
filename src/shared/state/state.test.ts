import { describe, expect, it } from 'vitest'
import { createInitialState, historyEntryFor, reduce, stepPane } from './state'
import type { DisplaySlide } from '../types'

const bibleSlide: DisplaySlide = {
  id: 's1',
  kind: 'text',
  lines: ['For God so loved the world'],
  title: 'John 3:16',
  source: { kind: 'bible', translationId: 't', bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 16 }
}
const songSlide: DisplaySlide = { id: 's2', kind: 'text', lines: ['Amazing grace'], title: 'Amazing Grace' }

describe('state reducer', () => {
  it('takes preview to live and clears black/logo', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'preview.set', slides: [bibleSlide, songSlide], label: 'John 3' })
    state = reduce(state, { type: 'output.flags', patch: { black: true, logo: true } })
    state = reduce(state, { type: 'live.take' })
    expect(state.live.slides).toHaveLength(2)
    expect(state.output.black).toBe(false)
    expect(state.output.logo).toBe(false)
  })

  it('records history only for bible slides, once per consecutive verse', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'preview.set', slides: [bibleSlide, songSlide], label: 'x' })
    state = reduce(state, { type: 'live.take' })
    expect(state.history).toHaveLength(1)
    expect(state.history[0].reference).toBe('John 3:16')
    state = reduce(state, { type: 'live.take' })
    expect(state.history).toHaveLength(1)
    state = reduce(state, { type: 'live.step', delta: 1 })
    expect(state.history).toHaveLength(1)
    state = reduce(state, { type: 'live.select', index: 0 })
    expect(state.history).toHaveLength(1)
  })

  it('clamps stepping at both ends', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'preview.set', slides: [bibleSlide, songSlide], label: 'x' })
    state = reduce(state, { type: 'preview.step', delta: -1 })
    expect(state.preview.index).toBe(0)
    state = reduce(state, { type: 'preview.step', delta: 99 })
    expect(state.preview.index).toBe(1)
  })

  it('steps panes down and wraps', () => {
    expect(stepPane('schedule', 1)).toBe('preview')
    expect(stepPane('preview', 1)).toBe('live')
    expect(stepPane('live', 1)).toBe('schedule')
    expect(stepPane('schedule', -1)).toBe('live')
  })

  it('saves songs by id', () => {    let state = createInitialState()
    const song = { id: 'a', title: 'One', stanzas: [['x']], createdAt: 1, updatedAt: 1 }
    state = reduce(state, { type: 'song.save', song })
    state = reduce(state, { type: 'song.save', song: { ...song, title: 'Two' } })
    expect(state.songs).toHaveLength(1)
    expect(state.songs[0].title).toBe('Two')
  })

  it('creates a schedule on the first added item', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'schedule.addItem', item: { id: 'i1', presentationId: 'p', startSlide: 0, slideCount: 1 } }, 1000)
    expect(state.schedules).toHaveLength(1)
    expect(state.schedules[0].items.map((i) => i.id)).toEqual(['i1'])
    expect(state.currentScheduleId).toBe(state.schedules[0].id)
    state = reduce(state, { type: 'schedule.addItem', item: { id: 'i2', presentationId: 'p', startSlide: 1, slideCount: 1 } }, 2000)
    expect(state.schedules[0].items.map((i) => i.id)).toEqual(['i1', 'i2'])
  })

  it('builds history entries from bible slides', () => {
    expect(historyEntryFor(songSlide)).toBeNull()
    expect(historyEntryFor(bibleSlide)?.reference).toBe('John 3:16')
  })
})
