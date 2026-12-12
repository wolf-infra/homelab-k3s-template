# 3D prints

| File | What |
|---|---|
| `mini-pc-tray.scad` | 1U 10-inch tray for 177 × 175 × 34 mm mini PCs (HP G3/G4 Mini) |
| `nameplate.scad` | Snap-in two-tone hostname plate for the tray's 55 × 14 mm pocket |

STL/3MF exports are gitignored. Generate them yourself from the `.scad` files.

## Tray

- **Front panel:** a window over the PC's ports and power button, a recessed nameplate pocket
  with a push-out slot behind it, and a 5 mm lens hole with a pocket on the back for one
  10 mm WS2812B pixel.
- **Window:** the 55 mm nameplate plus the LED don't fit *beside* a 177 mm PC inside a
  222 mm rack opening. So by default the panel covers the left ~37 mm of the PC face and the
  window (`pc_window_w = 140`) exposes the rest. **Measure your PC's front** before printing:
  move `pc_window_w` or flip `pc_align`. Check the front intake vents aren't blocked.
- The panel is 254 mm wide and needs a 256 mm bed. Print it front-face down.
- The floor has a vent cut-out under the PC, and side guides plus a back stop keep the PC in place.
- **Fit checks:** the render stops with an error if the PC doesn't fit the tray or 1U, if the
  label and LED don't fit next to the window, if the tray doesn't fit your **printer** (`bed`,
  default 256 × 256 × 256 mm) or your **rack's depth** (`rack_depth`). Set both at the top of
  the file. CI renders every part on each push, so a change that breaks a fit fails the build,
  and the STLs are downloadable from the run (artifact `stl`).

```sh
openscad -o tray.stl mini-pc-tray.scad
openscad -D 'pc_window_w=130' -D 'pc_align="left"' -o tray-left.stl mini-pc-tray.scad
```

## Nameplates

```sh
for n in k3s-srv-01 k3s-srv-02 k3s-srv-03 k3s-agt-01; do
  openscad -D "name=\"$n\"" -o "$n.stl" nameplate.scad
done
```

- **Single nozzle:** add a filament change at layer height 1.6 mm. The base comes out dark
  and the raised text light, or the other way round.
- **Multi-material:** export `-D 'part="base"'` and `-D 'part="text"'` as two files and load them as one object.
- **Fit:** tune `plate_clr` in the tray file. 0.15 mm gives a snug press fit on most printers.
