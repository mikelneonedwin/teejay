import type { Song } from '../types'

export interface SongMatchLine {
  stanzaIndex: number
  lineIndex: number
  line: string
  isFirstLine: boolean
}

export interface SongSearchResult {
  song: Song
  score: number
  matches: SongMatchLine[]
}

/**
 * Searches every line of every song. Matches on first lines of stanzas rank
 * higher than matches on later lines, and title matches rank highest.
 */
export function searchSongs(songs: Song[], query: string): SongSearchResult[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return []

  const results: SongSearchResult[] = []
  for (const song of songs) {
    let score = 0
    const matches: SongMatchLine[] = []
    const title = song.title.toLowerCase()
    if (terms.every((t) => title.includes(t))) score += 100
    else if (terms.some((t) => title.includes(t))) score += 40

    song.stanzas.forEach((stanza, stanzaIndex) => {
      stanza.forEach((line, lineIndex) => {
        const lower = line.toLowerCase()
        const hits = terms.filter((t) => lower.includes(t)).length
        if (!hits) return
        const isFirstLine = lineIndex === 0
        // First line of a stanza beats later lines; earlier stanzas beat later ones.
        const lineScore = hits * (isFirstLine ? 30 : 10) + (isFirstLine ? 10 : 0) + Math.max(0, 10 - stanzaIndex)
        score += lineScore
        matches.push({ stanzaIndex, lineIndex, line, isFirstLine })
      })
    })

    if (matches.length) results.push({ song, score, matches })
  }
  return results.sort((a, b) => b.score - a.score || a.song.title.localeCompare(b.song.title))
}
