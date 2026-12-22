import { AlignCenter, AlignLeft, AlignRight, CaseUpper, Copy, Crop, Image, Layers, PanelBottom, PanelLeft, PanelRight, PanelTop, Scan, StretchHorizontal, Type, Zap } from 'lucide-react'
import type { AppState, Theme } from '@shared/types'
import { dispatch, uid } from '../api'
import { updateMargin } from '@shared/style/theme'

const FONTS = ['Inter, Segoe UI, sans-serif', 'Georgia, serif', 'Palatino, serif', 'Times New Roman, serif', 'Arial, sans-serif', 'Verdana, sans-serif', 'Trebuchet MS, sans-serif']

export function ThemesTab({ state }: { state: AppState }) {
  const theme = state.themes.find((t) => t.id === state.settings.themeId) ?? state.themes[0]
  if (!theme) return <div className="tab muted">No themes</div>

  const save = (patch: Partial<Theme>) => dispatch({ type: 'theme.save', theme: { ...theme, ...patch } })

  return (
    <div className="tab themes-tab">
      <div className="row">
        <select value={theme.id} onChange={(e) => dispatch({ type: 'theme.select', id: e.target.value })}>
          {state.themes.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <button onClick={() => {
          const t: Theme = { ...theme, id: uid('theme'), name: `${theme.name} copy` }
          dispatch({ type: 'theme.save', theme: t })
          dispatch({ type: 'theme.select', id: t.id })
        }}><Copy size={13} /> Duplicate</button>
      </div>
      <input value={theme.name} onChange={(e) => save({ name: e.target.value })} placeholder="Theme name" />
      <label className="field">Font
        <div className="row"><Type size={13} className="muted" />
          <select className="grow" value={theme.fontFamily} onChange={(e) => save({ fontFamily: e.target.value })}>
            {FONTS.map((f) => <option key={f} value={f}>{f.split(',')[0]}</option>)}
          </select>
        </div>
      </label>
      <label className="field">Font size
        <input type="number" min={16} max={200} value={theme.fontSize} onChange={(e) => save({ fontSize: Number(e.target.value) })} />
      </label>
      <div className="field">Alignment
        <div className="segmented">
          {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]] as const).map(([a, Icon]) => (
            <button key={a} title={a} className={theme.align === a ? 'selected' : ''} onClick={() => save({ align: a })}><Icon size={13} /></button>
          ))}
        </div>
      </div>
      <div className="field">Margins (each side independent)
        {([['top', PanelTop], ['right', PanelRight], ['bottom', PanelBottom], ['left', PanelLeft]] as const).map(([side, Icon]) => (
          <div key={side} className="margin-row">
            <span className="margin-label"><Icon size={12} /> {side}</span>
            <input
              type="range" min={0} max={40} step={1}
              value={theme.margins[side]}
              onChange={(e) => dispatch({ type: 'theme.save', theme: updateMargin(theme, side, Number(e.target.value)) })}
            />
            <span className="margin-value">{theme.margins[side]}%</span>
          </div>
        ))}
      </div>
      <label className="field">Text colour
        <input type="color" value={theme.color} onChange={(e) => save({ color: e.target.value })} />
      </label>
      <label className="field">Background colour
        <input type="color" value={theme.background.color} onChange={(e) => save({ background: { ...theme.background, color: e.target.value } })} />
      </label>
      <label className="field">Background media
        <div className="row"><Image size={13} className="muted" />
          <select className="grow" value={theme.background.mediaId ?? ''} onChange={(e) => save({ background: { ...theme.background, mediaId: e.target.value || undefined } })}>
            <option value="">None</option>
            {state.media.filter((m) => m.kind === 'image' || m.kind === 'video').map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
      </label>
      <div className="field">Picture fit
        <div className="segmented">
          {([['contain', Scan], ['cover', Crop], ['stretch', StretchHorizontal]] as const).map(([f, Icon]) => (
            <button key={f} className={theme.background.fit === f ? 'selected' : ''} onClick={() => save({ background: { ...theme.background, fit: f } })}><Icon size={12} /> {f}</button>
          ))}
        </div>
      </div>
      <div className="field">Transition
        <div className="row">
          <Zap size={13} className="muted" />
          <select value={theme.transition.type} onChange={(e) => save({ transition: { ...theme.transition, type: e.target.value as Theme['transition']['type'] } })}>
            <option value="none">none</option>
            <option value="fade">fade</option>
            <option value="slide">slide</option>
            <option value="zoom">zoom</option>
          </select>
          <input type="number" min={0} max={10000} step={50} value={theme.transition.durationMs}
            onChange={(e) => save({ transition: { ...theme.transition, durationMs: Number(e.target.value) } })} />
          <span className="muted">ms</span>
        </div>
      </div>
      <label className="checkbox"><input type="checkbox" checked={Boolean(theme.uppercase)} onChange={(e) => save({ uppercase: e.target.checked })} /> <CaseUpper size={13} /> Uppercase</label>
      <label className="checkbox"><input type="checkbox" checked={Boolean(theme.textShadow)} onChange={(e) => save({ textShadow: e.target.checked })} /> <Layers size={13} /> Text shadow</label>
    </div>
  )
}
