# Teejay

A worship presentation app for Windows, macOS and Linux, built with Electron, React and TypeScript.

## What it does

Songs and Bible verses are the core: import a Bible translation from XML, type references like `jn 3:16` or `1 cor 13:4-7`, keep a library of songs with search across every line (first lines rank higher), and build schedules out of presentations. Each presentation is a list of slides that can be a song verse, a Bible passage, a picture, a video or a PowerPoint slide. Preview and live are separate panes: you rehearse in preview, then Take sends it live. Both panes list every verse of the current passage in order, not just the current one.

On top of that: a second output window that lives on the projector, themes with fonts, alignment, four independent margins, picture fit and transitions, picture and video backgrounds, a logo/live/black control set, a camera live feed or YouTube embed, a browser remote control, and a PowerPoint importer.

## Requirements

- Node.js 20+ and the `bun` package manager
- Linux users: X11 or Wayland through XWayland

## Run it

```bash
bun install
bun run dev        # development, hot reload
# or
bun run build && bun run start
```

## First steps

1. Open the Bible tab and press Import XML. The app accepts a `<bible translation="..."><testament><book number="43"><chapter><verse>` file. The RSV sample file is a good fixture.
2. Type a reference in the box, for example `jn 3:16-18`.
3. Take it live and watch the output window.
4. Create songs in the Songs tab, add media in the Media tab, and build a schedule in the middle panel.
5. Open the remote at `http://localhost:7070` from your phone (same network, use the computer's IP instead of localhost).

## Keyboard shortcuts

- Left/Right arrows: step the active pane
- Enter: Take preview to live
- Tab / Shift+Tab: step down/up between schedule, preview and live
- B: black, L: logo
- 1 / 2 / 3: focus schedule / preview / live

## Where data lives

Everything is kept in the Electron user data folder under `teejay/`: `state.json` plus imported media in `media/`. Set `TEEJAY_DATA_DIR` to point somewhere else, for example for testing.

## Tests

```bash
bun run typecheck            # TypeScript
bun run test                 # unit tests (parsers, search, schedule, screens, themes, state)
```

End to end, driving the real UI and output window (windows stay hidden):

```bash
TEEJAY_SMOKE=1 TEEJAY_SMOKE_BIBLE=/path/to/Bible.xml TEEJAY_SMOKE_MEDIA_DIR=/dir/with/test-media bunx electron . --no-sandbox
```

The media dir needs `test-image.png`, `test-video.mp4` and `test-deck.pptx` for the media and PowerPoint checks; those checks are skipped when it is not set.

## Packaging

```bash
bun run dist
```

`electron-builder.yml` defines NSIS for Windows, DMG for macOS and AppImage/deb for Linux. Only the Linux build has been exercised in this workspace.

## Known limits

- Real projector and multi-monitor behaviour needs the actual church hardware. The app reacts to display add/remove/metrics changes by re-resolving the output target and remembering the preferred screen, and that logic is unit tested with simulated display lists, but extend/mirror/extend switching can only be fully proven on a real setup.
- PowerPoint import is read only. Decks render in the app and are not written back to PPTX.
- The camera live feed needs a camera attached.
