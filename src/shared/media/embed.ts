/**
 * Turns a pasted video URL into something embeddable. YouTube links of every
 * common shape become player embeds; anything else is passed through as is.
 */
export function toEmbedUrl(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    const host = url.hostname.replace(/^www\./, '')
    let id: string | null = null
    if (host === 'youtu.be') {
      id = url.pathname.split('/')[1] ?? null
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v')
      else if (url.pathname.startsWith('/live/')) id = url.pathname.split('/')[2] ?? null
      else if (url.pathname.startsWith('/embed/')) id = url.pathname.split('/')[2] ?? null
      else if (url.pathname.startsWith('/shorts/')) id = url.pathname.split('/')[2] ?? null
    }
    if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`
    return url.toString()
  } catch {
    return null
  }
}
