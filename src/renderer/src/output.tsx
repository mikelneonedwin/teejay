import { createRoot } from 'react-dom/client'
import { Cross } from 'lucide-react'
import { useAppState } from './api'
import { SlideView } from './components/SlideView'
import './styles.css'

function Logo() {
  return (
    <div className="output-logo">
      <div className="output-logo-mark"><Cross size={110} strokeWidth={1.2} /></div>
      <div className="output-logo-name">Teejay</div>
    </div>
  )
}

function Output() {
  const state = useAppState()
  if (!state) return null
  const theme = state.themes.find((t) => t.id === state.settings.themeId) ?? state.themes[0]
  const slide = state.live.slides[state.live.index]
  if (!theme) return null

  return (
    <div className="output-root">
      {state.output.black ? (
        <div className="output-black" />
      ) : state.output.logo ? (
        <Logo />
      ) : (
        <SlideView slide={slide} theme={theme} media={state.media} playing animate />
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Output />)
