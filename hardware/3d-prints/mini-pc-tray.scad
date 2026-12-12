// 1U tray for the narrow printed rack (rack-lib.scad), sized for 1L mini PCs
// (HP EliteDesk/ProDesk G3/G4 Mini: 177 x 175 x 34 mm). Also fits other devices up to
// ~177 mm wide, e.g. the switch: override pc_w / pc_d / pc_h / pc_window_w.
//
// Front panel: a window over the device's ports/power button, a recessed pocket for a
// snap-in nameplate (nameplate.scad), and a 5 mm lens hole with a WS2812B pixel pocket
// behind it (hardware/rack-led). Screwed to the front AND rear posts (M3 + heat inserts).
//
// Print front-face down (footprint 204 x 43.65 mm, height ~185 mm).
//   openscad -o tray.stl mini-pc-tray.scad
include <rack-lib.scad>

tray();
