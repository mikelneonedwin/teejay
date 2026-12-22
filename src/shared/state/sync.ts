import type { AppState, LivePane } from '../types'
import { expandPresentation, storesFromState } from '../presentation/expand'

/**
 * Re-expands preview and live panes that came from a presentation, so edits
 * made to that presentation show up immediately everywhere.
 */
export function syncPanes(state: AppState): AppState {
  const sync = (pane: LivePane): LivePane => {
    const origin = pane.origin
    if (!origin) return pane
    const presentation = state.presentations.find((p) => p.id === origin.presentationId)
    if (!presentation) return pane
    const slides = expandPresentation(presentation, storesFromState(state), origin.startSlide, origin.slideCount)
    if (!slides.length) {
      return pane.slides.length ? { ...pane, slides: [], index: 0 } : pane
    }
    const index = Math.min(pane.index, slides.length - 1)
    return { ...pane, slides, index }
  }
  const preview = sync(state.preview)
  const live = sync(state.live)
  if (preview === state.preview && live === state.live) return state
  return { ...state, preview, live }
}
