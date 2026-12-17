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
   - The visual identity: **Datum** (the owner's pick, 2026-12-17): instrument grey, mm rulers and
     crop marks, IBM Plex Sans Condensed + Plex Mono. Rework its colours first (the vermilion fails
     contrast as white button text), and borrow Tally's per-U status bars on the stack rows.

The UX plan these come from: front / middle / back per U, the stack first (devices only), zones in
an edit mode, an inspector for the selected U, issues with fixes, undo.
