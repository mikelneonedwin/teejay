# Feature checklist

Worked through one item at a time: implement, test, verify, then move on.
Legend: [x] verified, [~] implemented, logic tested, but needs real hardware to fully verify.

## Foundation
- [x] 1. Electron shell that runs on Windows, macOS and Linux (verified running on Linux; electron-builder config for NSIS, DMG and AppImage/deb added, only Linux exercised)
- [x] 2. Shared app state (schedule, preview, live) with three-pane step-down model
- [x] 3. Modern UI with light and dark mode

## Bible
- [x] 4. Import Bible XML per translation (real RSV file: 66 books, 31,080 verses)
- [x] 5. Type a reference like "jn 3:16" or "1 Cor 13:4-7" (EasyWorship style: space completes book names, keyword mode searches verse text, arrows pick, Enter previews)
- [x] 6. Preview and live list every verse of the passage in order, current verse highlighted
- [x] 7. Session history of Bible verses visited

## Songs
- [x] 8. Song library with add and edit
- [x] 9. Song search across every line, first lines ranked higher

## Presentation
- [x] 10. Preview and live windows with transitions and durations
- [x] 11. Font family, size and alignment for songs and verses
- [x] 12. Four independent margins
- [x] 13. Picture aspect ratio control (contain, cover, stretch)
- [x] 14. Pictures and videos as slides
- [x] 15. Pictures and videos as backgrounds
- [x] 16. Logo, live and black controls
- [x] 17. Themes

## Scheduling
- [x] 18. Presentations (editable, projectable from the app)
- [x] 19. Schedule with slots that can hold part of a presentation at any index
- [x] 20. Edit presentations on the fly, changes reflect live in real time
- [x] 21. Save and load schedules

## Screens
- [x] 22. Pick which screen shows the presentation (verified with the available display; the picker lists real displays)
- [~] 23. Resilient to extend/mirror/extend switching (target resolution, fallback and restore unit tested with simulated display lists; real projection switching needs the church hardware)

## Media
- [x] 24. Live feed or YouTube video playback (YouTube embed verified; camera slide verified to render with a clear fallback, a real camera is needed for the picture)
- [x] 25. Slideshows made of video, image, Bible verse and song verse slides

## Remote
- [x] 26. Presenter view: current slide large on top, previous and next below left/right
- [x] 27. Remote control via web app, stepping down the active pane

## Imports
- [x] 28. PowerPoint (.pptx) import of slides into the schedule (rendered read only; fidelity varies with deck features)

## Final status
- Unit tests: 47 passing
- End to end (real UI and output window, windows hidden): 40/40 checks passing
- Typecheck and production build: clean
- Remaining hardware caveat: item 23 and real projector placement need the actual church setup.
