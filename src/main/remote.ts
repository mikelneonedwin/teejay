import { createServer, type Server } from 'node:http'
import { WebSocketServer, type WebSocket } from 'ws'
import type { Action } from '@shared/state/state'
import { buildRemoteSnapshot, isRemoteActionAllowed } from '@shared/remote/remote'
import type { AppState } from '@shared/types'

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<title>Teejay Remote</title>
<style>
  :root { color-scheme: dark; --bg:#0b0f14; --card:#141b24; --line:#243041; --text:#e7eef7; --muted:#8ba0b8; --accent:#4da3ff; --live:#ff5d5d; }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body { margin:0; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; background:var(--bg); color:var(--text); padding:12px; }
  header { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; }
  h1 { font-size:16px; margin:0; font-weight:600; }
  #status { font-size:12px; color:var(--muted); }
  .panes { display:flex; flex-direction:column; gap:8px; }
  .pane { border:1px solid var(--line); background:var(--card); border-radius:14px; padding:10px 12px; transition: border-color .2s, box-shadow .2s; }
  .pane.active { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .pane-head { display:flex; justify-content:space-between; align-items:center; font-size:12px; text-transform:uppercase; letter-spacing:.08em; color:var(--muted); }
  .pane.active .pane-head { color: var(--accent); }
  .pane-body { margin-top:6px; min-height:34px; font-size:14px; line-height:1.35; }
  .pane-body .ref { font-size:11px; color:var(--muted); margin-top:2px; }
  .pane-body .counter { float:right; font-size:12px; color:var(--muted); }
  .controls { position:sticky; bottom:0; margin-top:12px; display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; background:var(--bg); padding-top:8px; }
  button { appearance:none; border:1px solid var(--line); background:var(--card); color:var(--text); border-radius:12px; padding:14px 8px; font-size:14px; font-weight:600; touch-action: manipulation; }
  button:active { transform: scale(.97); }
  button.primary { background: var(--accent); border-color: var(--accent); color:#04121f; grid-column: span 2; }
  button.danger { border-color:#5b2530; color:#ff8f8f; }
  button.on { background:#5b2530; border-color:#5b2530; color:#ffd7d7; }
  .row { display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px; }
  .stepdown { display:flex; align-items:center; justify-content:center; gap:6px; color:var(--muted); font-size:12px; padding:4px; }
</style>
</head>
<body>
<header><h1>Teejay Remote</h1><span id="status">Connecting…</span></header>
<div class="panes" id="panes"></div>
<div class="stepdown">active pane steps down: schedule → preview → live</div>
<div class="controls">
  <button id="prev">◀ Prev</button>
  <button id="next">Next ▶</button>
  <button id="step">Step pane ↓</button>
  <button id="take" class="primary">Take to live</button>
  <button id="black">Black</button>
  <button id="logo">Logo</button>
</div>
<script>
  const socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws')
  const statusEl = document.getElementById('status')
  const panesEl = document.getElementById('panes')
  let snapshot = null

  socket.onopen = () => { statusEl.textContent = 'Connected' }
  socket.onclose = () => { statusEl.textContent = 'Disconnected, retrying…'; setTimeout(() => location.reload(), 2000) }
  socket.onmessage = (event) => {
    const msg = JSON.parse(event.data)
    if (msg.type === 'state') { snapshot = msg.state; render() }
  }

  function send(action) { socket.send(JSON.stringify({ type: 'action', action })) }

  function paneCard(name, pane, active) {
    const cur = pane.current
    const body = cur ? (cur.lines.join(' ') || cur.kind) : (pane.total ? '' : 'Nothing here yet')
    const ref = cur ? (cur.reference || cur.title || '') : ''
    return '<div class="pane ' + (active ? 'active' : '') + '" data-pane="' + name + '">' +
      '<div class="pane-head"><span>' + name + '</span><span class="counter">' + (pane.total ? (pane.index + 1) + '/' + pane.total : '') + '</span></div>' +
      '<div class="pane-body">' + escapeHtml(body) + (ref ? '<div class="ref">' + escapeHtml(ref) + '</div>' : '') + '</div></div>'
  }

  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) }

  function render() {
    if (!snapshot) return
    panesEl.innerHTML =
      paneCard('schedule', { label: snapshot.schedule.name, index: 0, total: snapshot.schedule.itemCount, current: { lines: [snapshot.schedule.name], kind: 'schedule' } }, snapshot.activePane === 'schedule') +
      paneCard('preview', snapshot.preview, snapshot.activePane === 'preview') +
      paneCard('live', snapshot.live, snapshot.activePane === 'live')
    document.getElementById('black').classList.toggle('on', snapshot.output.black)
    document.getElementById('logo').classList.toggle('on', snapshot.output.logo)
  }

  document.addEventListener('click', (e) => {
    const card = e.target.closest('[data-pane]')
    if (card) send({ type: 'pane.focus', pane: card.dataset.pane })
  })
  document.getElementById('prev').onclick = () => send({ type: 'step', delta: -1 })
  document.getElementById('next').onclick = () => send({ type: 'step', delta: 1 })
  document.getElementById('step').onclick = () => send({ type: 'pane.step', delta: 1 })
  document.getElementById('take').onclick = () => send({ type: 'live.take' })
  document.getElementById('black').onclick = () => send({ type: 'output.toggle', flag: 'black' })
  document.getElementById('logo').onclick = () => send({ type: 'output.toggle', flag: 'logo' })
</script>
</body>
</html>`

export interface RemoteServerDeps {
  getState: () => AppState
  dispatch: (action: Action) => void
}

export class RemoteServer {
  private server: Server | null = null
  private wss: WebSocketServer | null = null
  private port = 0

  constructor(private deps: RemoteServerDeps) {}

  get url(): string {
    return this.port ? `http://localhost:${this.port}` : ''
  }

  start(port: number): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = createServer((req, res) => {
        if (req.url === '/' || req.url?.startsWith('/?')) {
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
          res.end(PAGE)
        } else {
          res.writeHead(404)
          res.end('Not found')
        }
      })
      const wss = new WebSocketServer({ server, path: '/ws' })
      wss.on('connection', (socket) => {
        socket.send(JSON.stringify({ type: 'state', state: buildRemoteSnapshot(this.deps.getState()) }))
        socket.on('message', (data) => this.onMessage(socket, data.toString()))
      })
      server.once('error', reject)
      server.listen(port, () => {
        this.server = server
        this.wss = wss
        this.port = (server.address() as { port: number }).port
        resolve(this.port)
      })
    })
  }

  private onMessage(socket: WebSocket, raw: string): void {
    let msg: { type?: string; action?: Action; delta?: number; pane?: string; flag?: string }
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }
    if (msg.type === 'step') {
      const state = this.deps.getState()
      const action: Action =
        state.activePane === 'schedule'
          ? { type: 'preview.step', delta: msg.delta ?? 1 }
          : state.activePane === 'preview'
            ? { type: 'preview.step', delta: msg.delta ?? 1 }
            : { type: 'live.step', delta: msg.delta ?? 1 }
      this.deps.dispatch(action)
    } else if (msg.type === 'output.toggle' && (msg.flag === 'black' || msg.flag === 'logo')) {
      const state = this.deps.getState()
      this.deps.dispatch({ type: 'output.flags', patch: { [msg.flag]: !state.output[msg.flag] } })
    } else if (msg.type === 'action' && msg.action && isRemoteActionAllowed(msg.action)) {
      this.deps.dispatch(msg.action)
    }
    void socket
  }

  broadcast(state: AppState): void {
    if (!this.wss) return
    const payload = JSON.stringify({ type: 'state', state: buildRemoteSnapshot(state) })
    for (const client of this.wss.clients) {
      if (client.readyState === 1) client.send(payload)
    }
  }

  async restart(port: number): Promise<void> {
    await this.stop()
    await this.start(port)
  }

  stop(): Promise<void> {
    return new Promise((resolve) => {
      this.wss?.close()
      this.wss = null
      if (this.server) {
        this.server.close(() => resolve())
        this.server = null
      } else {
        resolve()
      }
    })
  }
}
