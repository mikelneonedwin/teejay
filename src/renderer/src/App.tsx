import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Eye, Film, History, Image, LayoutList, Music, Palette, Radio, Settings, Square } from 'lucide-react'
import { dispatch, useAppState } from './api'
import { PaneView } from './components/PaneView'
import { ScheduleSidebar, previewScheduleItem } from './components/SchedulePanel'
import { BibleTab } from './tabs/BibleTab'
import { SongsTab } from './tabs/SongsTab'
import { MediaTab } from './tabs/MediaTab'
import { PresentationsTab } from './tabs/PresentationsTab'
import { ThemesTab } from './tabs/ThemesTab'
import { HistoryTab } from './tabs/HistoryTab'
import { SettingsTab } from './tabs/SettingsTab'

type TabId = 'bible' | 'songs' | 'media' | 'presentations' | 'themes' | 'history' | 'settings'

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
  { id: 'bible', label: 'Bible', icon: BookOpen },
  { id: 'songs', label: 'Songs', icon: Music },
  { id: 'media', label: 'Media', icon: Film },
  { id: 'presentations', label: 'Presentations', icon: LayoutList },
  { id: 'themes', label: 'Themes', icon: Palette },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings }
]

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable
}

export default function App() {
  const state = useAppState()
  const [tab, setTab] = useState<TabId>('bible')
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)

  const theme = useMemo(() => state?.themes.find((t) => t.id === state.settings.themeId) ?? state?.themes[0], [state])

  const step = (delta: number) => {
    if (!state) return
    if (state.activePane === 'schedule') {
      const items = state.schedules.find((s) => s.id === state.currentScheduleId)?.items ?? []
      if (!items.length) return
      const current = items.findIndex((i) => i.id === selectedItemId)
      const nextIndex = Math.max(0, Math.min(items.length - 1, (current === -1 ? 0 : current) + (current === -1 ? 0 : delta)))
      setSelectedItemId(items[nextIndex].id)
      previewScheduleItem(state, items[nextIndex].id)
    } else if (state.activePane === 'preview') {
      dispatch({ type: 'preview.step', delta })
    } else {
      dispatch({ type: 'live.step', delta })
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      switch (e.key) {
        case 'ArrowRight': case 'PageDown': e.preventDefault(); step(1); break
        case 'ArrowLeft': case 'PageUp': e.preventDefault(); step(-1); break
        case 'Enter': e.preventDefault(); dispatch({ type: 'live.take' }); break
        case 'Tab': e.preventDefault(); dispatch({ type: 'pane.step', delta: e.shiftKey ? -1 : 1 }); break
        case 'b': case 'B': dispatch({ type: 'output.flags', patch: { black: !state?.output.black } }); break
        case 'l': case 'L': dispatch({ type: 'output.flags', patch: { logo: !state?.output.logo } }); break
        case '1': dispatch({ type: 'pane.focus', pane: 'schedule' }); break
        case '2': dispatch({ type: 'pane.focus', pane: 'preview' }); break
        case '3': dispatch({ type: 'pane.focus', pane: 'live' }); break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!state || !theme) return <div className="boot">Starting Teejay…</div>

  return (
    <div className={`app ${state.settings.darkMode ? 'dark' : 'light'}`} style={{ zoom: state.settings.uiScale ?? 1 }}>
      <ScheduleSidebar state={state} selectedItemId={selectedItemId} onSelect={setSelectedItemId} />

      <main className="main">
        <header className="main-header">
          <nav className="main-tabs">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
                <t.icon size={13} />
                {t.label}
              </button>
            ))}
          </nav>
          <div className="main-actions">
            <div className="pane-switcher">
              {([['schedule', LayoutList], ['preview', Eye], ['live', Radio]] as const).map(([pane, Icon]) => (
                <button key={pane} title={pane} className={state.activePane === pane ? 'active' : ''} onClick={() => dispatch({ type: 'pane.focus', pane })}>
                  <Icon size={13} />
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="main-content">
          {tab === 'bible' && <BibleTab state={state} />}
          {tab === 'songs' && <SongsTab state={state} />}
          {tab === 'media' && <MediaTab state={state} />}
          {tab === 'presentations' && <PresentationsTab state={state} />}
          {tab === 'themes' && <ThemesTab state={state} />}
          {tab === 'history' && <HistoryTab state={state} />}
          {tab === 'settings' && <SettingsTab state={state} />}
        </div>

      </main>

      <aside className="output-panel">
        <header className="output-header">
          <span className="output-title">Output</span>
          <div className="output-actions">
            <button className={state.output.black ? 'selected' : ''} onClick={() => dispatch({ type: 'output.flags', patch: { black: !state.output.black } })}>
              <Square size={12} /> Black
            </button>
            <button className={state.output.logo ? 'selected' : ''} onClick={() => dispatch({ type: 'output.flags', patch: { logo: !state.output.logo } })}>
              <Image size={12} /> Logo
            </button>
          </div>
        </header>
        <div className="output-panes">
          <PaneView
            name="preview"
            label={state.preview.label}
            slides={state.preview.slides}
            index={state.preview.index}
            active={state.activePane === 'preview'}
            theme={theme}
            media={state.media}
          />
          <PaneView
            name="live"
            label={state.live.label}
            slides={state.live.slides}
            index={state.live.index}
            active={state.activePane === 'live'}
            theme={theme}
            media={state.media}
            playing
          />
        </div>
      </aside>
    </div>
  )
}
