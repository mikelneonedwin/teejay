export interface BibleVerse {
  number: number
  text: string
}

export interface BibleChapter {
  number: number
  verses: BibleVerse[]
}

export interface BibleBook {
  number: number
  name: string
  chapters: BibleChapter[]
}

export interface Translation {
  id: string
  name: string
  books: BibleBook[]
}

export interface Song {
  id: string
  title: string
  author?: string
  /** Each stanza is a group of lines shown as one slide. */
  stanzas: string[][]
  createdAt: number
  updatedAt: number
}

export type SlideSource =
  | { kind: 'song'; songId: string; stanzaIndex: number }
  | {
      kind: 'bible'
      translationId: string
      bookNumber: number
      chapter: number
      verseStart: number
      verseEnd: number
    }
  | { kind: 'image'; mediaId: string }
  | { kind: 'video'; mediaId: string }
  | { kind: 'text'; text: string }
  | { kind: 'pptx'; deckId: string; slideIndex: number }
  | { kind: 'embed'; url: string }
  | { kind: 'camera' }

export interface Presentation {
  id: string
  name: string
  slides: SlideSource[]
}

export interface ScheduleItem {
  id: string
  presentationId: string
  /** First slide of the presentation used by this slot. */
  startSlide: number
  /** Number of slides from the presentation used by this slot. */
  slideCount: number
  label?: string
}

export interface Schedule {
  id: string
  name: string
  items: ScheduleItem[]
  updatedAt: number
}

export interface MediaItem {
  id: string
  name: string
  kind: 'image' | 'video' | 'audio' | 'pptx'
  /** Absolute path on disk. */
  path: string
}

export type SlideKind = 'text' | 'image' | 'video' | 'pptx' | 'embed' | 'camera'

/** A fully expanded, renderable slide. */
export interface DisplaySlide {
  id: string
  kind: SlideKind
  lines: string[]
  title?: string
  reference?: string
  mediaId?: string
  source?: SlideSource
}

export interface PaneOrigin {
  presentationId: string
  startSlide: number
  slideCount: number
}

export interface LivePane {
  slides: DisplaySlide[]
  index: number
  label: string
  origin?: PaneOrigin
}

export type Pane = 'schedule' | 'preview' | 'live'

export interface Theme {
  id: string
  name: string
  fontFamily: string
  fontSize: number
  align: 'left' | 'center' | 'right'
  /** Percent of screen size, each independent, 0..40. */
  margins: { top: number; right: number; bottom: number; left: number }
  color: string
  background: { color: string; mediaId?: string; fit: 'contain' | 'cover' | 'stretch' }
  transition: { type: 'none' | 'fade' | 'slide' | 'zoom'; durationMs: number }
  uppercase?: boolean
  textShadow?: boolean
}

export interface HistoryEntry {
  id: string
  reference: string
  at: number
  translationId?: string
  bookNumber?: number
  chapter?: number
  verseStart?: number
  verseEnd?: number
}

export interface OutputFlags {
  visible: boolean
  black: boolean
  logo: boolean
}

export interface Settings {
  outputDisplayId: string | null
  themeId: string
  darkMode: boolean
  bibleTranslationId: string | null
  remotePort: number
  /** UI zoom factor, 1 is the default size. */
  uiScale: number
}

export interface AppState {
  translations: Translation[]
  songs: Song[]
  presentations: Presentation[]
  schedules: Schedule[]
  currentScheduleId: string | null
  themes: Theme[]
  media: MediaItem[]
  preview: LivePane
  live: LivePane
  activePane: Pane
  output: OutputFlags
  history: HistoryEntry[]
  settings: Settings
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface DisplayInfo {
  id: string
  label: string
  bounds: Rect
  workArea: Rect
  scaleFactor: number
  primary: boolean
  internal?: boolean
}

export interface OutputTarget {
  displayId: string
  bounds: Rect
  fellBack: boolean
}
