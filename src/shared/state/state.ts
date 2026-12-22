import type { AppState, DisplaySlide, HistoryEntry, LivePane, MediaItem, OutputFlags, Pane, Presentation, Schedule, ScheduleItem, Settings, Song, Theme, Translation } from '../types'
import { DARK_THEME, DEFAULT_THEME, LIGHT_THEME } from '../style/theme'
import { slideId } from '../presentation/expand'

export const EMPTY_PANE: LivePane = { slides: [], index: 0, label: '' }
export const PANES: Pane[] = ['schedule', 'preview', 'live']

export const DEFAULT_SETTINGS: Settings = {
  outputDisplayId: null,
  themeId: 'default',
  darkMode: true,
  bibleTranslationId: null,
  remotePort: 7070,
  uiScale: 1
}

export function createInitialState(): AppState {
  return {
    translations: [],
    songs: [],
    presentations: [],
    schedules: [],
    currentScheduleId: null,
    themes: [DEFAULT_THEME, DARK_THEME, LIGHT_THEME],
    media: [],
    preview: EMPTY_PANE,
    live: EMPTY_PANE,
    activePane: 'schedule',
    output: { visible: true, black: false, logo: false },
    history: [],
    settings: { ...DEFAULT_SETTINGS }
  }
}

export type Action =
  | { type: 'state.replace'; state: AppState }
  | { type: 'bible.import'; translation: Translation }
  | { type: 'song.save'; song: Song }
  | { type: 'song.delete'; id: string }
  | { type: 'presentation.save'; presentation: Presentation }
  | { type: 'presentation.delete'; id: string }
  | { type: 'schedule.save'; schedule: Schedule }
  | { type: 'schedule.load'; id: string }
  | { type: 'schedule.addItem'; item: ScheduleItem }
  | { type: 'schedule.moveItem'; itemId: string; toIndex: number }
  | { type: 'schedule.removeItem'; itemId: string }
  | { type: 'preview.set'; slides: DisplaySlide[]; index?: number; label: string; origin?: import('../types').PaneOrigin }
  | { type: 'preview.step'; delta: number }
  | { type: 'preview.select'; index: number }
  | { type: 'live.take' }
  | { type: 'live.step'; delta: number }
  | { type: 'live.select'; index: number }
  | { type: 'pane.focus'; pane: Pane }
  | { type: 'pane.step'; delta: number }
  | { type: 'output.flags'; patch: Partial<OutputFlags> }
  | { type: 'theme.save'; theme: Theme }
  | { type: 'theme.select'; id: string }
  | { type: 'settings.update'; patch: Partial<Settings> }
  | { type: 'history.add'; entry: HistoryEntry }
  | { type: 'history.clear' }
  | { type: 'media.add'; item: MediaItem }

export function stepIndex(index: number, delta: number, length: number): number {
  if (length === 0) return 0
  return Math.max(0, Math.min(length - 1, index + delta))
}

export function stepPane(pane: Pane, delta: number): Pane {
  const i = PANES.indexOf(pane)
  const next = (i + delta + PANES.length) % PANES.length
  return PANES[next]
}

export function historyEntryFor(slide: DisplaySlide, now = Date.now()): HistoryEntry | null {
  const source = slide.source
  if (!source || source.kind !== 'bible') return null
  return {
    id: slideId('h'),
    reference: slide.title ?? slide.reference ?? 'Bible',
    at: now,
    translationId: source.translationId,
    bookNumber: source.bookNumber,
    chapter: source.chapter,
    verseStart: source.verseStart,
    verseEnd: source.verseEnd
  }
}

function withHistory(state: AppState, slide: DisplaySlide | undefined, now: number): AppState {
  if (!slide) return state
  const entry = historyEntryFor(slide, now)
  if (!entry) return state
  // Avoid duplicate consecutive entries for the same verse.
  const last = state.history[0]
  if (last && last.reference === entry.reference && last.translationId === entry.translationId) return state
  return { ...state, history: [entry, ...state.history].slice(0, 200) }
}

export function reduce(state: AppState, action: Action, now = Date.now()): AppState {
  switch (action.type) {
    case 'state.replace':
      return action.state
    case 'bible.import': {
      const others = state.translations.filter((t) => t.id !== action.translation.id)
      return {
        ...state,
        translations: [...others, action.translation],
        settings: { ...state.settings, bibleTranslationId: state.settings.bibleTranslationId ?? action.translation.id }
      }
    }
    case 'song.save': {
      const exists = state.songs.some((s) => s.id === action.song.id)
      const songs = exists ? state.songs.map((s) => (s.id === action.song.id ? action.song : s)) : [...state.songs, action.song]
      return { ...state, songs }
    }
    case 'song.delete':
      return { ...state, songs: state.songs.filter((s) => s.id !== action.id) }
    case 'presentation.save': {
      const exists = state.presentations.some((p) => p.id === action.presentation.id)
      const presentations = exists
        ? state.presentations.map((p) => (p.id === action.presentation.id ? action.presentation : p))
        : [...state.presentations, action.presentation]
      return { ...state, presentations }
    }
    case 'presentation.delete':
      return { ...state, presentations: state.presentations.filter((p) => p.id !== action.id) }
    case 'schedule.save': {
      const exists = state.schedules.some((s) => s.id === action.schedule.id)
      const schedules = exists ? state.schedules.map((s) => (s.id === action.schedule.id ? action.schedule : s)) : [...state.schedules, action.schedule]
      return { ...state, schedules, currentScheduleId: action.schedule.id }
    }
    case 'schedule.load':
      return state.schedules.some((s) => s.id === action.id) ? { ...state, currentScheduleId: action.id } : state
    case 'schedule.addItem': {
      const schedule = currentSchedule(state)
      if (!schedule) {
        const created: Schedule = { id: `sched-${now}`, name: 'Schedule 1', items: [action.item], updatedAt: now }
        return { ...state, schedules: [...state.schedules, created], currentScheduleId: created.id }
      }
      return putSchedule(state, { ...schedule, items: [...schedule.items, action.item] })
    }
    case 'schedule.moveItem': {
      const schedule = currentSchedule(state)
      if (!schedule) return state
      const from = schedule.items.findIndex((i) => i.id === action.itemId)
      if (from === -1) return state
      const items = [...schedule.items]
      const [item] = items.splice(from, 1)
      items.splice(Math.max(0, Math.min(action.toIndex, items.length)), 0, item)
      return putSchedule(state, { ...schedule, items })
    }
    case 'schedule.removeItem': {
      const schedule = currentSchedule(state)
      if (!schedule) return state
      return putSchedule(state, { ...schedule, items: schedule.items.filter((i) => i.id !== action.itemId) })
    }
    case 'preview.set':
      return {
        ...state,
        preview: {
          slides: action.slides,
          index: Math.max(0, Math.min(action.index ?? 0, Math.max(0, action.slides.length - 1))),
          label: action.label,
          origin: action.origin
        }
      }
    case 'preview.step':
      return { ...state, preview: { ...state.preview, index: stepIndex(state.preview.index, action.delta, state.preview.slides.length) } }
    case 'preview.select':
      return { ...state, preview: { ...state.preview, index: Math.max(0, Math.min(action.index, state.preview.slides.length - 1)) } }
    case 'live.take': {
      const next: AppState = {
        ...state,
        live: { slides: state.preview.slides, index: state.preview.index, label: state.preview.label, origin: state.preview.origin },
        output: { ...state.output, black: false, logo: false, visible: true }
      }
      return withHistory(next, next.live.slides[next.live.index], now)
    }
    case 'live.step': {
      const live = { ...state.live, index: stepIndex(state.live.index, action.delta, state.live.slides.length) }
      const next = { ...state, live }
      return withHistory(next, live.slides[live.index], now)
    }
    case 'live.select': {
      const live = { ...state.live, index: Math.max(0, Math.min(action.index, state.live.slides.length - 1)) }
      const next = { ...state, live }
      return withHistory(next, live.slides[live.index], now)
    }
    case 'pane.focus':
      return { ...state, activePane: action.pane }
    case 'pane.step':
      return { ...state, activePane: stepPane(state.activePane, action.delta) }
    case 'output.flags':
      return { ...state, output: { ...state.output, ...action.patch } }
    case 'theme.save': {
      const exists = state.themes.some((t) => t.id === action.theme.id)
      return { ...state, themes: exists ? state.themes.map((t) => (t.id === action.theme.id ? action.theme : t)) : [...state.themes, action.theme] }
    }
    case 'theme.select':
      return { ...state, settings: { ...state.settings, themeId: action.id } }
    case 'settings.update':
      return { ...state, settings: { ...state.settings, ...action.patch } }
    case 'history.add':
      return { ...state, history: [action.entry, ...state.history].slice(0, 200) }
    case 'history.clear':
      return { ...state, history: [] }
    case 'media.add':
      return { ...state, media: [...state.media.filter((m) => m.id !== action.item.id), action.item] }
    default:
      return state
  }
}

export function currentSchedule(state: AppState): Schedule | undefined {
  return state.schedules.find((s) => s.id === state.currentScheduleId)
}

function putSchedule(state: AppState, schedule: Schedule): AppState {
  return {
    ...state,
    schedules: state.schedules.map((s) => (s.id === schedule.id ? schedule : s)),
    currentScheduleId: schedule.id
  }
}
