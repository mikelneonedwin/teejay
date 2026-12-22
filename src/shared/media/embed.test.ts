import { describe, expect, it } from 'vitest'
import { toEmbedUrl } from './embed'

describe('toEmbedUrl', () => {
  it('converts every common YouTube shape', () => {
    const expected = 'https://www.youtube.com/embed/abc123?autoplay=1&rel=0'
    expect(toEmbedUrl('https://www.youtube.com/watch?v=abc123')).toBe(expected)
    expect(toEmbedUrl('https://youtu.be/abc123')).toBe(expected)
    expect(toEmbedUrl('https://www.youtube.com/live/abc123')).toBe(expected)
    expect(toEmbedUrl('https://www.youtube.com/embed/abc123')).toBe(expected)
    expect(toEmbedUrl('https://m.youtube.com/watch?v=abc123&t=30')).toBe(expected)
    expect(toEmbedUrl('youtu.be/abc123')).toBe(expected)
  })
  it('passes other web pages through', () => {
    expect(toEmbedUrl('https://vimeo.com/12345')).toBe('https://vimeo.com/12345')
    expect(toEmbedUrl('example.org/page')).toBe('https://example.org/page')
  })
  it('rejects empty and garbage input', () => {
    expect(toEmbedUrl('   ')).toBeNull()
    expect(toEmbedUrl('not a url at all ::')).toBeNull()
  })
})
