# 3D-printed rack

A narrow cabinet rack in the style of the PrintableRacks R3, modelled from scratch in OpenSCAD.
It has rounded corner posts, interlocking top and base frames, honeycomb plates and lift-off side
panels. Gear bolts to the front of the front posts and to the back of the rear posts.

- **One-piece parts.** Every part prints in one piece on a 210 × 210 × 205 mm bed
  (Anycubic Mega Pro). Long beams and faceplates print on the diagonal.
- **One fastener everywhere:** M6 × 12 button head (ISO 7380) plus M6 square nuts (DIN 557,
  or hex ISO 4032 with `nut_shape`) in printed slots. Every joint clamps exactly 6 mm, a 3 mm printed flange on a 3 mm wall, so
  each screw always gets a full nut. There are no heat-set inserts and no threaded rods.
- **Parametric.** Height (any number of U), printer bed, opening, depth and options are all
  set at the top of `rack-lib.scad`. Posts and side panels split into ≤ 4U pieces by themselves.

| File | What |
|---|---|
| `rack-lib.scad` | Dimensions, options and every part as a module |
| `rack-frame.scad` | Part selector (`part=...`) and a coloured preview of the whole rack |
| `fit-check.scad` | Collision checks that CI runs |
| `nameplate.scad` | Snap-in hostname plate (two-tone) |
| `previews.sh`, `variants.txt` | Render design variants (the `rack-preview` workflow) |

## Web configurator (`site/`)

A static page that runs OpenSCAD in the browser. It has every option below, a layout editor
(device per slot, bottom to top), SVG logo upload and a 3D preview in your filament colours.
It also offers an STL for each part (or all of them as a zip), the hardware list, and a link
that carries the whole configuration. The model's own fit checks show up as plain messages,
e.g. "dell-micro (182 mm) is too wide for the 182 mm opening".

It deploys to GitHub Pages from `.github/workflows/pages.yml`, which copies these `.scad`
files in at build time. The workflow skips itself while the repository is private, because
GitHub Pages on a private repository needs a paid plan. CI checks that every option the site
sends exists in the model (`site/check-params.py`).

## Default build: 8U

| U | Front | Rear |
|---|---|---|
| 8 | 1U honeycomb blank | TL-SG108E switch tray (ports out the back, set back 25 mm for cable bends) |
| 3–7 | HP Mini open bezels (light bar + name tag), the PCs on slim rails | open |
| 1–2 | 2U honeycomb blank (power bay) | open |

**Hardware for the default build** (the model prints this list as a `BOM` line):
62 × M6 × 12 button head, 62 × M6 square nuts (78 with `front_screws = "outer"`), and 32 × 6 × 2 mm magnets if you use
magnetic side panels (or 5 × 2 mm with `magnets = "5x2"`).

## Options (`rack-lib.scad`)

| Option | Values |
|---|---|
| `printer` | `mega-pro` (210), `ender3` (220), `prusa-mk4` (250 × 210), `bambu` (256), `custom` + `custom_bed` |
| `standard` | `narrow` (fits any bed from 210 mm) or `custom` (`custom_w`); `10inch` does not build yet (see site/ROADMAP.md) |
| `layout` | Bottom to top: `hp-mini`, `lenovo-tiny`, `dell-micro`, `nuc`, `pi`, `custom` (+ `custom_device`), `["blank", n]`, `["empty", n]` |
| `slots` | Per U, bottom to top: `[front, middle, back]`. Front: a device with its hostname, `["keystone", ports]`, `["blank"]`, `["none"]`. Middle: `["rails"]`, `["shelf", bay, cradle]`, `["caddy", bricks, cradle]`, `["tray"]`, `["none"]`. Back: `["vent"]`, `["slots"]`, `["solid"]`, `["switch"]`, `["open"]`. Empty: built from `layout` with the defaults |
| `rack_u` | Any height. 8 → 4U + 4U pieces, 6 → 3 + 3, 10 → 4 + 3 + 3 |
| `pattern` | Vent cell shape: `hex`, `circle`, `slot`, `louvre`, `diamond`, `flute` (shallow vertical grooves, slots in the groove floors); size `hex_d`, open area `fade_cut` |
| `front_screws` | `middle` (2 per faceplate, the middle hole each side) or `outer` (4) |
| `nut_shape` | `square` (DIN 557, default) or `hex` (see [Hex nuts](#hex-nuts)) |
| `window_style` | `open` window over each device, or a honeycomb `grill` |
| `nameplates` | Pocket for `nameplate.scad` + a 5 mm status-LED lens beside each window (`window_align`) |
| `u_numbers`, `front_text` | U numbers engraved on the left post lip; a name engraved on the top frame |
| `vents` | `grade` (hexagons shrink smoothly into dimples), `radial`, `fade`, `band`, `full`, `solid` |
| `top_style` | `grill-logo`, `logo` (dimpled, no vents), `honeycomb`; `logo_text` or `logo_svg` |
| `side` | `magnet` (lift-off, pinned to the posts), `none` (open frame, cheapest) |
| `side_vents` | `lower` (like R3), `all`, `none` |
| `filters` | Clip-in retainers that hold a sheet of PC fan filter mesh (~0.5–1 mm) behind each vent |
| `fan` | `base`: one 140 mm fan in the base plate, a filtered intake (positive pressure) |
| `feet_h`, `feet_inset` | Feet under the base; 15–18 mm with a base fan. `feet_inset = 6` sets them back for a shadow gap. Each foot has a ribbed boss that presses into the base corner counterbore under the screw head (no glue). Print them in the panel colour |
| `rear` | `cover`: vented 1U covers on the rear posts, flush with the frame (the Minis exhaust through the vents; cable slots per `rear_slots`), or open |

### Hex nuts

`nut_shape = "hex"` takes a plain M6 hex nut, ISO 4032 / DIN 934: 10 mm across the flats and
at most 5.2 mm thick. The cassette pockets turn hex, flats against the rails, and the corner A
pockets become hex slots. The square default does not change. Hex nuts need
`front_screws = "middle"`: with 4 screws per faceplate the cassette web between two hex pockets
would be under 2 mm, and the model refuses it.

- **Not nyloc.** A nyloc nut is 6 mm thick and ISO 4033 ("style 2") is 5.7 mm. Neither fits
  the 5.4 mm channel.
- **Not thin nuts.** DIN 439 / ISO 4035 jam nuts (3.2 mm) fit, but they carry about half the
  thread.
- **Not flange nuts.** The flange is too wide for the pocket.
- Print the `fit-test` with `nut_shape="hex"` and tune `nut_af` until the nuts press in.

**Recommended for dust:** filters plus one base fan, with the rear left open. The fan pushes
filtered air in, so every gap leaks air *out* and dust stays outside. Without a fan, filters
behind the vents still help. Blow the Minis out twice a year.

## Printing

- **PETG.** Frame parts in one colour, panels and faceplates in the other.
- **Faceplates, blanks and rear covers are all 1U** and print on the diagonal: a 2U device gets
  one plate per U. That makes them wide enough that the rack nuts sit inside the posts.
- **Print the `fit-test` part first**: two post splice ends (one with a strip-carrier window), a
  1U cassette, the left end of an HP faceplate and a corner cap. The nuts must press into the
  cassette and the cassette must slide into the channel; an M6 passes the rack hole; a magnet
  presses into the post pocket; the light bar and name tag press into the faceplate; the cap
  slides into a beam's counterbore. Tune `cas_pocket`, `nut_w` (`nut_af` for hex), `bolt_hole`, `magnet_d` and
  `insert_fit` in `rack-lib.scad` if not.
- **Posts** come out of `part="post"` already lying on their inner face, so they need no
  supports and the layers run along the post. Print `right=true` for the right-hand posts.
- **Logo:** the raised logo and rim are the last 0.6 mm of the top plate. Add a filament change
  at that layer for a two-tone logo.
- **Before printing a whole set,** print one post piece, one cross beam and one HP faceplate,
  then check the nut slots and the M6 fit with your printer and filament.

```sh
openscad -D 'part="post"' -D 'piece=0' -o post-lower.stl rack-frame.scad
openscad -D 'part="hp-front"' -o hp-front.stl rack-frame.scad
openscad rack-frame.scad          # coloured preview of the whole rack
```

CI renders every part, uploads the STLs as the `stl` artifact, and runs the collision checks.
The checks cover gear against the frame, every screw against its nut slot, frame parts against
each other, and stacking. CI also confirms the checks can catch a real collision.

## Assembly order

1. Press a square nut into every pocket of the nut cassettes (one per U in the front cassettes with
   the default 2 screws per faceplate) and slide each cassette into the
   channel behind its post's rack holes. The first cassette runs 1U past the splice, so slide it
   into the lower piece and let it stand proud. The corner nuts drop into L-shaped pockets
   and slide under their wall: A through the post's end face, B through the extension's bay
   face. The beams cover both openings, so no face of the rack shows a nut slot.
2. Splice the post pieces: tongue into socket, over the standing cassettes. The rails in the U
   either side of the joint tie it: one screw per rail end through its end plate into the back
   cassette. Work with the rack on its back until the bottom screws are in: the lowest back
   cassettes open downwards.
3. Base frame: load the bottom A nuts with the post upside down, then screw the cross beams to
   the posts' bottom corners (A); the key under each beam holds its nut. Fit the side beams and
   screw them to the posts (B, hex key through the window from inside). The base plate drops
   into its rebate.
4. Top frame: same as the base, with the top plate dropped in last.
5. Status strip (optional): slide the strip into its carriers, drop each carrier's tabs into
   the windows in the front-left post and push it down to lock, lower piece first.
6. Side panels: press the magnets in with the panel face down on a flat surface, then set each
   panel in its recess. Keep one rule for polarity: every post magnet with the same pole out, every
   panel magnet with the other, so any panel fits either side.
7. Gear: rails and trays, then the faceplates from the front (they also keep the strip
   carriers in), rear covers from the back. Tighten snug plus 1/8 turn: more crushes the PETG under the head.
   Re-tighten every screw after the first warm week, PETG settles. The corner caps pry out with a
   knife tip.
