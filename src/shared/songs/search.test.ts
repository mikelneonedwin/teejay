import { describe, expect, it } from 'vitest'
import { searchSongs } from './search'
import type { Song } from '../types'

function song(id: string, title: string, stanzas: string[][]): Song {
  return { id, title, stanzas, createdAt: 0, updatedAt: 0 }
}

const songs: Song[] = [
  song('a', 'Amazing Grace', [['Amazing grace how sweet the sound', 'That saved a wretch like me'], ['I once was lost but now am found', 'Was blind but now I see']]),
  song('b', 'Grace Alone', [['Every promise we can make', 'Every prayer and step of faith', 'Grace alone'], ['Grace alone']]),
  song('c', 'Holy Holy Holy', [['Holy holy holy Lord God almighty', 'Early in the morning our song shall rise to thee']])
]

describe('searchSongs', () => {
  it('searches every line of every song', () => {
    const results = searchSongs(songs, 'wretch')
    expect(results).toHaveLength(1)
    expect(results[0].song.id).toBe('a')
    expect(results[0].matches[0].lineIndex).toBe(1)
  })
  it('ranks first-line matches above later-line matches', () => {
    const results = searchSongs(songs, 'grace')
    const ids = results.map((r) => r.song.id)
    // "Grace Alone" has grace in first lines, Amazing Grace only in title/second stanza first line
    expect(ids).toContain('b')
    const graceAlone = results.find((r) => r.song.id === 'b')!
    const amazing = results.find((r) => r.song.id === 'a')!
    expect(graceAlone.score).toBeGreaterThan(amazing.score)
  })
  it('marks first-line matches', () => {
    const results = searchSongs(songs, 'holy')
    expect(results[0].matches.every((m) => m.isFirstLine || m.lineIndex > 0)).toBe(true)
    expect(results[0].matches.some((m) => m.isFirstLine)).toBe(true)
  })
  it('returns nothing for an empty query', () => {
    expect(searchSongs(songs, '   ')).toEqual([])
  })
  it('matches across all terms', () => {
    const results = searchSongs(songs, 'blind see')
    expect(results[0].song.id).toBe('a')
  })
})
