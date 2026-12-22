import type electron from 'electron'
import { readFileSync } from 'node:fs'
import { parseBibleXml } from '@shared/bible/parse'
import type { Action } from '@shared/state/state'
import type { AppState, DisplaySlide, Song } from '@shared/types'
import { expandSource, storesFromState } from '@shared/presentation/expand'

type Win = electron.BrowserWindow

export interface SmokeDeps {
  dispatch: (action: Action) => void
  getState: () => AppState
  control: () => Win | null
  output: () => Win | null
  getDisplays: () => import('@shared/types').DisplayInfo[]
  biblePath?: string
}

interface Check {
  name: string
  ok: boolean
  detail?: string
}

const rendererLogs: string[] = []

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function runSmoke(deps: SmokeDeps): Promise<boolean> {
  try {
    return await runSmokeSteps(deps)
  } catch (error) {
    console.log('E2E_ERROR', error instanceof Error ? error.stack : error)
    console.log('E2E_RENDERER_LOGS', JSON.stringify(rendererLogs.slice(-20), null, 2))
    return false
  }
}

async function runSmokeSteps(deps: SmokeDeps): Promise<boolean> {
  const checks: Check[] = []
  const check = (name: string, ok: boolean, detail?: unknown) => {
    console.log(`E2E_STEP ${ok ? 'PASS' : 'FAIL'} ${name}${ok || detail === undefined ? '' : ' :: ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 300)}`)
    checks.push({ name, ok, detail: detail === undefined ? undefined : String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 300) })
  }

  const control = deps.control()
  const output = deps.output()
  if (!control || !output) {
    console.log('E2E_RESULTS', JSON.stringify([{ name: 'windows exist', ok: false }]))
    return false
  }

  const inControl = (js: string) => control.webContents.executeJavaScript(js)
  const inOutput = (js: string) => output.webContents.executeJavaScript(js)

  for (const win of [control, output]) {
    win.webContents.on('console-message', (...args: unknown[]) => {
      const event = args[0] as { message?: unknown } | undefined
      const message = event && typeof event === 'object' && 'message' in event ? event.message : args[1]
      rendererLogs.push(`${win.getTitle()}: ${String(message)}`)
    })
  }

  const waitFor = async (win: Win, expr: string, timeoutMs = 6000): Promise<boolean> => {
    const started = Date.now()
    while (Date.now() - started < timeoutMs) {
      try {
        const value = await Promise.race([
          win.webContents.executeJavaScript(expr),
          new Promise((resolve) => setTimeout(() => resolve(false), 2500))
        ])
        if (value) return true
      } catch {
        // page may still be settling
      }
      await sleep(120)
    }
    return false
  }

  // ---------- 4. Bible import ----------
  if (deps.biblePath) {
    const translation = parseBibleXml(readFileSync(deps.biblePath, 'utf8'), deps.biblePath)
    deps.dispatch({ type: 'bible.import', translation })
    check('4. bible imported into state', deps.getState().translations.length === 1, translation.name)
    const searchReady = await waitFor(control, `!!document.querySelector('.ref-input input')`)
    check('4. typing box rendered in the Bible tab', searchReady)
    await inControl(`Array.from(document.querySelectorAll('.main-tabs button')).find((b) => b.innerText === 'Media').click()`)
    await sleep(150)
    await inControl(`Array.from(document.querySelectorAll('.main-tabs button')).find((b) => b.innerText === 'Bible').click()`)
    await sleep(200)
    await inControl(`document.querySelector('.ref-input').click()`)
  }

  // ---------- 5+6. Type a reference in the segmented field ----------
  const john3Count = deps.getState().translations[0]?.books.find((b) => b.number === 43)?.chapters.find((c) => c.number === 3)?.verses.length ?? 0
  const press = async (key: string) => {
    const shown = await inControl(`(() => {
      const el = document.activeElement
      if (!el) return 'no focus'
      el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true }))
      return (el.className || el.tagName) + ' | ' + (document.querySelector('.ref-input')?.innerText.replace(/\s+/g, ' ') ?? 'no field')
    })()`)
    if (process.env['TEEJAY_KEY_DEBUG']) console.log('KEY', JSON.stringify(key), '=>', shown)
    await sleep(45)
  }
  const pressAll = async (keys: string[]) => { for (const key of keys) await press(key) }

  await pressAll(['j', 'n', ' ', '3', ' ', '1', '6', ' ', '1', '8'])
  const refText = (await inControl(`document.querySelector('.ref-input').innerText`)).replace(/\s+/g, ' ')
  check('5. typed reference fills all segments', refText.replace(/\s+/g, '').includes('John3:16-18'), refText)
  const typedResults = await waitFor(control, `document.querySelectorAll('.bible-result').length === ${john3Count}`)
  check('5. typing a reference lists the whole chapter', typedResults, john3Count)
  const inRange = await inControl(`document.querySelectorAll('.bible-result.in-range').length`)
  check('5. typed range is highlighted in the list', inRange === 3, inRange)
  const rangeCounter = await inControl(`document.querySelectorAll('.pane')[0].querySelector('.pane-counter').innerText`)
  check('6. preview follows typing with the range', rangeCounter === '1 / 3', rangeCounter)

  // Enter sends it live, EasyWorship style
  await press('Enter')
  const liveShown = await waitFor(output, `document.body.innerText.includes('For God so loved')`)
  check('10. Enter sends the reference live', liveShown)
  const livePaneListed = await waitFor(control, `document.querySelectorAll('.pane')[1]?.querySelectorAll('.slide-list li').length === 3`)
  check('6. live pane lists the passage', livePaneListed)

  // ---------- 7. History ----------
  check('7. history records the taken verse', deps.getState().history.length === 1 && deps.getState().history[0].reference === 'John 3:16', deps.getState().history.map((h) => h.reference))

  // Step live forward from the live pane
  await inControl(`(() => { const btns = document.querySelectorAll('.pane')[1].querySelectorAll('.pane-controls button'); btns[btns.length - 1].click() })()`)
  const nextShown = await waitFor(output, `document.body.innerText.includes('For God sent the Son')`)
  check('10. stepping live moves to verse 17', nextShown)
  check('7. history grows as verses are visited', deps.getState().history.length === 2, deps.getState().history.map((h) => h.reference))

  // ---------- 5. Segments: guess, jump, walk back ----------
  await inControl(`document.querySelector('.ref-input').click()`)
  await press('Escape')
  await pressAll(['j', 'n'])
  const justBook = (await inControl(`document.querySelector('.ref-input').innerText`)).replace(/\s+/g, ' ')
  check('5. book guesses while you type', justBook.startsWith('John 1'), justBook)
  await pressAll([' ', '3', ' ', '1', '6'])
  const singlePreviewed = await waitFor(control, `document.querySelectorAll('.pane')[0].querySelector('.pane-counter').innerText === '16 / ${john3Count}'`)
  check('6. single verse previews the chapter at the verse', singlePreviewed, await inControl(`document.querySelectorAll('.pane')[0].querySelector('.pane-counter').innerText`))
  await press('ArrowLeft')
  const backSegment = await inControl(`document.querySelector('.ref-input .ref-seg.active')?.innerText ?? 'none'`)
  check('5. left arrow walks back a segment', backSegment === '3', backSegment)

  await press('ArrowRight')
  await press('ArrowRight')
  const endSegment = await inControl(`document.querySelector('.ref-input .ref-seg.active')?.innerText ?? 'none'`)
  check('5. right arrow jumps to the range end', endSegment === '16', endSegment)

  // Out of range digits are ignored, not clamped
  await press('9')
  const endOob = await inControl(`document.querySelector('.ref-input .ref-seg.active')?.innerText ?? 'none'`)
  check('5. out of range verse digits are ignored', endOob === '16', endOob)
  await press('ArrowLeft')
  await press('ArrowLeft')
  await press('9')
  await press('9')
  const chapterOob = await inControl(`document.querySelector('.ref-input .ref-seg.active')?.innerText ?? 'none'`)
  check('5. out of range chapter digits are ignored', chapterOob === '9', chapterOob)

  // Mouse: click the verse segment and type straight into it
  await inControl(`document.querySelector('.ref-input .ref-verse').click()`)
  await press('2')
  await press('0')
  const verseAfterClick = await inControl(`document.querySelector('.ref-input .ref-verse').innerText`)
  check('5. clicking a segment edits it directly', verseAfterClick === '20', verseAfterClick)

  // Letters jump back to the book segment
  await inControl(`document.querySelector('.ref-input .ref-chapter').click()`)
  await press('r')
  const activeAfterLetter = await inControl(`document.querySelector('.ref-input .ref-seg.active')?.className ?? 'none'`)
  check('5. typing a letter jumps back to the book', activeAfterLetter.includes('ref-book'), activeAfterLetter)

  // Numbered book names keep their space: "1 The" -> 1 Thessalonians
  await press('Escape')
  await pressAll(['1', ' ', 't', 'h', 'e'])
  const numbered = (await inControl(`document.querySelector('.ref-input').innerText`)).replace(/\s+/g, ' ')
  check('5. numbered book names keep their space', numbered.startsWith('1 Thessalonians'), numbered)

  // Keyword (contextual) search mode
  await inControl(`document.querySelector('.bible-search .mode-toggle').click()`)
  await sleep(150)
  await inControl(`(() => {
    const input = document.querySelector('.bible-search input')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, 'hope')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  const keywordResults = await waitFor(control, `document.querySelectorAll('.bible-result').length > 0`)
  check('5. keyword mode searches verse text', keywordResults)
  await inControl(`document.querySelector('.bible-search .mode-toggle').click()`)
  await sleep(150)

  // ---------- 8+9. Songs ----------
  const songA: Song = {
    id: 'smoke-song-a', title: 'Amazing Grace', createdAt: 1, updatedAt: 1,
    stanzas: [['Amazing grace how sweet the sound', 'That saved a wretch like me'], ['I once was lost', 'But now am found']]
  }
  const songB: Song = {
    id: 'smoke-song-b', title: 'Grace Alone', createdAt: 1, updatedAt: 1,
    stanzas: [['Grace alone', 'Every promise']]
  }
  deps.dispatch({ type: 'song.save', song: songA })
  deps.dispatch({ type: 'song.save', song: songB })
  await inControl(`Array.from(document.querySelectorAll('.main-tabs button')).find(b => b.innerText === 'Songs').click()`)
  await sleep(150)
  const searchTyped = await inControl(`(() => {
    const input = document.querySelector('input[placeholder^="Search every line"]')
    if (!input) return 'no input'
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, 'grace')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return 'ok'
  })()`)
  check('9. song search typed', searchTyped === 'ok')
  const resultsShown = await waitFor(control, `document.querySelectorAll('.search-result').length >= 2`)
  check('9. search matches both songs across lines', resultsShown)
  const { searchSongs } = await import('@shared/songs/search')
  const ranking = searchSongs(
    [
      { id: 'first', title: 'First line', stanzas: [['hope is here', 'other line']], createdAt: 0, updatedAt: 0 },
      { id: 'later', title: 'Later line', stanzas: [['other line', 'hope is here']], createdAt: 0, updatedAt: 0 }
    ],
    'hope'
  )
  check('9. first-line match outranks a later-line match', ranking[0]?.song.id === 'first', ranking.map((r) => [r.song.id, r.score]))

  await inControl(`document.querySelector('.search-result .match-line').click()`)
  await sleep(150)
  await inControl(`document.querySelectorAll('.pane')[0].querySelector('button.take').click()`)
  const songLive = await waitFor(output, `document.body.innerText.includes('Amazing grace') || document.body.innerText.includes('Grace alone') || document.body.innerText.includes('Every promise')`)
  check('8. song stanza goes live', songLive, await inOutput(`document.body.innerText.slice(0, 120)`))

  // ---------- 11+12. Theme font, alignment, margins ----------
  const theme = deps.getState().themes.find((t) => t.id === deps.getState().settings.themeId)!
  deps.dispatch({ type: 'theme.save', theme: { ...theme, margins: { top: 5, right: 7, bottom: 9, left: 11 }, align: 'right', fontSize: 55 } })
  const paddingOk = await waitFor(output, `(() => { const el = Array.from(document.querySelectorAll('div')).find(d => d.style && d.style.padding); return el && el.style.padding === '5% 7% 9% 11%' })()`)
  check('12. four independent margins reach the output', paddingOk)
  const alignOk = await inOutput(`(() => { const el = Array.from(document.querySelectorAll('div')).find(d => d.style && d.style.textAlign); return el && el.style.textAlign === 'right' })()`)
  check('11. alignment reaches the output', alignOk)

  // ---------- 16. Black / logo ----------
  deps.dispatch({ type: 'output.flags', patch: { black: true } })
  const blackShown = await waitFor(output, `!!document.querySelector('.output-black')`)
  check('16. black screen', blackShown)
  deps.dispatch({ type: 'output.flags', patch: { black: false, logo: true } })
  const logoShown = await waitFor(output, `!!document.querySelector('.output-logo')`)
  check('16. logo screen', logoShown)
  deps.dispatch({ type: 'output.flags', patch: { logo: false } })

  // ---------- 18-20. Presentation live edit ----------
  deps.dispatch({ type: 'presentation.save', presentation: { id: 'smoke-pres', name: 'Smoke set', slides: [{ kind: 'song', songId: songA.id, stanzaIndex: 0 }] } })
  deps.dispatch({ type: 'schedule.addItem', item: { id: 'smoke-item', presentationId: 'smoke-pres', startSlide: 0, slideCount: 1, label: 'Smoke set' } })
  const origin = { presentationId: 'smoke-pres', startSlide: 0, slideCount: 1 }
  const slides: DisplaySlide[] = expandSource({ kind: 'song', songId: songA.id, stanzaIndex: 0 }, storesFromState(deps.getState()))
  deps.dispatch({ type: 'preview.set', slides, label: 'Smoke set', origin })
  deps.dispatch({ type: 'live.take' })
  deps.dispatch({ type: 'presentation.save', presentation: { id: 'smoke-pres', name: 'Smoke set', slides: [{ kind: 'song', songId: songA.id, stanzaIndex: 1 }] } })
  const updated = deps.getState().live.slides[0]?.lines.includes('I once was lost')
  check('20. editing a presentation updates live immediately', Boolean(updated), deps.getState().live.slides[0]?.lines)

  // ---------- 27. Remote web control ----------
  const { WebSocket } = await import('ws')
  const port = deps.getState().settings.remotePort
  const remoteOk = await new Promise<boolean>((resolve) => {
    const ws = new WebSocket(`ws://localhost:${port}/ws`)
    const done = (ok: boolean) => { try { ws.close() } catch { /* ignore */ } resolve(ok) }
    const timer = setTimeout(() => done(false), 5000)
    let sawSnapshot = false
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'state' && !sawSnapshot) {
        sawSnapshot = true
        const before = deps.getState().activePane
        ws.send(JSON.stringify({ type: 'action', action: { type: 'pane.step', delta: 1 } }))
        setTimeout(() => {
          clearTimeout(timer)
          done(deps.getState().activePane !== before)
        }, 400)
      }
    })
    ws.on('error', () => { clearTimeout(timer); done(false) })
  })
  check('27. remote web socket controls the active pane', remoteOk)

  // ---------- 13-15, 25: pictures and videos as slides, backgrounds, mixed slideshows ----------
  const mediaSource = process.env['TEEJAY_SMOKE_MEDIA_DIR']
  if (mediaSource) {
    const { join } = await import('node:path')
    const { copyFileSync } = await import('node:fs')
    const { mediaDir } = await import('./persistence')
    const imagePath = join(mediaDir(), 'smoke-image.png')
    const videoPath = join(mediaDir(), 'smoke-video.mp4')
    copyFileSync(join(mediaSource, 'test-image.png'), imagePath)
    copyFileSync(join(mediaSource, 'test-video.mp4'), videoPath)
    deps.dispatch({ type: 'media.add', item: { id: 'smoke-image', name: 'smoke-image.png', kind: 'image', path: imagePath } })
    deps.dispatch({ type: 'media.add', item: { id: 'smoke-video', name: 'smoke-video.mp4', kind: 'video', path: videoPath } })

    await inControl(`Array.from(document.querySelectorAll('.main-tabs button')).find(b => b.innerText === 'Media').click()`)
    await sleep(150)
    check('14. media cards rendered', await waitFor(control, `document.querySelectorAll('.media-card').length >= 2`))

    await inControl(`Array.from(document.querySelectorAll('.media-card')).find(c => c.innerText.includes('smoke-image')).click()`)
    await sleep(120)
    await inControl(`document.querySelectorAll('.pane')[0].querySelector('button.take').click()`)
    const imageLive = await waitFor(output, `(() => { const img = document.querySelector('.slide-anim img'); return !!img && img.complete && img.naturalWidth > 0 })()`)
    check('14. picture slide shown in output', imageLive)
    check('13. picture fit cover by default', await inOutput(`document.querySelector('.slide-anim img')?.style.objectFit === 'cover'`))

    const themeNow = deps.getState().themes.find((t) => t.id === deps.getState().settings.themeId)!
    deps.dispatch({ type: 'theme.save', theme: { ...themeNow, background: { ...themeNow.background, fit: 'contain' } } })
    check('13. picture fit contain applies', await waitFor(output, `document.querySelector('.slide-anim img')?.style.objectFit === 'contain'`))
    deps.dispatch({ type: 'theme.save', theme: { ...themeNow, background: { ...themeNow.background, fit: 'stretch' } } })
    check('13. picture fit stretch applies', await waitFor(output, `document.querySelector('.slide-anim img')?.style.objectFit === 'fill'`))

    await inControl(`Array.from(document.querySelectorAll('.media-card')).find(c => c.innerText.includes('smoke-video')).click()`)
    await sleep(120)
    await inControl(`document.querySelectorAll('.pane')[0].querySelector('button.take').click()`)
    const videoLive = await waitFor(output, `(() => { const v = document.querySelector('.slide-anim video'); return !!v && v.readyState >= 1 })()`)
    check('14. video slide plays in output', videoLive)

    // ---------- 24. YouTube embed and live camera feed ----------
    await inControl(`(() => {
      const input = document.querySelector('input[placeholder^="YouTube"]')
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(input, 'https://youtu.be/abc123')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      Array.from(document.querySelectorAll('button')).find((b) => b.innerText === 'Open').click()
    })()`)
    await sleep(150)
    await inControl(`document.querySelectorAll('.pane')[0].querySelector('button.take').click()`)
    const embedLive = await waitFor(output, `document.querySelector('.slide-anim iframe')?.src === 'https://www.youtube.com/embed/abc123?autoplay=1&rel=0'`)
    check('24. YouTube link embeds in the output', embedLive, await inOutput(`document.querySelector('.slide-anim iframe')?.src`))

    await inControl(`Array.from(document.querySelectorAll('button')).find((b) => b.innerText.includes('Live feed')).click()`)
    await sleep(150)
    await inControl(`document.querySelectorAll('.pane')[0].querySelector('button.take').click()`)
    const cameraHandled = await waitFor(output, `!!document.querySelector('.slide-anim video, .slide-anim .slide-empty')`)
    check('24. live feed slide renders, camera or clear fallback', cameraHandled, await inOutput(`document.querySelector('.slide-anim')?.innerText`))

    // Background media behind a text slide
    const themeForBg = deps.getState().themes.find((t) => t.id === deps.getState().settings.themeId)!
    deps.dispatch({ type: 'theme.save', theme: { ...themeForBg, background: { ...themeForBg.background, mediaId: 'smoke-image' } } })
    const songSlides = expandSource({ kind: 'song', songId: songA.id, stanzaIndex: 0 }, storesFromState(deps.getState()))
    deps.dispatch({ type: 'preview.set', slides: songSlides, label: 'Background check' })
    deps.dispatch({ type: 'live.take' })
    const bgShown = await waitFor(output, `(() => { const img = Array.from(document.querySelectorAll('img')).find(i => i.style.position === 'absolute'); return !!img && document.body.innerText.includes('Amazing grace') })()`)
    check('15. picture works as a background behind text', bgShown)

    // Mixed slideshow: song verse, bible verse, image and video in one presentation
    const mixed = {
      id: 'smoke-mixed',
      name: 'Mixed',
      slides: [
        { kind: 'song' as const, songId: songA.id, stanzaIndex: 0 },
        { kind: 'bible' as const, translationId: deps.getState().translations[0].id, bookNumber: 43, chapter: 3, verseStart: 16, verseEnd: 16 },
        { kind: 'image' as const, mediaId: 'smoke-image' },
        { kind: 'video' as const, mediaId: 'smoke-video' }
      ]
    }
    deps.dispatch({ type: 'presentation.save', presentation: mixed })
    const { expandPresentation } = await import('@shared/presentation/expand')
    const expanded = expandPresentation(mixed, storesFromState(deps.getState()))
    check('25. slideshow mixes song, bible, image and video', JSON.stringify(expanded.map((s) => s.kind)) === JSON.stringify(['text', 'text', 'image', 'video']), expanded.map((s) => s.kind))

    // ---------- 28. PowerPoint import ----------
    const waitForState = async (fn: () => boolean, timeoutMs = 20000): Promise<boolean> => {
      const started = Date.now()
      while (Date.now() - started < timeoutMs) {
        if (fn()) return true
        await sleep(150)
      }
      return false
    }
    const deckPath = join(mediaDir(), 'smoke-deck.pptx')
    copyFileSync(join(mediaSource, 'test-deck.pptx'), deckPath)
    deps.dispatch({ type: 'media.add', item: { id: 'smoke-deck', name: 'smoke-deck.pptx', kind: 'pptx', path: deckPath } })
    await sleep(150)
    const deckCardReady = await waitFor(control, `Array.from(document.querySelectorAll('.media-card')).some((c) => c.innerText.includes('smoke-deck'))`)
    check('28. deck appears in the media grid', deckCardReady)
    await inControl(`window.addEventListener('unhandledrejection', (e) => console.error('UNHANDLED', String(e.reason)))`)
    const clickOutcome = await inControl(`(() => {
      const card = Array.from(document.querySelectorAll('.media-card')).find((c) => c.innerText.includes('smoke-deck'))
      if (!card) return 'no card'
      const btn = card.querySelector('button.mini')
      if (!btn) return 'no button'
      if (btn.disabled) return 'disabled'
      btn.click()
      return 'clicked ' + btn.innerText
    })()`)
    check('28. import button clicked', clickOutcome === 'clicked Import slides', clickOutcome)
    const deckParsed = await waitForState(() => deps.getState().presentations.some((p) => p.name === 'smoke-deck.pptx' && p.slides.length === 3))
    check('28. deck parsed into 3 slides', deckParsed, { presentations: deps.getState().presentations.map((p) => [p.name, p.slides.length]), logs: rendererLogs.slice(-20) })
    await waitFor(control, `Array.from(document.querySelectorAll('.thread-row')).some((i) => i.innerText.includes('smoke-deck'))`)
    await inControl(`Array.from(document.querySelectorAll('.thread-row')).find((i) => i.innerText.includes('smoke-deck')).click()`)
    await sleep(200)
    await inControl(`document.querySelectorAll('.pane')[0].querySelector('button.take').click()`)
    const deckSlideShown = await waitFor(output, `document.querySelector('.pptx-stage')?.innerText.includes('Slide One')`, 20000)
    check('28. first PowerPoint slide renders in output', deckSlideShown, await inOutput(`document.querySelector('.pptx-stage')?.innerText?.slice(0, 120)`))
    await inControl(`(() => { const btns = document.querySelectorAll('.pane')[1].querySelectorAll('.pane-controls button'); btns[btns.length - 1].click() })()`)
    const deckSlideTwo = await waitFor(output, `document.querySelector('.pptx-stage')?.innerText.includes('Slide Two')`, 20000)
    check('28. stepping to the next PowerPoint slide works', deckSlideTwo, await inOutput(`document.querySelector('.pptx-stage')?.innerText?.slice(0, 120)`))
  }

  // ---------- 26. Presenter view layout ----------
  const presenter = await inControl(`(() => {
    const pane = document.querySelectorAll('.pane')[0]
    const thumbs = pane.querySelectorAll('.pane-sides .side-thumb')
    return { thumbs: thumbs.length, rendered: Array.from(thumbs).every((t) => !!t.querySelector('.stage')) }
  })()`)
  check('26. presenter view shows previous and next thumbnails', presenter?.thumbs === 2 && presenter?.rendered, presenter)

  // ---------- 22. Pick which screen shows the presentation ----------
  const displays = deps.getDisplays()
  deps.dispatch({ type: 'settings.update', patch: { outputDisplayId: displays[0]?.id ?? null } })
  await sleep(250)
  const outBounds = output.getBounds()
  const target = displays[0]?.bounds
  check('22. output window sits on the chosen display', !!target && outBounds.x === target.x && outBounds.width === target.width && outBounds.height === target.height, { outBounds, target })

  // ---------- 21. Save and load schedules ----------
  deps.dispatch({ type: 'schedule.save', schedule: { id: 'smoke-sched-a', name: 'Sunday A', items: [], updatedAt: 1 } })
  deps.dispatch({ type: 'schedule.save', schedule: { id: 'smoke-sched-b', name: 'Sunday B', items: [], updatedAt: 2 } })
  deps.dispatch({ type: 'schedule.load', id: 'smoke-sched-a' })
  check('21. schedule loads by id', deps.getState().currentScheduleId === 'smoke-sched-a', deps.getState().currentScheduleId)
  deps.dispatch({ type: 'schedule.load', id: 'smoke-sched-b' })
  check('21. switching schedules works', deps.getState().currentScheduleId === 'smoke-sched-b')

  const failed = checks.filter((c) => !c.ok)

  if (process.env['TEEJAY_SMOKE_SHOTS']) {
    const { join } = await import('node:path')
    const { writeFileSync } = await import('node:fs')
    const dir = process.env['TEEJAY_SMOKE_SHOTS']
    if (deps.getState().output.black || deps.getState().output.logo) deps.dispatch({ type: 'output.flags', patch: { black: false, logo: false } })
    await sleep(300)
    // Leave the Bible tab on screen with a typed passage for the captured shot.
    await control.webContents.executeJavaScript(`Array.from(document.querySelectorAll('.main-tabs button')).find((b) => b.innerText === 'Bible')?.click()`)
    await sleep(250)
    for (const key of ['j', 'n', ' ', '3', ' ', '1', '6', ' ', '1', '8']) {
      await control.webContents.executeJavaScript(`(() => {
        const input = document.querySelector('.ref-input input')
        if (!input) return
        input.focus()
        input.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true }))
      })()`)
      await sleep(45)
    }
    await sleep(400)
    const capture = async (win: Win, file: string) => {
      const png = await Promise.race([
        win.webContents.capturePage(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000))
      ])
      if (png) writeFileSync(join(dir, file), png.toPNG())
      else console.log('CAPTURE_TIMEOUT', file)
    }
    await capture(control, 'ui-control.png')
    await capture(output, 'ui-output.png')
  }

  console.log('E2E_RESULTS', JSON.stringify(checks, null, 2))
  console.log(`E2E_SUMMARY ${checks.length - failed.length}/${checks.length} passed`)
  return failed.length === 0
}
