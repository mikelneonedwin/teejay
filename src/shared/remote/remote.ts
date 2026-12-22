import type { AppState, DisplaySlide, LivePane, OutputFlags, Pane } from '../types'
import { PANES } from '../state/state'

export interface PaneSummary {
  label: string
  index: number
  total: number
  current: { title?: string; reference?: string; lines: string[]; kind: string } | null
}

export interface RemoteSnapshot {
  activePane: Pane
  panes: Pane[]
  preview: PaneSummary
  live: PaneSummary
  output: OutputFlags
  schedule: { id: string | null; name: string; itemCount: number }
}

function summarizeSlide(slide: DisplaySlide | undefined): PaneSummary['current'] {
  if (!slide) return null
  return { title: slide.title, reference: slide.reference, lines: slide.lines, kind: slide.kind }
}

export function summarizePane(pane: LivePane): PaneSummary {
  return {
    label: pane.label,
    index: pane.index,
    total: pane.slides.length,
    current: summarizeSlide(pane.slides[pane.index])
  }
}

export function buildRemoteSnapshot(state: AppState): RemoteSnapshot {
  const schedule = state.schedules.find((s) => s.id === state.currentScheduleId)
  return {
    activePane: state.activePane,
    panes: PANES,
    preview: summarizePane(state.preview),
    live: summarizePane(state.live),
    output: state.output,
    schedule: { id: schedule?.id ?? null, name: schedule?.name ?? 'No schedule', itemCount: schedule?.items.length ?? 0 }
  }
}

/** Actions a remote controller is allowed to send. */
export const REMOTE_ACTIONS = new Set([
  'preview.step',
  'preview.select',
  'live.step',
  'live.select',
  'live.take',
  'output.flags',
  'pane.focus',
  'pane.step'
])

export function isRemoteActionAllowed(action: { type?: string }): boolean {
  return typeof action.type === 'string' && REMOTE_ACTIONS.has(action.type)
}
