import { useState } from 'react'
import { Image, Monitor, Moon, Scaling, Square, Wifi } from 'lucide-react'
import type { AppState } from '@shared/types'
import { dispatch } from '../api'
import { useDisplays } from '../api'

export function SettingsTab({ state }: { state: AppState }) {
  const displays = useDisplays()
  const [port, setPort] = useState(String(state.settings.remotePort))
  return (
    <div className="tab settings-tab">
      <label className="checkbox">
        <input type="checkbox" checked={state.settings.darkMode} onChange={(e) => dispatch({ type: 'settings.update', patch: { darkMode: e.target.checked } })} />
        <Moon size={13} /> Dark mode
      </label>
      <label className="field">UI size
        <Scaling size={13} className="muted" />
        <select value={String(state.settings.uiScale ?? 1)} onChange={(e) => dispatch({ type: 'settings.update', patch: { uiScale: Number(e.target.value) } })}>
          <option value="0.9">Compact (90%)</option>
          <option value="1">Default (100%)</option>
          <option value="1.1">Large (110%)</option>
          <option value="1.25">Extra large (125%)</option>
        </select>
      </label>
      <label className="field">Output screen
        <Monitor size={13} className="muted" />
        <select value={state.settings.outputDisplayId ?? ''} onChange={(e) => dispatch({ type: 'settings.update', patch: { outputDisplayId: e.target.value || null } })}>
          <option value="">Primary (auto)</option>
          {displays.map((d) => (
            <option key={d.id} value={d.id}>{d.label} · {d.bounds.width}×{d.bounds.height}{d.primary ? ' · primary' : ''}</option>
          ))}
        </select>
      </label>
      <div className="muted">If the chosen screen is unplugged or squeezed out by mirror mode, output parks on the primary screen and returns when the screen comes back.</div>
      <div className="row">
        {displays.map((d) => (
          <span key={d.id} className="chip">{d.label} {d.bounds.width}×{d.bounds.height}</span>
        ))}
      </div>
      <label className="field">Remote control port
        <div className="row"><Wifi size={13} className="muted" />
          <input value={port} onChange={(e) => setPort(e.target.value)} />
          <button onClick={() => dispatch({ type: 'settings.update', patch: { remotePort: Number(port) || 7070 } })}>Apply</button>
        </div>
      </label>
      <div className="muted">Remote: http://localhost:{state.settings.remotePort} (open on a phone on the same network with the computer's IP)</div>
      <div className="field">Output test
        <div className="row">
          <button onClick={() => dispatch({ type: 'output.flags', patch: { black: !state.output.black } })}><Square size={12} /> Toggle black</button>
          <button onClick={() => dispatch({ type: 'output.flags', patch: { logo: !state.output.logo } })}><Image size={12} /> Toggle logo</button>
        </div>
      </div>
    </div>
  )
}
