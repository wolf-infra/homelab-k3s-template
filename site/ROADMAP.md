# Configurator roadmap

Decided with the owner (2026-12-17). The site stays plain HTML/JS until the next step below.

1. **Move to Angular first** (the owner's template), before any of the rest. Keep `worker.js`
   (OpenSCAD in WebAssembly) and the `.scad` files as they are; wrap the worker and the three.js
   viewer as services, the panels as components.
2. Then, in the Angular app:
   - Phone layout: the 3D view on top, tabs (Stack, Options, Print), a bottom sheet instead of
     dragging (Move up / Move down / Move to… / Clear).
   - Start card on the first visit (printer + a starting stack).
   - Hover highlight in 3D, and dropping a device onto the 3D rack.
   - Faceplate wizard: a custom device's plate with its cut-outs placed on a 2D drawing.
   - The visual identity: **Datum × Tally** (the owner's pick, 2026-12-17): Datum's grid stage, rulers,
     condensed and mono type, with Tally's status ideas from direction 5 (3 px status ticks on the
     stack rows, ticks in the logo, a warning chip only when there is something to report), but
     direction 4's vermilion primary buttons, which read better than direction 5's ink ones.
     All pairs WCAG AA (the designer's build.py asserts them).

Model, before offering it again: **EIA 10-inch width.** At the 222.25 mm opening the rack holes sit
7.1 mm inside the post, and the nut channel then leaves under the 1.6 mm wall to the inner face
(the assert in rack-lib.scad); wider posts don't help, the holes move with them. Options: a
narrower nut cassette for this width, or a 220.5 mm opening. Hidden on the site until then.

The UX plan these come from: front / middle / back per U, the stack first (devices only), zones in
an edit mode, an inspector for the selected U, issues with fixes, undo.
