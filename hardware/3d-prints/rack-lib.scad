// Shared dimensions + modules for the printed rack. No geometry at top level: include it
// from rack-frame.scad and fit-check.scad.
//
// A cabinet rack in the style of PrintableRacks R3 (our own model): rounded corner posts,
// interlocking top and base frames with inset plates, optional side panels, and gear that
// bolts to the front of the front posts and the back of the rear posts. Narrow enough that
// EVERY part prints in one piece on a 210 x 210 mm bed (Anycubic Mega Pro); long beams and
// faceplates print on the diagonal. 1U = 44.45 mm with EIA hole spacing.
//
// ONE fastener everywhere: M6 x 12 button head (ISO 7380) + M6 square nut (DIN 557, or hex: nut_shape).
// Every joint clamps exactly `clamp` = 6 mm (a 3 mm flange on a 3 mm wall), so the screw
// always gets a full nut. Axes: x = width, y = depth (front at y = 0), z = height.

/* [Design] */
// Finalists: one modular model, three looks. Each preset only sets the cosmetic defaults
// below; any of them can still be overridden (-D or the website).
//   classic   R3-style: cream lips framing the faceplates, graded hexagons, pill medallion
//   monolith  minimal: no lips, crisp edges, louvre slots, quiet engraved logo
//   studio    soft: large radii, radial circle vents, round medallion, vents on every panel
preset = "classic";    // [classic, monolith, studio]
function pick(classic, monolith, studio) = preset == "monolith" ? monolith : preset == "studio" ? studio : classic;

/* [Printer] */
printer = "mega-pro";  // [mega-pro:Anycubic Mega Pro (210), ender3:Creality Ender 3 (220), prusa-mk4:Prusa MK4 (250 x 210), bambu:Bambu Lab A1 / P1S / X1 (256), custom]
custom_bed = [210, 210, 205]; // printer = custom: build volume x, y, z
function printer_bed(p) = p == "ender3" ? [220, 220, 250] : p == "prusa-mk4" ? [250, 210, 220]
  : p == "bambu" ? [256, 256, 256] : p == "custom" ? custom_bed : [210, 210, 205];
bed = printer_bed(printer);
bed_margin = min(bed[0], bed[1]) >= 256 ? 1 : 3; // keep parts this far from each bed edge

/* [Rack] */
rack_u = 8;            // rack height in U (posts and side panels split by themselves)
seg_max = 4;           // longest post / side panel piece in U (4U fits a 210 mm bed)
rack_d = 230;          // outer depth, front of the front posts to back of the rear posts
standard = "narrow";   // [narrow:Narrow (fits any bed from 210 mm), 10inch:EIA 10-inch (needs a 256 mm bed), custom:Custom opening (custom_w)]
custom_w = 192;        // custom: opening between the posts (mm); the faceplates must still fit the bed
narrow_w = 192;        // narrow: opening between the posts (HP Mini 177.8 mm + the status strip carrier)
inner_w = standard == "10inch" ? 222.25 : standard == "custom" ? custom_w : narrow_w;
post_w = 24;           // post width (x)
post_d = 30;           // post depth (y)
cb = 21;               // how far the cross beams cover the post ends (the post extension takes the rest)
tongue = 13.5;         // splice tongue length: locates the pieces (the two cassettes crossing the joint key it)
rail_z = 12;           // rail end screw height in each U (one per rail end: its clamp holds ~70x the device's twist)
corner_r = pick(3, 3, 4); // outer rounding on posts and beams (inner edges stay 1 mm)
lip = true;            // lips beside the faceplates: part of the shared frame (stiffer, guards the plate edges)
beam_h = 14;           // top and base frame height

/* [Fastener: M6 x 12 + square nut] */
u = 44.45;
hole_z = [6.35, 22.225, 38.1]; // EIA hole positions inside each U
front_screws = "middle"; // [middle, outer] faceplate screws: the middle hole each side (2 per U) or the outer holes (4)
face_z = front_screws == "middle" ? [hole_z[1]] : [hole_z[0], hole_z[2]];
cas_z = front_screws == "middle" ? [hole_z[1]] : hole_z;   // nut pockets in the front cassettes (rear covers use the middle hole)
bolt_len = 12;
bolt_hole = 6.6;
head_d = 11;           // button head clearance
nut_w = 10.4;          // DIN 557 square nut (10 x 10 x 5) + clearance
nut_t = 5.6;
cas_t = 5;             // rack nut cassette: as thick as the nut (the pockets go through)
cas_w = nut_w + 2;     // 1 mm rails beside each nut
cas_pocket = 10.2;     // pocket length along the cassette: a light press fit on a 10 mm nut (tune with the fit test)
nut_shape = "square";  // [square, hex] square = DIN 557; hex = ISO 4032 / DIN 934 (10 mm AF, <= 5.2 mm thick, not nyloc)
nut_af = 10.1;         // hex pocket across the flats: a light press fit on a 10 mm AF nut (tune with the fit test)
nut_h = nut_shape == "hex" ? 5.2 : 5;   // nut thickness (max): it rides in the cas_t + 0.4 channel
// pocket length along the slide (the post for a cassette, x for corner nut A): a hex points its corners that way
function nut_len() = nut_shape == "hex" ? nut_af / cos(30) : cas_pocket;
// 2D nut pocket, centred, slide axis along y (hex: flats face +-x). c = clearance taken off each side (keys)
module nut_hole(c = 0) if (nut_shape == "hex") rotate(30) circle(d = (nut_af - 2 * c) / cos(30), $fn = 6);
  else square([nut_w, cas_pocket] - [2 * c, 2 * c], center = true);
flange = 3;            // printed flange under every screw head
wall = 3;              // printed wall in front of every nut
clamp = flange + wall;

/* [Side panels] */
side = "magnet";       // [none, magnet] none = open frame, magnet = lift-off panels pinned to the posts
side_t = 3;            // = flange: a bolted panel clamps like every other joint
side_overlap = 8;      // how far a panel laps onto each post
side_vents = pick("all", "all", "all"); // [lower, all, none] which side panel pieces get a vent band
magnets = "6x2";       // [6x2, 5x2] disc magnet size (diameter x thickness, mm), 2 mm thick either way
magnet_d = magnets == "5x2" ? 5.0 : 6.0;   // a press fit (the printed hole comes out a touch small; tune with the fit test)
magnet_h = 2.2;

/* [Style] */
pattern = pick("hex", "louvre", "circle"); // [hex, circle, slot, louvre, diamond, flute] vent cell shape
vents = pick("grade", "full", "full"); // [grade, radial, fade, band, full, solid] which cells open
fade_cut = 0.62;       // grade/radial/fade/band: how far the open area reaches (0..1)
grade_span = 0.4;      // grade: width of the zone where open hexagons shrink
grade_min = 0.6;       // grade: the smallest open hexagon at the edge of the open area (fraction of hex_d)
ring = pick(0.2, 0, 0); // width of a ring of closed dimples around the open area (0 = none)
top_style = pick("grill-logo", "minimal", "grill-logo"); // [grill-logo, logo, minimal, honeycomb] top plate
top_vents = pick("grade", "band", "rings"); // vent style on the top plate ([grade, radial, rings, band, full])
plate_r = pick(2, 1, 4);   // faceplate corner radius
caps = true;           // printed caps over the corner screws on the top frame
logo_text = "HOMELAB"; // printed on the top plate (or set logo_svg)
logo_svg = "";         // path to an SVG logo; overrides logo_text
logo_size = 60;        // logo width in mm
medallion = pick("pill", "none", "rounded"); // [pill, rounded, circle, none] frame around the logo
front_logo = false;    // also put the logo on the topmost blank faceplate (print it face up)
hex_d = pick(9, 9, 7);  // vent cell size across corners
hex_web = 2.5;         // material between hexagons
seed = 7;              // changes the partial pattern
detail = true;         // false skips vents and logos (fast collision checks)

/* [Layout] */
// Bottom to top. Devices: hp-mini, lenovo-tiny, dell-micro, nuc, pi, custom.
// ["blank", n] = honeycomb blank, ["empty", n] = leave n U free, ["keystone"] = 8-port keystone patch panel (1U).
layout = [["blank", 2], ["hp-mini"], ["hp-mini"], ["hp-mini"], ["hp-mini"], ["hp-mini"], ["blank", 1]];
custom_device = [150, 150, 40]; // custom: w, d, h in mm
switch_tray = true;    // TL-SG108E tray at the back of the top U
fill_blanks = true;    // fill U left over by the layout with one blank at the top

/* [Faceplates] */
window_style = "open"; // [open, grill] open window over the device, or a honeycomb grill
nameplates = true;     // name tags: bezel style = a white stencil tag; window style = nameplate pocket + LED lens
front_style = "bezel"; // [bezel, window] 1U devices: an open bezel (light bar + name tag) or the older window plate
led_strip = true;      // status light: a 4 mm WS2812B/SK6812 strip facing forward in a carrier that slides onto the front-left post
insert_fit = 0.10;     // press-fit clearance per side for the light bar and name tag (print the fit test: 0.05 / 0.10 / 0.15)
window_align = "right";// [left, right] where the window sits when nameplates are on
u_numbers = true;      // engrave U numbers on the left post lip
front_text = "";       // engraved on the front of the top frame (e.g. a hostname)

// Device presets: [w, d, h]. Wide devices rest on faceplate + rear ledges; narrow ones on a shelf.
function device(name) =
  name == "hp-mini" ? [177.8, 175, 34] :
  name == "lenovo-tiny" ? [179, 183, 34.5] :
  name == "dell-micro" ? [182, 178, 36] :
  name == "nuc" ? [117, 112, 54] :
  name == "pi" ? [92, 63, 30] :                // one Raspberry Pi 4/5 in a case, on a shelf
  name == "sg108e" ? [158, 101, 25] :          // TP-Link TL-SG108E, ports to the front, on a shelf
  name == "custom" ? custom_device : undef;
pc_lift = 5;           // device bottom above the bottom of its U
tray_t = 3.6;          // tray floor (drop-in shelves, brick caddy): stiff enough for warm bricks over a 168 mm span
pc_w = device("hp-mini")[0]; pc_d = device("hp-mini")[1]; pc_h = device("hp-mini")[2]; // HP Mini, used by checks
plate_t = 3;           // faceplate thickness (the flange at the ears)
plate_w = standard == "10inch" ? 254 : inner_w + 30; // faceplate width: wide enough that the rack nuts sit inside the posts (every plate is 1U, printed on the diagonal)
ledge_arm = 75;        // rear ledge reach under the PC

/* [Power + wiring] */
brick = [106, 47, 28];        // HP 65 W 4.5 mm smart adapter (6H459AA): length, width, thickness
tags = [];                    // preview: the hostname on each layout item's name tag ("" = blank)
keystone_ports = 8;            // jacks in a keystone patch panel (two groups from 8 up)
caddy_bricks = 3;             // bricks in the caddy behind a keystone panel (lengthwise, between dividers)
brick_bays = ["sg108e"];      // devices whose shelf gets a crosswise brick bay behind the device
esp_board = [23.5, 18];        // status light controller in a cradle at the back of the caddy: RP2040-Zero (Pico: [51, 21], ESP32-DevKitC: [55, 28.5])
clip_bundle = 12;             // cable clip: bundle diameter

/* [Enclosure + airflow] */
filters = false;       // filter retainers behind the vents (mesh sheet sandwiched by a clip-in frame)
filter_t = 1;          // filter sheet thickness: nylon PC dust mesh ~0.5-1 mm
fan = "none";          // [none, base] one 140 mm fan in the base plate, filtered intake
rear = "open";         // [open, cover] rear covers for a fully enclosed rack
rear_slots = "bottom"; // [bottom, pieces, top] cable slots in the bottom U (+ the top U), the bottom of every post piece, or only the top U
feet_h = 0;            // feet under the base (needed for a base fan: 15 mm)
feet_inset = 0;        // set the feet back under the base: 6 mm leaves a shadow gap, the rack floats

/* [Gear: TP-Link TL-SG108E switch, rear tray in the top U] */
sw = [158, 101, 25];   // switch w, d, h (measure yours)
sw_recess = 25;        // switch sits this far inside the rear posts (cable bend room)

$fn = 40;

// --- derived ---------------------------------------------------------------
W = inner_w + 2 * post_w;             // outer width = faceplate width
H = rack_u * u;
n_seg = ceil(rack_u / seg_max);       // 8 -> [4, 4], 6 -> [3, 3], 5 -> [3, 2]
segs = [for (i = [0 : n_seg - 1]) floor(rack_u / n_seg) + (i < rack_u % n_seg ? 1 : 0)];
function sum_to(v, i) = i <= 0 ? 0 : v[i - 1] + sum_to(v, i - 1);
seg_start = [for (i = [0 : n_seg - 1]) sum_to(segs, i)];
gap = 0.2;                            // modelled gap where parts press together
front_y = plate_t + gap;              // faceplates sit in front of the front posts
lip_t = front_y;                      // post lip / beam overhang that frames the faceplates
rear_y = front_y + rack_d - post_d;   // rear posts
px = (W - plate_w) / 2;               // faceplate left edge
ear_pitch = standard == "10inch" ? 236.525 : plate_w - 13;  // rack hole spacing (holes >= 3 mm from the plate edge)
hole_x = (W - ear_pitch) / 2;
corner_x = post_w / 2;
ear_x = [hole_x, W - hole_x];
side_y0 = front_y + post_d - side_overlap;
side_y1 = rear_y + side_overlap;
side_len = side_y1 - side_y0 - 0.4;     // 0.2 mm clearance at each end
plate_in = [inner_w - 0.4, rack_d - 2 * cb - 0.4]; // inset top/base plate: a snug fit, so the plates brace the frame square
panel_h = u - 0.8;                    // EIA: a 1U panel is 0.79 mm short
z0 = (u - panel_h) / 2;

function fits_bed(footprint, h) =
  let(m = 2 * bed_margin, a = max(footprint), b = min(footprint), s = min(bed[0], bed[1]) - m)
  h <= bed[2] && ((a <= max(bed[0], bed[1]) - m && b <= s) || (a + b) / sqrt(2) <= s);

// --- checks ----------------------------------------------------------------
assert(rack_u >= 2, "the smallest rack is 2U (a 1U side piece has no room for its magnets)");
assert(standard != "10inch" || min(bed[0], bed[1]) >= 256, "the 10-inch standard needs a 256 mm bed: use standard = narrow");
assert(clamp + nut_t - 0.6 <= bolt_len, "screw too short for a full nut");
assert(pc_w + 2 < inner_w, "PC too wide for the opening");
assert(plate_t + gap + pc_d + 8 <= rack_d - post_d / 2, "PC too deep for the rack");
assert(fits_bed([seg_max * u + tongue + beam_h, post_d + lip_t], post_w), "post piece doesn't fit lying down: lower seg_max");
assert(fits_bed([W, cb + lip_t], beam_h), str("cross beam (", W, " mm) doesn't fit the printer"));
assert(fits_bed([rack_d - 2 * post_d, post_w], beam_h), str("side beam (", rack_d, " mm deep rack) doesn't fit the printer"));
assert(fits_bed(plate_in + [6, 6], 3), "top/base plate doesn't fit the printer");
assert(fits_bed([side_len, seg_max * u], side_t), str("side panel (", side_len, " mm) doesn't fit: lower rack_d or seg_max"));
assert(tongue + 1 < sc_lock_z - 0.15 && sc_lock_z + sc_tab + sc_travel + 1 + wall + nut_t + 1.2 < u, "strip carrier tabs must clear the splice tongue and corner nut pockets");
assert(fits_bed([plate_w, u], plate_t), "1U faceplate doesn't fit the printer: lower narrow_w");
assert(fits_bed([(seg_max + 1) * u + 2 * beam_h, cas_w], cas_t), "nut cassette doesn't fit the printer: lower seg_max");
assert(hole_x + cas_w / 2 + 0.2 + 1.6 <= post_w, "the rack nut channel needs a 1.6 mm wall to the inner face: widen plate_w");
assert(nut_h <= cas_t + 0.2, "nut too thick for its 5.4 mm channel");
assert(min([for (i = [0 : len(cas_z) - 1]) (i == len(cas_z) - 1 ? u + cas_z[0] : cas_z[i + 1]) - cas_z[i], rail_z + b_z, u - rail_z + b_z]) - nut_len() >= 2,
  "nut cassette web under 2 mm: hex nuts need front_screws = middle");
assert(beam_h - (b_z + nut_len() / 2 + 0.6) >= 1.199, "top back nut channel needs a 1.2 mm roof");
assert(a_x - a_half >= 1.199 && post_w - (a_x + a_slide + a_half) >= 1.199, "corner nut A pocket needs 1.2 mm outer and inner walls");
assert(sb_floor >= 0.799, "side beam: the B screw head window needs a 0.8 mm floor");
assert(hole_x + bolt_hole / 2 <= post_w - 1 && hole_x - bolt_hole / 2 - px >= 3, "rack holes must land on the posts, 3 mm from the faceplate edge");
assert(fits_bed([plate_w, panel_h], plate_t + 30), "HP faceplate doesn't fit the printer");

// --- 2D helpers --------------------------------------------------------------
module rrect(size, r) offset(r) offset(-r) square(size);

// Honeycomb. Only whole cells, on a grid centred in the field; cells inside `keep` rectangles
// ([x0, y0, x1, y1]) are left out. Each cell is open (through), closed (a chamfered 1 mm
// dimple on the +z face) or, with "grade", an open hexagon whose size shrinks smoothly to a
// dimple across the field: the honeycomb dissolves instead of switching on and off.
//   grade   open in the middle, shrinking outwards     radial  open in the middle, then dimples
//   fade    open towards one corner                    band    a horizontal band
//   full    every cell open                            solid   no cells
function hd() = is_undef($hex_d) ? hex_d : $hex_d;  // hexagon size, overridable per call
function smooth(e0, e1, x) = let(t = max(0, min(1, (x - e0) / (e1 - e0)))) t * t * (3 - 2 * t);

// 0 = closed dimple, else the open hexagon size (fraction of hex_d)
function cell_size(u, v) = let(vents = is_undef($vents) ? vents : $vents)
  vents == "full" ? 1 : vents == "solid" ? -1 : vents == "solid_dimples" ? 0 :
  let(t = vents == "fade" ? (u + v) / 2 : vents == "band" ? abs(v - 0.5) * 2 : norm([u - 0.5, v - 0.5]) * 1.41)
  t < fade_cut ? (vents == "grade" ? 1 - (1 - grade_min) * smooth(fade_cut - grade_span, fade_cut, t) : 1)
  : t < fade_cut + ring ? 0 : -1;   // one ring of dimples, then plain

function in_keep(x, y, keep) = len([for (k = keep) if (x > k[0] - hex_d / 2 && x < k[2] + hex_d / 2 && y > k[1] - hex_d / 2 && y < k[3] + hex_d / 2) 1]) > 0;

module cell2d(d, flip = false) {
  if (pattern == "circle") circle(d = d * 0.9, $fn = 28);
  else if (pattern == "slot") hull() for (x = [-d * 0.22, d * 0.22]) translate([x, 0]) circle(d = d * 0.5, $fn = 24);
  else if (pattern == "diamond") scale([0.7, 1]) rotate(45) square(d * 0.8, center = true);
  else if (pattern == "louvre") hull() for (x = [-d + 1.6, d - 1.6]) translate([x, 0]) circle(d = 3.2, $fn = 20);
  else rotate(30) circle(d = d, $fn = 6);
}

module hex_prism(d, h, chamfer = 0, flip = false) {
  if (chamfer > 0) linear_extrude(h, scale = (d + 2 * chamfer) / d) cell2d(d, flip);
  else linear_extrude(h) cell2d(d, flip);
}

// 3D cutters for a w x h field of thickness t, decorative face at z = t.
module hex_field(size, t, r = 8, keep = [], margin = 2) {
  vv = is_undef($vents) ? vents : $vents;
  if (vv == "rings") ring_field(size, t, keep, margin);
  else if (pattern == "louvre") louvre_field(size, t, r, keep, margin);
  else if (pattern == "flute") flute_field(size, t, r, keep, margin);
  else grid_field(size, t, r, keep, margin);
}

// Louvres: long slots in straight rows, whole slots only, centred.
module louvre_field(size, t, r, keep, margin) {
  L = 2 * hd(); dx = L + 3.5; dy = 3.2 + 3;
  cols = floor((size[0] - 2 * margin - L) / dx) + 1;
  rows = floor((size[1] - 2 * margin - 3.2) / dy) + 1;
  x0 = (size[0] - (cols - 1) * dx) / 2; y0 = (size[1] - (rows - 1) * dy) / 2;
  for (j = [0 : rows - 1], i = [0 : cols - 1]) {
    x = x0 + i * dx; y = y0 + j * dy;
    if (!in_keep(x, y, keep)) {
      k = cell_size(x / size[0], y / size[1]);
      if (k > 0) translate([x, y, -1]) linear_extrude(t + 2) cell2d(hd());   // open slots only
    }
  }
}

// Flutes: shallow vertical grooves (0.8 mm, 4 mm pitch) over the whole field, clipped to its
// rounded corners and kept out of `keep`; where the vent pattern is open, a slot runs through the
// groove floor in short segments. $flute_open = [y0, y1] limits the slots to that band.
module flute_field(size, t, r, keep, margin) {
  p = 4; g = 2.4; seg = 14; web = 3;
  cols = floor((size[0] - 2 * margin - g) / p) + 1; x0 = (size[0] - (cols - 1) * p) / 2;
  rows = floor((size[1] - 2 * margin + web) / (seg + web)); y0 = (size[1] - rows * (seg + web) + web) / 2;
  band = is_undef($flute_open) ? [-1, size[1] + 1] : $flute_open;
  module clip() difference() {
    translate([margin, margin]) rrect(size - [2, 2] * margin, max(r - margin, 0.5));
    for (k = keep) translate([k[0] - 1, k[1] - 1]) square([k[2] - k[0] + 2, k[3] - k[1] + 2]);
  }
  translate([0, 0, t - 0.8]) linear_extrude(1.01) intersection() {
    clip();
    for (i = [0 : cols - 1]) hull() for (y = [margin, size[1] - margin]) translate([x0 + i * p, y]) circle(d = g, $fn = 16);
  }
  translate([0, 0, -1]) linear_extrude(t + 2) intersection() {
    offset(-0.8) clip();
    for (i = [0 : cols - 1], j = [0 : rows - 1]) let(x = x0 + i * p, y = y0 + j * (seg + web))
      if (y >= band[0] && y + seg <= band[1] && cell_size(x / size[0], (y + seg / 2) / size[1]) > 0)
        hull() for (yy = [y + 0.8, y + seg - 0.8]) translate([x, yy]) circle(d = 1.6, $fn = 12);
  }
}

// Concentric rings of round holes around the centre (a true radial pattern).
module ring_field(size, t, keep, margin) {
  c = size / 2; step = hd() * 1.3; hole = hd() * 0.9;   // same hole as the circle grid
  rmax = min(size[0], size[1]) / 2 - margin - hole / 2;
  for (n = [1 : floor(rmax / step)]) {
    rr = n * step;
    cnt = round(2 * PI * rr / (hole + hex_web + 1.5));
    open = rr / rmax < fade_cut + 0.25;
    for (a = [0 : cnt - 1]) let(x = c[0] + rr * cos(360 * a / cnt), y = c[1] + rr * sin(360 * a / cnt))
      if (!in_keep(x, y, keep)) translate([x, y, 0])
        if (open) translate([0, 0, -1]) cylinder(d = hole, h = t + 2, $fn = 24);
        else translate([0, 0, t - 1]) cylinder(d1 = hole - 1, d2 = hole + 1, h = 1.01, $fn = 24);
  }
}

module grid_field(size, t, r, keep, margin) {
  hex_d = hd();
  flat = hd() * sqrt(3) / 2;
  dx = flat + hex_web;
  dy = dx * sqrt(3) / 2;
  cols = floor((size[0] - 2 * margin - flat) / dx) + 1;   // even rows; odd rows have one fewer, offset half a pitch
  rows = floor((size[1] - 2 * margin - hex_d) / dy) + 1;  // -> every row is centred: the field is mirror-symmetric
  x0 = (size[0] - (cols - 1) * dx) / 2;
  y0 = (size[1] - ((rows - 1) * dy + hex_d)) / 2 + hex_d / 2;
  rc = r - margin - hex_d / 2;   // rounded corners: centre distance limit
  vv = is_undef($vents) ? vents : $vents;
  dimple_d = vv == "grade" ? max(hex_d * grade_min, 3) : hex_d;   // a dimple ring continues the fade
  for (j = [0 : rows - 1], i = [0 : cols - 1 - (j % 2)]) {
    x = x0 + i * dx + (j % 2) * dx / 2;
    y = y0 + j * dy;
    cx = min(max(x, r), size[0] - r);
    cy = min(max(y, r), size[1] - r);
    if (norm([x - cx, y - cy]) <= max(rc, 0) + 0.01 && !in_keep(x, y, keep)) {
      k = cell_size(x / size[0], y / size[1]);
      if (k >= 0) translate([x, y, 0])
        if (k > 0) { if (hex_d * k >= 2.5) translate([0, 0, -1]) hex_prism(hex_d * k, t + 2); }
        else translate([0, 0, t - 1]) hex_prism(dimple_d - 2, 1.01, 1);  // 1 mm deep, 45 degree chamfer, as wide as the last open hexagon
    }
  }
}

// Flat panel `size` x t with a vent field (inset `border`) on its +z face.
module vent_panel(size, t, border = 12, r = 2, area_r = 10, keep = [], border_y) {
  by = is_undef(border_y) ? border : border_y;
  area = [size[0] - 2 * border, size[1] - 2 * by];
  difference() {
    linear_extrude(t) rrect(size, r);
    if (detail) translate([border, by, 0]) hex_field(area, t, area_r, [for (k = keep) k - [border, by, border, by]]);
    if (filters) translate([border - by, 0, 0]) retainer_holes(area, by, t);
  }
}

module logo2d() {
  if (logo_svg != "") resize([logo_size, 0], auto = true) import(logo_svg, center = true);
  else resize([logo_size, 0], auto = true)
    text(logo_text, size = 10, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
}

module rounded_bar(size) linear_extrude(size[2]) rrect([size[0], size[1]], corner_r);

// Bar rounded only on its front (y = 0) or back edge: where frame pieces butt together the
// ends stay square, so seams close to a hairline instead of a V-notch.
module front_round_bar(size, back = false) linear_extrude(size[2]) front_round_2d(size, back);
module front_round_2d(size, back = false) hull() {
  r = max(corner_r, 0.01);
  yr = back ? size[1] - r : r;
  for (x = [r, size[0] - r]) translate([x, yr]) circle(r = r, $fn = 32);
  translate([0, back ? 0 : size[1] - 0.01]) square([size[0], 0.01]);
}
// A frame beam: its 2D profile (in frame coordinates) extruded h high, cut by one chamfered
// block round the whole frame footprint: only the outside edges of the frame take the edge_c
// chamfer (top of the top frame, underside of the base), so beams meet flush, with no V at the joints.
edge_c = 1;
module frame_foot2d() hull() {
  front_round_2d([W, cb + lip_t, beam_h]);
  translate([0, rear_y + post_d - cb, 0]) front_round_2d([W, cb + lip_t, beam_h], back = true);
}
// (The base frame is built like the top and mirrored by frames(), so the chamfer is always at
// local z = h: the top of the top frame, the underside of the base. Both print that face on the bed.)
module chamfered_bar(h, base) intersection() {
  linear_extrude(h) children();
  hull() {
    translate([0, 0, -1]) linear_extrude(h - edge_c + 1) frame_foot2d();
    translate([0, 0, h]) linear_extrude(1) offset(delta = -edge_c) frame_foot2d();
  }
}

// Bar whose x = 0 edges take corner_r and whose x = size[0] edges stay nearly sharp (1 mm):
// the look is on the outside, the inner faces stay flat for clamping and nut walls.
module post_bar(size, ri = 1) linear_extrude(size[2]) hull() {
  ro = max(corner_r, 0.01);
  for (y = [ro, size[1] - ro]) translate([ro, y]) circle(r = ro, $fn = 32);
  for (y = [ri, size[1] - ri]) translate([size[0] - ri, y]) circle(r = ri, $fn = 16);
}


// --- posts -------------------------------------------------------------------
// Front-left post piece, n U tall. The wall with the rack holes faces -y (front); square nuts
// slide in from the inner face (+x). The other corners: front-right = mirror in x,
// rear-right = this turned 180 degrees, rear-left = mirror in y (so rear gear bolts on from the
// back). `bottom`/`top` say whether this piece ends the post (frame corner nut) or splices.
module post_piece(n = seg_max, bottom = true, top = true) {
  deep = wall + nut_t + 3;  // screw holes run past the nut for the screw tip
  ends = [if (bottom) 0, if (top) 1];
  e_ = min(40, n * u / 4);
  sz = [e_, n * u - e_];   // side panel bolt heights (magnets 12 mm further in); scale down for short pieces
  difference() {
    union() {
      post_bar([post_w, post_d, n * u]);
      // extensions into the frame band at the rack ends: the side beams butt against them and
      // screw into them (B), so nothing of the corner joint reaches into a U
      // (their outer edge takes the frame's edge_c chamfer, so the frame band reads as one piece)
      for (e = [if (top) n * u, if (bottom) -beam_h]) difference() {
        translate([0, cb, e]) cube([post_w, post_d - cb, beam_h]);
        translate([0, (cb + post_d) / 2, e > 0 ? e + beam_h : e]) rotate([0, 45, 0]) cube([edge_c * sqrt(2), post_d - cb + 2, edge_c * sqrt(2)], center = true);
      }
      // registration pegs at the post ends: locate the beams (sockets in the cross beams)
      for (e = [if (top) n * u, if (bottom) -2]) translate([peg[0], peg[1], e])
        cylinder(d1 = e < 0 ? 4 : 5, d2 = e < 0 ? 5 : 4, h = 2, $fn = 24);   // 0.5 mm lead-in chamfer
      // cream lip beside the faceplates: they sit recessed in the frame, like R3
      if (lip) translate([0, -lip_t, 0]) post_bar([px - 0.4, lip_t + max(corner_r, 1) * 2, n * u]);
      // splice tongue, flush with the inner face so the post prints lying on that face
      if (!top) difference() {
        translate([6.2, 11.2, n * u]) cube([post_w - 6.2, sock_y - 11.4, tongue - 0.4]);
        translate([post_w - 0.4, 11.19, n * u - 1]) cube([1, 0.41, 18]);  // elephant-foot reliefs
        translate([post_w - 0.4, sock_y - 0.6, n * u - 1]) cube([1, 0.41, 18]);
      }
    }
    // U numbers engraved on the lip (front-left post only: drawn when $u0 is set)
    if (u_numbers && detail && !is_undef($u0)) for (k = [0 : n - 1])
      translate([(px - 0.4) / 2, (lip ? -lip_t : 0) + 0.8, k * u + u / 2]) rotate([90, 0, 0]) linear_extrude(1.2)
        text(str($u0 + k + 1), size = min(5, px - 4), font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
    // slot for the status strip carrier (front-left post, only with the strip)
    if (led_strip && !is_undef($strip) && $strip) sc_slot(n);
    // rack holes; their nuts ride in a cassette in a closed channel behind the 3 mm front wall,
    // open only at the piece ends (covered by the cross beams or the next piece)
    for (k = [0 : n - 1], z = hole_z)
      translate([hole_x, -lip_t - 1, k * u + z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = lip_t + 1 + wall + cas_t + 1.2);
    translate([hole_x - cas_w / 2 - 0.2, wall, -1]) cube([cas_w + 0.4, cas_t + 0.4, n * u + 2]);
    for (e = ends) {
      ez = e == 1 ? n * u : 0;
      dir = e == 1 ? -1 : 1;
      // A: cross beam screw, vertical. The nut drops in through the end face beside its spot and
      // slides under the 3 mm end wall: the opening is under the cross beam, the faces stay closed.
      if (nut_shape == "hex") {   // flats face +-y, corners along the slide (x)
        translate([0, 0, e == 1 ? ez - wall - nut_t : ez + wall]) linear_extrude(nut_t)
          hull() for (dx = [0, a_slide]) translate([a_x + dx, a_y]) rotate(90) nut_hole();
        translate([a_x + a_slide, a_y, e == 1 ? ez - wall - nut_t : ez - 1]) linear_extrude(wall + nut_t + 1) rotate(90) nut_hole();
      } else {
        translate([a_x - nut_w / 2, a_y - nut_w / 2, e == 1 ? ez - wall - nut_t : ez + wall]) cube([nut_w, nut_w, nut_t]);
        translate([a_x + nut_w / 2 - 0.01, a_y - nut_w / 2, e == 1 ? ez - wall - nut_t : ez - 1]) cube([nut_w + 0.01, nut_w, wall + nut_t + 1]);
      }
      translate([a_x, a_y, e == 1 ? ez - deep : -1]) cylinder(d = bolt_hole, h = deep + 1);
      // B: side beam screw, through the extension's 3 mm bay-face wall into the back cassette
      bz = ez - dir * b_z;
      translate([b_x, post_d + 1, bz]) rotate([90, 0, 0]) cylinder(d = bolt_hole, h = 1 + wall + cas_t + 1.4);
      // plate rebate continues across the extension's inner top edge
      translate([post_w - 3, cb - 1, e == 1 ? ez + beam_h - 3 : ez - beam_h - 1]) cube([4, post_d - cb + 2, 4]);
    }
    // splice, upper piece: socket at the bottom (the tongue fills it flush with the inner face)
    if (!bottom) {
      translate([6, 11, -1]) cube([post_w + 1, sock_y - 11, tongue + 1]);
      translate([5.6, 10.6, -1]) cube([post_w + 1, sock_y - 10.2, 1.4]);  // entry chamfer
    }
    // back channel behind the 3 mm bay wall: a second cassette carries the rail nuts and the side
    // beam nuts (B). Open at the bottom of the piece (the rack's underside for the lowest one),
    // closed at the top of the rack just past the top B nut.
    translate([hole_x - cas_w / 2 - 0.2, back_y, bottom ? -beam_h - 1 : -1])
      cube([cas_w + 0.4, cas_t + 0.4, (top ? n * u + b_z + nut_len() / 2 + 0.6 : n * u + 1) - (bottom ? -beam_h - 1 : -1)]);
    for (k = [0 : n - 1]) translate([hole_x, post_d + 1, k * u + rail_z]) rotate([90, 0, 0]) cylinder(d = bolt_hole, h = 1 + wall + cas_t + 1.4);
    // side panel recess on the outer face: a magnet pocket near each end (the recess edge and the
    // frames locate the panel; the magnets only hold it on)
    translate([-1, post_d - side_overlap, bottom ? 0 : -1]) cube([side_t + 1, side_overlap + 1, n * u + (bottom ? 0 : 1) + (top ? 0 : 1)]);
    for (z = sz) {
      translate([side_t - 0.01, post_d - side_overlap / 2, z]) rotate([0, 90, 0]) cylinder(d = magnet_d, h = magnet_h);
    }
  }
}

back_wall = 2.4;                              // bay wall in front of the back nuts: 1.2 mm stays at the extension's front face
back_y = post_d - back_wall - cas_t - 0.4;    // back nut channel, post y
sock_y = back_y - 1.2;                        // splice socket back: 1.2 mm in front of the back channel

// Print orientation: lying on the inner face (no supports, layers along the post).
module post_print(n, bottom, top) translate([0, 0, post_w]) rotate([0, 90, 0]) post_piece(n, bottom, top);  // $u0 passes through

// Rack nut cassette for an n U post piece: drop a square nut in every pocket, slide it into the
// channel from the piece end. Printed flat; y runs along the post (0 = 0.2 mm above the piece end).
// Cassettes run 1U past each splice, so the front and back ones key the joint. Rack z from lo to hi;
// the front one carries the rack nuts, the back one the rail nuts and the side beam nuts (B).
function cas_u(i) = (i == n_seg - 1 ? rack_u : seg_start[i + 1] + 1) - (i == 0 ? 0 : seg_start[i] + 1);
function cas_lo(i, back) = i == 0 ? (back ? -beam_h : 0) : (seg_start[i] + 1) * u;
function cas_hi(i, back) = i == n_seg - 1 ? (back ? H + b_z + nut_len() / 2 + 0.6 : H) : (seg_start[i + 1] + 1) * u;
function cas_nuts(i, back) = let(lo = cas_lo(i, back), hi = cas_hi(i, back), k0 = round(max(lo, 0) / u), k1 = round(min(hi, H) / u) - 1)
  [for (k = [k0 : k1], z = back ? [rail_z] : cas_z) k * u + z, if (back && i == 0) -b_z, if (back && i == n_seg - 1) H + b_z];
module cassette(i, back = false) let(lo = cas_lo(i, back)) difference() {
  cube([cas_w, cas_hi(i, back) - lo - 0.4, cas_t]);
  for (z = cas_nuts(i, back)) translate([cas_w / 2, z - lo - 0.2, -1]) linear_extrude(cas_t + 2) nut_hole();
}
module cassette_u(n) difference() {   // a short front cassette, n U (fit test)
  cube([cas_w, n * u - 0.4, cas_t]);
  for (k = [0 : n - 1], z = cas_z) translate([cas_w / 2, k * u + z - 0.2, -1]) linear_extrude(cas_t + 2) nut_hole();
}

// --- frame ends ------------------------------------------------------------
// Top frame in local coordinates (z = 0 sits on the posts). At each corner the side beam is a
// 3 mm lap on the post and the cross beam sits on it with a 3 mm flange at the bottom of a
// counterbore: one M6 x 12 clamps both into the post's corner nut.
a_x = 7.2; a_y = 14.8;  // cross beam screw, in post coordinates (its nut and drop-in pocket keep 1.2 mm walls)
peg = [5, 5];           // beam registration peg, in post coordinates
a_slide = nut_shape == "hex" ? 9.75 : nut_w;   // nut A drop-in spot, +x of the screw (hex: the most that keeps the 1.2 mm inner wall)
a_half = nut_shape == "hex" ? nut_len() / 2 : nut_w / 2;   // nut A pocket half-length along x
// side beam screw: x in the post (on the back cassette), height inside the frame band
// (hex: 0.7 mm lower, so the top back channel, a longer hex pocket above the top B nut, keeps a 1.2 mm roof)
b_x = hole_x; b_z = nut_shape == "hex" ? 6.3 : 7;
sb_floor = min(1.2, b_z - head_d / 2);   // side beam: wall under the B screw head window (hex: 0.8)
corner_pts = [for (x = [a_x, W - a_x], y = [front_y + a_y, rear_y + post_d - a_y]) [x, y]];

// Frame corners: the cross beam (front/back) sits on the front cb mm of each post top and is
// screwed straight down (A); the side beam sits on the rest and hangs a 3 mm tab down the
// back of the post, screwed through it (B). Every corner screw clamps 6 mm into the post.
module cross_beam(y, base = false) {
  front = y < rear_y;
  y0 = front ? 0 : rear_y + post_d - cb;
  d = cb + lip_t;
  rz = base ? 0 : beam_h - 3;   // plate rebate: on top for the top frame, on the inside face for the base
  difference() {
    union() {
      chamfered_bar(beam_h, base) translate([0, y0]) front_round_2d([W, d, beam_h], back = !front);
      // a key under each corner fills the post's drop-in pocket: it pushes nut A home and holds it
      for (p = corner_pts) if (abs(p[1] - (front ? front_y : rear_y + post_d)) < cb) let(s = p[0] < W / 2 ? 1 : -1)
        if (nut_shape == "hex")   // hex 9.7 AF, its tip cut back 0.2 mm short of the nut's corner
          translate([p[0], p[1], -(wall + nut_t - 0.3)]) linear_extrude(wall + nut_t - 0.3 + 0.01) intersection() {
            translate([s * a_slide, 0]) rotate(90) nut_hole(0.2);
            translate([s > 0 ? a_half + 0.2 : -a_half - 0.2 - 20, -10]) square(20);
          }
        else translate([p[0] + s * nut_w - nut_w / 2 + 0.35, p[1] - nut_w / 2 + 0.35, -(wall + nut_t - 0.3)])
          cube([nut_w - 0.7, nut_w - 0.7, wall + nut_t - 0.3 + 0.01]);
    }
    for (p = corner_pts) if (abs(p[1] - (front ? front_y : rear_y + post_d) ) < cb) {
      translate([p[0], p[1], -1]) cylinder(d = bolt_hole, h = beam_h + 2);
      translate([p[0], p[1], flange]) cylinder(d = head_d, h = beam_h);
      translate([p[0], p[1], beam_h - 0.6]) cylinder(d1 = head_d, d2 = head_d + 0.8, h = 0.61, $fn = 48);  // chamfered mouth: elephant-foot relief (it prints on the bed)
    }
    translate([post_w - 3, front ? front_y + cb - 3 : rear_y + post_d - cb - 0.01, rz - (base ? 1 : 0)]) cube([inner_w + 6, 3.01, 4]);
    for (x = [peg[0], W - peg[0]]) translate([x, front ? front_y + peg[1] : rear_y + post_d - peg[1], -1])
      cylinder(d = 5.5, h = 3.5, $fn = 24);   // peg sockets (0.25 mm a side: room for shrink over the beam length)
    if (!base && front && front_text != "" && detail)   // engraved name on the top frame
      translate([W / 2, 0.79, beam_h / 2]) rotate([90, 0, 0]) linear_extrude(0.8)
        text(front_text, size = 6, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
    // finger groove in the front of the base, to pull the rack out of a shelf or cubby
    if (base && front) intersection() {   // its roof slopes 45 degrees in to the back: no flat overhang in print
      translate([W / 2 - 55, -1, beam_h / 2 + 4.5]) rotate([-90, 0, 0]) linear_extrude(6) rrect([110, 9], 4.49);
      translate([W / 2 - 56, 0, 0]) rotate([90, 0, 90]) linear_extrude(112) polygon([[-2, beam_h / 2 + 2], [0, beam_h / 2], [5, beam_h / 2 + 5], [5, beam_h + 3], [-2, beam_h + 3]]);
    }

  }
}

// Side beam: a plain bar between the post extensions. At each end a window in the inner face
// (hidden inside the cabinet) leaves a 3 mm floor for screw B into the extension.
module side_beam(x, grip = true, base = false) {
  y0 = front_y + post_d + gap;
  y1 = rear_y - gap;
  rz = base ? 0 : beam_h - 3;
  left = x < W / 2;
  inner = left ? post_w - 3 : 0;          // plate rebate edge, x within the beam
  difference() {
    chamfered_bar(beam_h, base) translate([x, y0]) square([post_w, y1 - y0]);
    translate([x + inner, y0 - 1, rz - (base ? 1 : 0)]) cube([3.01, y1 - y0 + 2, 4]);
    for (end = [0, 1]) {
      yf = end == 0 ? y0 : y1;            // the end face against the extension
      dirn = end == 0 ? 1 : -1;
      // window for the screw head, open on the inner face
      // (30 long: the short leg of a 4 mm hex key is 25 mm)
      translate([left ? x + 9 : x - 1, end == 0 ? yf + flange : yf - flange - 30, sb_floor]) cube([post_w - 9 + 1, 30, beam_h - 1.2 - sb_floor]);
      // B hole through the 3 mm floor
      translate([left ? x + b_x : x + post_w - b_x, yf - dirn, b_z]) rotate([end == 0 ? -90 : 90, 0, 0]) cylinder(d = bolt_hole, h = flange + 2);
    }
    // finger grip, 8 mm deep: enough to lift the loaded rack by the top frame (it prints facing up)
    if (grip) translate([left ? x - 1 : x + post_w - 8, (y0 + y1) / 2, beam_h / 2]) hull()
      for (dy = [-31, 31]) translate([0, dy, 0]) rotate([0, 90, 0]) cylinder(d = 8, h = 9, $fn = 32);
    if (grip) hull() for (dy = [-31, 31])   // 1 mm chamfered mouth: the edge the hands carry the rack by
      translate([left ? x - 0.01 : x + post_w + 0.01, (y0 + y1) / 2 + dy, beam_h / 2]) rotate([0, left ? 90 : -90, 0]) cylinder(d1 = 10, d2 = 8, h = 1.01, $fn = 32);
  }
}

module frame_end(grip = true, base = false) {
  for (y = [front_y, rear_y]) cross_beam(y, base);
  for (x = [0, W - post_w]) side_beam(x, grip, base);
}

// Top/base plate: rests in the 3 mm rebates of the four beams. The top can carry a logo
// medallion: a solid pill with a raised rim and raised text (print the last 0.6 mm in the
// frame colour for a two-tone logo). top_logo() is the raised part, kept separate so the
// preview can colour it.
top_size = [plate_in[0] + 6, plate_in[1] + 6];
pill = medallion == "circle" ? [logo_size + 16, logo_size + 16] : [logo_size + 22, 22];
pill_at = [(top_size[0] - pill[0]) / 2, (top_size[1] - pill[1]) / 2];

module top_plate_body(style = top_style) {
  t = 3;
  keep = style == "honeycomb" ? [] : [[pill_at[0] - 2, pill_at[1] - 2, pill_at[0] + pill[0] + 2, pill_at[1] + pill[1] + 2]];
  if (style == "minimal") difference() {  // solid, two louvre banks either side of a raised logo
    linear_extrude(t) rrect(top_size, corner_r);
    if (detail) {   // two louvre banks either side of the logo (the logo itself is raised, see top_logo)
      lw = logo_size * 0.7 + 24;
      for (x = [14, (top_size[0] + lw) / 2]) translate([x, 24, 0]) hex_field([(top_size[0] - lw) / 2 - 14, top_size[1] - 48], t, 4, $vents = "full");
    }
  }
  else if (style == "logo") difference() {   // dimpled field all over (no ventilation), logo pill in the middle
    linear_extrude(t) rrect(top_size, 3);
    if (detail) translate([14, 14, 0]) hex_field(top_size - [28, 28], t, 14, [for (k = keep) k - [14, 14, 14, 14]], $vents = "solid_dimples");
  }
  else vent_panel(top_size, t, 14, 3, 14, keep, $vents = pattern == "flute" ? "full" : top_vents);   // flutes: one even field
}

module top_logo(style = top_style) if (style == "minimal" && detail) {
  translate([top_size[0] / 2, top_size[1] / 2, 3]) linear_extrude(0.8) resize([logo_size * 0.7, 0], auto = true) logo2d();
} else if (style != "honeycomb" && detail) translate([0, 0, 3]) {
  pr = medallion == "circle" ? pill[0] / 2 - 0.01 : medallion == "rounded" ? 4 : 10;
  if (medallion != "none") translate(pill_at) linear_extrude(0.6) difference() { rrect(pill, pr); offset(-1.4) rrect(pill, pr); }
  translate([top_size[0] / 2, top_size[1] / 2]) linear_extrude(0.6) logo2d();
}

module top_plate(style = top_style) { top_plate_body(style); top_logo(style); }

// Cap over a corner screw: press-fits into the counterbore, flush with the top of the frame.
// Printed as it comes out (top face on the bed, for the smoothest face); 0.4 mm lead-in at the bottom.
// A slip fit (0.1 mm a side) held by three 0.15 mm ribs, so it pries out with a knife tip to
// re-tighten the corner; its top flares into the counterbore's chamfered mouth and sits flush.
cap_h = beam_h - flange - 3.6;
module cap() let(d = head_d - 0.2) {
  cylinder(d1 = d - 0.8, d2 = d, h = 0.4 + 0.01, $fn = 48);
  translate([0, 0, 0.4]) cylinder(d = d, h = cap_h - 1, $fn = 48);
  translate([0, 0, cap_h - 0.6]) cylinder(d1 = d, d2 = head_d + 0.8 - 0.2, h = 0.6, $fn = 48);
  for (a = [0, 120, 240]) rotate(a) translate([d / 2 - 0.3, -0.4, 1]) cube([0.45, 0.8, cap_h - 2.2]);
}
module caps_placed() if (caps) for (p = corner_pts) translate([p[0], p[1], H + flange + 3.6]) cap();

module base_plate() vent_panel([plate_in[0] + 6, plate_in[1] + 6], 3, 14, 2, 14);

// --- side panels -----------------------------------------------------------
module side_panel(n = seg_max, idx = 0) {  // flat, outer face at z = 0, magnet face at z = side_t
  size = [side_len, n * u - 2 * gap];
  rim = pick(18, 18, 30);                          // solid rim: stiffer stiles, more racking stiffness
  band = [size[0] - 2 * rim, min(56, size[1] * 0.36)];
  vented = side_vents == "all" || (side_vents == "lower" && idx == 0);
  difference() {
    union() {   // outer face (z = 0) chamfered in 0.2 mm steps like the plates (bz_face)
      for (i = [0 : ceil(bz_c / 0.2) - 1]) translate([0, 0, i * 0.2]) linear_extrude(0.201) offset(delta = -bz_inset((i + 0.5) * 0.2)) rrect(size, bz_corner);
      translate([0, 0, ceil(bz_c / 0.2) * 0.2]) linear_extrude(side_t - ceil(bz_c / 0.2) * 0.2) rrect(size, bz_corner);
    }
    by = (size[1] - band[1]) / 2;   // vent band centred on the panel
    if (detail && pattern == "flute") translate([rim, 0, side_t]) mirror([0, 0, 1])   // fluted: the whole panel, slots in the band
      hex_field([band[0], size[1]], side_t, 4, [], 10, $flute_open = vented ? [by, by + band[1]] : [0, 0], $vents = "full");
    else if (detail && vented) translate([rim, by, side_t]) mirror([0, 0, 1]) hex_field(band, side_t, band[1] / 2);
    if (vented) translate([rim, by, 0]) retainer_holes(band, 0, side_t);
    // fingernail relief at the seam between pieces (top edge of the lowest piece, bottom edge of the
    // others): a 45 degree chamfer on the outer face, no hole through the panel
    translate([size[0] / 2, idx == 0 ? size[1] : 0, 0]) rotate([45, 0, 0]) cube([36, 2.4, 2.4], center = true);
    for (y = [side_overlap / 2 - 0.2, size[0] - side_overlap / 2 + 0.2], z = [min(40, n * u / 4), n * u - min(40, n * u / 4)]) {   // match post_piece
      translate([y, z - gap, side_t - magnet_h + 0.01]) cylinder(d = magnet_d, h = magnet_h);
    }
  }
}

// --- gear ----------------------------------------------------------------------
// Each device gets a faceplate sized to it (1U or more) and a pair of full-depth RAILS that
// run from the front post to the rear post, screwed at both ends into the posts' bay faces.
// The rails carry the device (wide devices sit on the rail flanges, narrow ones on a drop-in
// shelf) and every rail pair is a rung that stiffens the frame front to back. The frame always
// has at least two rail pairs (kit_rails), even with nothing installed.
function dev_u(d) = max(1, ceil((d[2] + pc_lift + 4) / u));
function dev_wide(d) = d[0] >= inner_w - 20;
// Device bottom above its first U: centred in its U span (never below the rails / shelf)
function dev_floor(d) = max(dev_wide(d) ? pc_lift : pc_lift + tray_t, (dev_u(d) * u - d[2]) / 2);
function dev_rest(d) = dev_wide(d) ? dev_floor(d) : dev_floor(d) - tray_t;  // top of the rail flanges
// Window widths snap to three classes so mixed faceplates read as one family
function win_w(d) = let(full = plate_w - 2 * (hole_x - px) - 20 - (nameplates ? 78 : 0),
                        c = [for (f = [1, 2 / 3, 1 / 3]) if (full * f <= d[0] - 6 + 3) full * f])  // 3 mm tolerance
                    min(len(c) > 0 ? c[0] : d[0] - 6, d[0] - 6);

// A device faceplate in 1U pieces (piece = one of them; all by default): every plate prints
// on the diagonal, so none is taller than 1U. The pieces meet with the usual 0.8 mm EIA gap.
module device_front(name, piece) {
  n = dev_u(device(name));
  for (k = is_undef(piece) ? [0 : n - 1] : [piece]) difference() {
    intersection() {
      device_front_whole(name);
      translate([-1, -50, k * u + z0]) cube([W + 2, 100, panel_h]);
    }
    for (z = [k * u + z0, k * u + z0 + panel_h]) plate_edge(z);
  }
}
module plate_edge(z) translate([px - 1, -0.01, z]) rotate([0, 90, 0]) linear_extrude(plate_w + 2) polygon([[-0.8, 0], [0.8, 0], [0, 0.8]]);

function dev_bezel(d) = front_style == "bezel" && dev_u(d) == 1;
module device_front_whole(name) if (dev_bezel(device(name))) bezel_plate(device(name)); else window_front(name);

module window_front(name) {
  d = device(name);
  n = dev_u(d);
  h = n * u - 0.8;
  np = nameplates ? 78 : 0;                                 // room for nameplate + LED
  win = [win_w(d), d[2] - 2];
  wx = W / 2 - (win[0] + np) / 2 + (window_align == "right" ? np : 0);
  wz = dev_floor(d) + 1;
  nx = window_align == "right" ? wx - np + 4 : wx + win[0] + 6;  // nameplate pocket x
  assert(d[0] + 2 < inner_w, str(name, " (", d[0], " mm) is too wide for the ", inner_w, " mm opening"));
  assert(plate_t + gap + d[1] + 8 <= rack_d - post_d / 2, str(name, " is too deep for the rack"));
  difference() {
    union() {
      translate([px, plate_t, z0]) rotate([90, 0, 0]) linear_extrude(plate_t) rrect([plate_w, h], plate_r);
      for (z = [z0, z0 + h - 2]) translate([post_w + 0.5, plate_t, z]) cube([inner_w - 1, 8, 2]); // ribs
    }
    if (window_style == "grill" && detail) translate([wx, plate_t, wz]) rotate([90, 0, 0])
      hex_field(win, plate_t, 3, $vents = "full", $hex_d = 7);
    else {
      translate([wx, plate_t + 1, wz]) rotate([90, 0, 0]) linear_extrude(plate_t + 2) rrect(win, 3);
      translate([wx, plate_t - 1.6 + 0.01, wz]) rotate([90, 0, 0]) translate(win / 2)
        linear_extrude(1.61, scale = [(win[0] + 2.4) / win[0], (win[1] + 2.4) / win[1]]) translate(-win / 2) rrect(win, 3);
    }
    if (nameplates) {                                                  // pocket for nameplate.scad + LED lens
      translate([nx, -1, wz + win[1] / 2 - 7.15]) cube([55.3, 1.6 + 1, 14.3]);
      translate([nx + 5, -1, wz + win[1] / 2 - 4]) cube([45.3, plate_t + 2, 8]);  // push-out slot
      translate([nx + 63, -1, wz + win[1] / 2]) rotate([-90, 0, 0]) cylinder(d = 5, h = plate_t + 2);
    }
    for (k = [0 : n - 1], x = ear_x, z = face_z) translate([x, -1, k * u + z]) rotate([-90, 0, 0]) {
      cylinder(d = bolt_hole, h = plate_t + 2);
      translate([0, 0, 0.99]) cylinder(d1 = bolt_hole + 1.2, d2 = bolt_hole, h = 0.6);   // 0.6 mm countersink highlight
    }
    for (z = [z0, z0 + h]) translate([px - 1, -0.01, z]) rotate([0, 90, 0]) linear_extrude(plate_w + 2) polygon([[-0.8, 0], [0.8, 0], [0, 0.8]]);
    led_groove();
  }
}

flange_x = 44;         // how far the rail flanges reach into the opening (x)
// Rails, in rack coordinates for rack U i (0 = bottom). rest = top of the flange; stop_y = a
// stop behind wide devices (or undef). Left rail; the right one is mirrored.
rail_y0 = front_y + post_d + gap;   // bay face of the front post (+ gap)
rail_y1 = rear_y - gap;             // bay face of the rear post (- gap)
web_x = hole_x - head_d / 2 - 0.5 - 2.4;  // web outer face: the web clears the screw heads (the rail prints on it)
rail_t = 2.4;                       // rail wall
rail_h = 18;                        // rail web height

module rail(i, rest = pc_lift, stop_y = undef, shelf = false, dev_w = undef, tie = false) {
  zb = i * u;
  L = rail_y1 - rail_y0;
  difference() {
    union() {
      // a slim L: the load is ~1.25 kg, the stiffness comes from the bolted ends
      translate([web_x, rail_y0, zb + rest - rail_t]) cube([rail_t, L, rail_h]);           // web (outside the opening)
      // flange the device rests on, stopping short of the end plates so the screw heads clear it
      if (!tie) translate([web_x, rail_y0 + flange + 4.5, zb + rest - rail_t]) cube([flange_x - web_x, L - 2 * (flange + 4.5), rail_t]);
      // guide lip beside a wide device: it can't slide off the flange sideways
      if (!is_undef(dev_w)) translate([W / 2 - dev_w / 2 - 2, rail_y0 + flange + 4.5, zb + rest - 0.01]) {
        cube([1.5, L - 2 * (flange + 4.5), 3]);
        rotate([-90, 0, 0]) linear_extrude(L - 2 * (flange + 4.5)) polygon([[0.01, 0], [0.01, -3], [-3, 0]]);   // 45 degree wedge on its outer side: no overhang in print
      }
      // locating pins for a drop-in tray
      if (shelf) for (p = tray_pins) if (p[0] < W / 2) translate([p[0], p[1], zb + rest - 0.01]) linear_extrude(2.2) tray_pin2d();
      // end plates: the screw goes through, its head sits on the inside face (hex key straight in)
      ph = max(rest - rail_t + rail_h, rail_z + head_d / 2 + 2) - z0;
      for (y = [rail_y0, rail_y1 - flange]) translate([web_x, y, zb + z0]) cube([post_w - web_x, flange, ph]);
      translate([web_x, rail_y0, zb + z0]) cube([rail_t, L, rest - rail_t - z0 + 0.01]);   // web down to the end plates' foot
      if (!is_undef(stop_y)) translate([web_x + rail_t - 0.01, stop_y, zb + rest - 0.01]) cube([flange_x - web_x - rail_t, 3, 10]);   // stop behind the device, down to the web
    }
    // one screw per end through the end plate into the post's back cassette
    for (end = [0, 1]) translate([hole_x, (end == 0 ? rail_y0 : rail_y1) - 1, zb + rail_z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = 2);
    for (y = [rail_y0 - 1, rail_y1 - flange - 1]) translate([hole_x, y, zb + rail_z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = flange + 2);
  }
}
// A block with all edges chamfered by c.
module chamfer_block(size, c) hull() {
  translate([c, c, 0]) cube([size[0] - 2 * c, size[1] - 2 * c, size[2]]);
  translate([c, 0, c]) cube([size[0] - 2 * c, size[1], size[2] - 2 * c]);
  translate([0, c, c]) cube([size[0], size[1] - 2 * c, size[2] - 2 * c]);
}
module rail_pair(i, rest = pc_lift, stop_y = undef, shelf = false, dev_w = undef, tie = false) {
  rail(i, rest, stop_y, shelf, dev_w, tie);
  translate([W, 0, 0]) mirror([1, 0, 0]) rail(i, rest, stop_y, shelf, dev_w, tie);
}

// Drop-in shelf for narrow devices: rests on the rail flanges, two pins per side locate it.
module device_shelf(name, i = 0, bay, cradle = false) {
  d = device(name);
  zb = i * u + dev_rest(d);
  gx = [(W - d[0]) / 2 - 3.5, (W + d[0]) / 2 + 0.5];
  translate([0, 0, zb]) {
    bay = is_undef(bay) ? len([for (b = brick_bays) if (b == name) 1]) > 0 : bay;
    dy = plate_t + gap + d[1];                 // back of the device
    by = dy + 4 + 25;                          // brick bay (if any)
    cx = post_w + 4;                           // controller cradle: beside the bay, clear of the rail flange's pins
    tray_floor(concat([for (x = gx) [x, rail_y0, x + 3, dy + 4]], [[gx[0], dy + 1, gx[1] + 3, dy + 4]],
      bay ? [for (y = [by - 2.4, by + brick[1] + 1]) [W / 2 - (brick[0] + 1) / 2, y, W / 2 + (brick[0] + 1) / 2, y + 2.4]] : [],
      cradle ? [[cx, by, cx + esp_board[0] + 4, by + esp_board[1] + 4]] : []));
    if (cradle) translate([cx, by, 0]) esp_cradle();
    for (x = gx) fin_y([x, rail_y0, 0], dy + 4 - rail_y0, 8, 3);    // guides, 0.5 mm clearance
    fin_x([gx[0], dy + 1, 0], gx[1] - gx[0] + 3, 8, 3);             // stop behind the device
    // brick bay behind the device (25 mm for its cables first): a crosswise pocket, open at the
    // ends for the brick's cords
    if (bay) let(bw = brick[0] + 1, bx = W / 2 - bw / 2) {
      assert(by + brick[1] + 1 + 2.4 <= rail_y1, str("no room for a power brick behind the ", name));
      for (y = [by - 2.4, by + brick[1] + 1]) fin_x([bx, y, 0], bw, 10, 2.4, 4);
    }
  }
}

// A device at rack U i: faceplate, rails (+ shelf for narrow devices).
// --- open bezel front (1U devices) -------------------------------------------------------
// Black plate: a slim frame round the whole device front (vents, ports and power button open),
// a white light bar pressed in from the back over the status strip, and a white name tag in a
// front pocket with the hostname cut through as stencil letters (the black floor is the text).
// Three single-colour prints. The face edges are rounded (1.5 mm, printed as 0.1 mm terraces).
// Drop-in strip carrier: one hooked tab per U drops into a window in a slot in the inner face of
// the front-left post (cut only when led_strip is on) and slides down sc_travel to lock; the
// strip slides into a channel on its front edge, the LEDs looking out between two lips. Nothing
// glued or taped. The slot stays clear of the corner nut pockets and the splice tongue.
strip_w = 4; strip_t = 1.1;           // front-facing 2020 strip: tape width, height with the LEDs
sc_w = strip_w + 1.5;                 // carrier width beside the post (0.6 walls, 0.15 play each side)
sc_d = 17;                            // carrier depth along the post
sc_tab = 4; sc_travel = sc_tab + 0.6; // tab length; how far it drops to lock (the carrier is that much short at the top)
led_skin = 0.8;                       // light bar in front of the LEDs: white over them
lb_x = post_w + 0.6 + (strip_w + 0.3) / 2;   // light bar right over the strip
lb_w = 3.0; lb_z = [3.6, 40.9];       // light bar slot, 3.2 mm clear of the plate seams
lb_tab = [1.6, plate_t - led_skin - 0.2];                  // end tabs behind the skin: stop the bar and the light at the seams
tag = [48, 10]; tag_at = [2, 1];      // name tag area, device-local (lower left: no ports there on HP Minis)
tag_pocket = [44, 8]; tag_t = 1.6;
tag_size = 5.6; tag_pitch = 4.4; tag_bridge = 0.8;   // fixed pitch: each stencil bridge sits on its character
tag_counters = "04689abdegopqABDOPQR&";
bz_c = 0.8; bz_corner = 3;           // face edge: a 45 degree chamfer (prints clean against the bed, hides elephant foot)

module status_strip() if (led_strip) translate([post_w + 0.75, front_y + 0.05, 0]) cube([strip_w, 1.3, rack_u * u]);
// the key: 45 degree flanks, so neither the key nor the post's slot needs supports; the faceplates
// in front stop it sliding out forward. Post coordinates: x from the inner face, y from the front face.
module sc_key2d() polygon([[0.3, 11], [0.3, 15], [-1.8, 16.8], [-1.8, 12.8]]);
// the slot mouth is on the face the post prints on: a 0.4 mm chamfer keeps first-layer squish out of it
module sc_slot2d() { offset(delta = 0.15) sc_key2d(); translate([-0.5, 10.85]) square([1.5, 4.3]); polygon([[0.01, 10.45], [0.01, 15.55], [-0.4, 15.15], [-0.4, 10.85]]); }
module sc_window2d() translate([-1.95, 10.85]) square([2.95, 5.3]);
sc_lock_z = 16;                       // each tab's locked position above its U's floor (post coordinates)
module sc_profile() difference() {
  union() { translate([0, 0.1]) square([sc_w, 2.9]); translate([0, 0.1]) square([1.6, sc_d - 0.1]); }
  translate([0.6, 0.9]) square([strip_w + 0.3, 0.6]);    // tape slot (0.8 mm lips in front of it)
  translate([1.2, -1]) square([sc_w - 2.4, 1.95]);         // window between the lips
}
// carrier for one post piece (0.2 mm short at each end: pieces butt at the splices)
module strip_carrier(n) translate([0, front_y, 0.2]) {
  linear_extrude(n * u - 0.4 - sc_travel) sc_profile();
  for (k = [0 : n - 1]) translate([0, 0, k * u + sc_lock_z - 0.2]) linear_extrude(sc_tab) sc_key2d();
}
// the post's side of it: the undercut slot over all the tab positions, with a straight-in window above each
module sc_slot(n) translate([post_w, 0, 0]) {
  translate([0, 0, sc_lock_z]) linear_extrude((n - 1) * u + sc_tab + sc_travel + 0.6) sc_slot2d();   // the first tab rests on the slot floor
  for (k = [0 : n - 1]) translate([0, 0, k * u + sc_lock_z + sc_tab + 0.3]) linear_extrude(sc_travel) sc_window2d();
}
module strip_carriers() if (led_strip) for (i = [0 : n_seg - 1]) translate([post_w, 0, seg_start[i] * u]) strip_carrier(segs[i]);
// keep-out round the strip and its carrier behind the plates: notches any rib that would reach it
module led_groove() if (led_strip) translate([post_w - 0.01, plate_t, -100]) cube([sc_w + 0.5, front_y - plate_t + sc_d + 0.5, H + 300]);

function bz_tag(d) = nameplates && dev_wide(d);   // narrow devices (a switch) have ports where the tag would go
function bz_win(d) = [d[0] - 2, d[2] - 2];
function bz_win_p(d) = [W / 2 - d[0] / 2 + 1, dev_floor(d) + 1];
function bz_pk(d) = [W / 2 - d[0] / 2 + tag_at[0] + (tag[0] - tag_pocket[0]) / 2, dev_floor(d) + tag_at[1] + (tag[1] - tag_pocket[1]) / 2];
function bz_inset(t) = max(0, bz_c - t);
// the plate face: chamfer steps one 0.2 mm layer each, then the full profile
module bz_face(t) { n = ceil(bz_c / 0.2); for (i = [0 : n - 1]) bz_slab(i * 0.2, 0.201) offset(delta = -bz_inset((i + 0.5) * 0.2)) children(); bz_slab(n * 0.2, t - n * 0.2) children(); }
function bz_has(s, c) = len([for (k = s) if (k == c) 1]) > 0;
module bz_slab(d, t) translate([0, d + t, 0]) rotate([90, 0, 0]) linear_extrude(t) children();
module bz_profile(d) let(tx = W / 2 - d[0] / 2 + tag_at[0], tz = dev_floor(d) + tag_at[1]) offset(r = -2) offset(delta = 2) difference() {
  translate([px, z0]) rrect([plate_w, panel_h], bz_corner);
  difference() { translate(bz_win_p(d)) rrect(bz_win(d), bz_corner); if (bz_tag(d)) translate([tx - 10, tz - 10]) rrect([tag[0] + 10, tag[1] + 10], bz_corner); }
  for (x = ear_x, z = face_z) translate([x, z]) circle(d = bolt_hole, $fn = 40);
}
module lb2d(grow = 0, tab = false) hull() for (z = tab ? [lb_z[0] - lb_tab[0], lb_z[1] + lb_tab[0]] : lb_z) translate([lb_x, z]) circle(d = lb_w + 2 * grow, $fn = 24);

module bezel_plate(d) {
  fz = dev_floor(d);
  difference() {
    union() {
      bz_face(plate_t) bz_profile(d);
      // ribs behind the bars above and below the device
      translate([post_w + 0.5, plate_t - 0.01, z0]) cube([inner_w - 1, 8, fz - 0.6 - z0]);
      translate([post_w + 0.5, plate_t - 0.01, fz + d[2] + 0.6]) cube([inner_w - 1, 8, z0 + panel_h - (fz + d[2] + 0.6)]);
    }
    if (led_strip) { bz_slab(-1, plate_t + 2) lb2d(); bz_slab(-1, 1.2) lb2d(0.2); bz_slab(led_skin, plate_t) lb2d(0.15, true); }   // light bar slot, pocket for its tabs
    led_groove();
    if (bz_tag(d)) {
      bz_slab(-1, 1 + tag_t) translate(bz_pk(d)) rrect(tag_pocket, 1.5);                // name tag pocket
      bz_slab(-1, 1.2) translate(bz_pk(d) - [0.2, 0.2]) rrect(tag_pocket + [0.4, 0.4], 1.7);      // 0.2 mm relief at the face: elephant foot
      translate([bz_pk(d)[0] + tag_pocket[0] - 4, -1, bz_pk(d)[1] + tag_pocket[1] / 2]) rotate([-90, 0, 0]) cylinder(d = 2.5, h = 10, $fn = 16); // push-out hole
    }
    for (x = ear_x, z = face_z) translate([x, -1, z]) rotate([-90, 0, 0]) {
      cylinder(d = bolt_hole, h = plate_t + 2);
      translate([0, 0, 0.99]) cylinder(d1 = bolt_hole + 1.2, d2 = bolt_hole, h = 0.6);
    }
  }
}
// white light bar, in place (face flush at y = 0): a solid light pipe the full plate depth, so
// the LEDs light it evenly; the end tabs stop it at the seams and the strip carrier traps it
module light_bar() { bz_slab(0, plate_t - 0.2) lb2d(-insert_fit); bz_slab(led_skin, lb_tab[1]) lb2d(-insert_fit, true); }
// white name tag for a device's plate, in place; the hostname is cut through as stencil letters
module tag_stencil2d(name) let(n = len(name), x0 = tag_pocket[0] / 2 - (n - 1) * tag_pitch / 2) for (i = [0 : n - 1]) difference() {
  translate([x0 + i * tag_pitch, tag_pocket[1] / 2]) text(name[i], size = tag_size, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
  if (bz_has(tag_counters, name[i])) translate([x0 + i * tag_pitch - tag_bridge / 2, -1]) square([tag_bridge, tag_pocket[1] + 2]);
}
module name_tag(d, name) difference() {
  bz_slab(0, tag_t) translate(bz_pk(d)) offset(delta = -insert_fit) rrect(tag_pocket, 1.5);
  if (name != "") bz_slab(-1, tag_t + 2) translate(bz_pk(d)) tag_stencil2d(name);
}
// Keystone patch panel, 1U: 8 standard keystone jacks (14.7 x 16.2 cutouts, 19 mm pitch), the
// plate thinned to ks_t round each cutout so the jacks clip in. Same rounded face as the bezels.
ks_n = keystone_ports; ks_cut = [14.7, 16.2]; ks_pitch = 19; ks_t = 2.0;
ks_gap = 8;                           // extra gap between the two groups of four (like the switch's ports)
function ks_m() = is_undef($ks) ? ks_n : $ks;   // jacks on this panel (a row can set its own)
function ks_x(k) = let(n = ks_m()) W / 2 + (k - (n - 1) / 2) * ks_pitch + (n >= 8 ? (k < n / 2 ? -1 : 1) * ks_gap / 2 : 0);
module keystone_panel() {
  zc = z0 + panel_h / 2;
  module prof() difference() {
    translate([px, z0]) rrect([plate_w, panel_h], bz_corner);
    for (x = ear_x, z = face_z) translate([x, z]) circle(d = bolt_hole, $fn = 40);
  }
  difference() {
    union() {
      bz_face(plate_t) prof();
    }
    for (k = [0 : ks_m() - 1]) let(x = ks_x(k)) {
      translate([x - ks_cut[0] / 2, -1, zc - ks_cut[1] / 2]) cube([ks_cut[0], plate_t + 2, ks_cut[1]]);
      bz_slab(-0.01, 0.51) translate([x, zc]) offset(delta = 0.5) square(ks_cut, center = true);   // 0.5 mm entry chamfer (stepped)
      translate([x - ks_pitch / 2 + 0.6, ks_t, zc - ks_cut[1] / 2 - 3]) cube([ks_pitch - 1.2, plate_t, ks_cut[1] + 6]);   // thinned to ks_t for the clips
    }
    if (led_strip) { bz_slab(-1, plate_t + 2) lb2d(); bz_slab(-1, 1.2) lb2d(0.2); bz_slab(led_skin, plate_t) lb2d(0.15, true); }   // light bar: the column runs through every U
    led_groove();
    for (x = ear_x, z = face_z) translate([x, -1, z]) rotate([-90, 0, 0]) {
      cylinder(d = bolt_hole, h = plate_t + 2);
      translate([0, 0, 0.99]) cylinder(d1 = bolt_hole + 1.2, d2 = bolt_hole, h = 0.6);
    }
  }
}
assert(ks_n * ks_pitch <= inner_w - 2, "keystone panel: too many jacks for the opening");

// Brick caddy, on a rail pair in a keystone row: a vented tray holding caddy_bricks power bricks
// lengthwise between dividers (cords out of both open ends), behind the keystone jacks, and a
// cradle for the ESP32 at the back. Drops onto the rails' shelf pins like a device shelf.
// Tray floor on a rail pair: a rounded plate, solid over the rails (with the locating pins), open
// in the rack's own vent pattern in between: light, airy, and it matches the panels.
tray_hex = 9;                         // vent cell size in the tray floors
// locating pins: on the rail flanges, teardrop-shaped (they print sideways on the rail); blind
// sockets in the tray's underside
module tray_pin2d(g = 0) offset(delta = g) hull() { circle(d = 3.8, $fn = 24); translate([-1.9 * sqrt(2), 0]) square(0.01, center = true); }
tray_pins = [for (x = [30, W - 30], y = [rail_y0 + 20, rail_y1 - 20]) [x, y]];
// keep: [x0, y0, x1, y1] boxes in rack coordinates (the fins) where the floor stays solid
module tray_floor(keep = []) {
  f0 = [post_w + 12.5, rail_y0 + 8];
  difference() {
    translate([post_w + 0.5, rail_y0, 0]) linear_extrude(tray_t) rrect([inner_w - 1, rail_y1 - rail_y0], 4);
    if (detail) translate([f0[0], f0[1], 0]) hex_field([inner_w - 25, rail_y1 - rail_y0 - 16], tray_t, 4, [for (k = keep) [k[0] - f0[0], k[1] - f0[1], k[2] - f0[0], k[3] - f0[1]]], $vents = "full", $hex_d = tray_hex);
    for (p = tray_pins) translate([p[0], p[1], -0.01]) mirror([p[0] > W / 2 ? 1 : 0, 0, 0]) linear_extrude(2.4) tray_pin2d(0.25);   // pin sockets
  }
}
// Low wall with rounded top corners, profile l x h, t thick; dip lowers the middle of the top in
// a shallow arc (finger room). fin_y runs front to back from pos, fin_x across.
module fin2d(l, h, dip = 0) difference() {
  hull() { square([l, 1]); for (y = [1.2, l - 1.2]) translate([y, h - 1.2]) circle(r = 1.2, $fn = 16); }
  if (dip > 0) let(R = 0.75 * l) translate([l / 2, h - dip + R]) circle(r = R, $fn = 160);
}
module fin_y(pos, l, h, t, dip = 0) translate(pos) rotate([90, 0, 90]) linear_extrude(t) fin2d(l, h, dip);
module fin_x(pos, l, h, t, dip = 0) translate(pos + [0, t, 0]) rotate([90, 0, 0]) linear_extrude(t) fin2d(l, h, dip);
module brick_caddy(i = 0, n = caddy_bricks, cradle = true) {
  bw = brick[1] + 1; dt = 2.4;
  tw = n * bw + (n + 1) * dt;
  ey = rail_y1 - esp_board[1] - 5;              // ESP32 cradle at the back
  by = ey - 2 - (brick[0] + 1);                 // bricks in front of it
  assert(by >= rail_y0 + 25, "brick caddy: no room behind the keystone jacks");
  assert(tw <= inner_w - 4, str("brick caddy: ", n, " bricks don't fit the opening (max ", floor((inner_w - 6.4) / (brick[1] + 3.4)), ")"));
  translate([0, 0, i * u + pc_lift]) {
    dx = [for (k = [0 : n]) W / 2 - tw / 2 + k * (bw + dt)];
    tray_floor(concat(n > 0 ? [for (x = dx) [x, by, x + dt, by + brick[0] + 1]] : [], cradle ? [[W / 2 - esp_board[0] / 2 - 2, ey, W / 2 + esp_board[0] / 2 + 2, ey + esp_board[1] + 4]] : []));
    if (n > 0) for (x = dx) fin_y([x, by, 0], brick[0] + 1, 14, dt, 6);  // dividers
    if (cradle) translate([W / 2 - esp_board[0] / 2 - 2, ey, 0]) esp_cradle();
  }
}
// controller cradle: low rounded walls, open on the left end for the USB lead (stands on a tray floor)
module esp_cradle() difference() {
  linear_extrude(tray_t + 3.6) rrect([esp_board[0] + 4, esp_board[1] + 4], 2);
  translate([1.75, 1.75, tray_t - 0.01]) linear_extrude(6) rrect([esp_board[0] + 0.5, esp_board[1] + 0.5], 0.5);   // 0.25 mm play round the board
  if (esp_board[0] > 16 && esp_board[1] > 16) translate([8, 8, -1]) cube([esp_board[0] - 12, esp_board[1] - 12, 4]);   // open floor under the board
  translate([-1, 2 + esp_board[1] / 2 - 6, tray_t - 0.01]) cube([4, 12, 6]);
}

// Cable clip: screws into a rear rack hole (its 3 mm foot is the flange, the nut is in the
// cassette) and holds a vertical bundle of clip_bundle mm. Printed lying on its foot.
module cable_clip() {
  r = clip_bundle / 2 + 2;
  difference() {
    union() {
      linear_extrude(flange) rrect([16, 14], 3);
      translate([16 + r - 2, 7, 0]) cylinder(r = r, h = 10);
      translate([12, 7 - 2, 0]) cube([r, 4, 10]);
    }
    translate([8, 7, -1]) cylinder(d = bolt_hole, h = flange + 2);
    translate([16 + r - 2, 7, -1]) cylinder(d = clip_bundle, h = 12);
    translate([16 + r - 2, 7 + clip_bundle / 2 - 3, -1]) rotate(30) cube([clip_bundle, 7, 12]);   // snap-in gap
  }
}

module device_set(name, i = 3) {
  d = device(name);
  assert(!led_strip || W / 2 - d[0] / 2 >= post_w + sc_w + 0.5, str(name, " leaves no room for the status strip carrier beside it: widen narrow_w"));
  assert(!led_strip || !dev_bezel(d) || bz_win_p(d)[0] - (lb_x + lb_w / 2) >= 1.2, str(name, ": light bar too close to the window"));
  if (is_undef($gear) || $gear == "fronts") translate([0, 0, i * u]) device_front(name);
  if (!is_undef($gear) && $gear == "inserts" && dev_bezel(d)) translate([0, 0, i * u]) { if (led_strip) light_bar(); if (bz_tag(d)) name_tag(d, is_undef($tag) ? "" : $tag); }
  if (is_undef($gear) || $gear == "rails") {
    rail_pair(i, dev_rest(d), dev_wide(d) ? plate_t + gap + d[1] + 0.5 : undef, !dev_wide(d), dev_wide(d) ? d[0] : undef);
    if (!dev_wide(d)) device_shelf(name, i);
  }
}

// Backwards-compatible name (HP Mini faceplate)
module hp_front() device_front("hp-mini");

// --- rows: what each U holds, front / middle / back -----------------------------------
// slots = [[front, middle, back], ...] bottom to top, each zone [kind, args...]:
//   front   [device, tag] | ["keystone", ports] | ["blank"] | ["none"]
//   middle  ["rails"] (wide device) | ["shelf", bay, cradle] (narrow device) | ["caddy", bricks, cradle]
//           | ["tray"] (a vented cable tray) | ["none"]
//   back    ["vent"] | ["slots"] | ["solid"] (rear covers) | ["switch"] (switch tray) | ["open"]
// A device row spans its height in U; every other row is 1U. Left empty, the rows come from
// `layout` (the older list) with the defaults below, so old configurations stay as they were.
slots = [];
function is_panel(k) = k == "blank" || k == "empty" || k == "keystone";   // layout items without a device
function item_u(it) = is_panel(it[0]) ? (len(it) > 1 ? it[1] : 1) : dev_u(device(it[0]));
function has(list, x) = len([for (v = list) if (v == x) 1]) > 0;
// the older rear options, per U
function back_legacy(k) = switch_tray && k == rack_u - 1 ? ["switch"] : rear != "cover" ? ["open"]
  : (rear_slots == "bottom" && k == 0) || (rear_slots == "pieces" && has(seg_start, k)) || (!switch_tray && k == rack_u - 1) ? ["slots"] : ["vent"];
function legacy_fm() = len(layout) == 0 ? [] : [for (i = [0 : len(layout) - 1]) let(it = layout[i], n = it[0]) for (k = [0 : (is_panel(n) ? item_u(it) : 1) - 1])
  [n == "empty" ? ["none"] : n == "blank" ? ["blank"] : n == "keystone" ? ["keystone", keystone_ports] : [n, i < len(tags) ? tags[i] : ""],
   n == "keystone" ? ["caddy", caddy_bricks, true] : is_panel(n) ? ["none"] : dev_wide(device(n)) ? ["rails"] : ["shelf", has(brick_bays, n), false]]];
function span(r) = has(["blank", "none", "keystone"], r[0][0]) ? 1 : dev_u(device(r[0][0]));
function spans(R, i) = i <= 0 ? 0 : span(R[i - 1]) + spans(R, i - 1);
fm_ = legacy_fm();
base_ = len(slots) > 0 ? slots : [for (i = [0 : max(len(fm_) - 1, 0)]) if (len(fm_) > 0) concat(fm_[i], [back_legacy(spans(fm_, i))])];
layout_u = spans(base_, len(base_));
assert(layout_u <= rack_u, str("the layout needs ", layout_u, " U but the rack has ", rack_u, ": raise rack_u"));
rows = concat(base_, fill_blanks && layout_u < rack_u ? [for (k = [layout_u : rack_u - 1]) [["blank"], ["none"], back_legacy(k)]] : []);
function row_at(i) = spans(rows, i);
function row_dev(r) = is_panel(r[0][0]) || r[0][0] == "none" ? undef : device(r[0][0]);
function row_front_u(r) = r[0][0] == "none" ? 0 : span(r);   // U of faceplate in this row
function u_back(k) = let(b = [for (i = [0 : max(len(rows) - 1, 0)]) if (len(rows) > 0 && k >= row_at(i) && k < row_at(i) + span(rows[i])) rows[i][2]]) len(b) > 0 ? b[0] : back_legacy(k);

// Rails: one pair under every row with a middle (its first U), plus the frame's own pairs either
// side of each splice (they tie the joint). Where a splice U already has a middle, that one does it;
// inside a taller device it becomes a tie: web and end plates only, outside the device.
kit_at = n_seg > 1 ? [for (j = [1 : n_seg - 1], k = [seg_start[j] - 1, seg_start[j]]) k] : [floor(rack_u / 2) - 1, floor(rack_u / 2)];
mid_us = [for (i = [0 : max(len(rows) - 1, 0)]) if (len(rows) > 0 && rows[i][1][0] != "none") row_at(i)];
inside_us = [for (i = [0 : max(len(rows) - 1, 0)]) if (len(rows) > 0 && span(rows[i]) > 1) for (k = [1 : span(rows[i]) - 1]) row_at(i) + k];
kit_us = [for (k = kit_at) if (k >= 0 && k < rack_u && !has(mid_us, k) && !has(inside_us, k)) k];
tie_us = [for (k = kit_at) if (k >= 0 && k < rack_u && has(inside_us, k)) k];
rail_us = concat(mid_us, kit_us, tie_us);
device_us = [for (i = [0 : max(len(rows) - 1, 0)]) if (len(rows) > 0 && !is_undef(row_dev(rows[i]))) row_at(i)];
logo_row = front_logo ? max([-1, for (i = [0 : max(len(base_) - 1, 0)]) if (len(base_) > 0 && rows[i][0][0] == "blank") i]) : -1;   // the topmost blank you placed (not the fill)
logo_blank = logo_row;

// Preview only: the button heads that show (faceplates in front, rear covers at the back).
module button_head() rotate([90, 0, 0]) intersection() { scale([1, 1, 3.3 / 5.25]) sphere(d = 10.5, $fn = 32); cylinder(d = 10.5, h = 3.3, $fn = 32); }
module visible_heads() {
  for (i = [0 : len(rows) - 1]) if (row_front_u(rows[i]) > 0) for (k = [0 : row_front_u(rows[i]) - 1], x = ear_x, z = face_z)
    translate([x, 0, (row_at(i) + k) * u + z]) button_head();
  for (k = [0 : rack_u - 1]) if (has(["vent", "slots", "solid"], u_back(k)[0])) for (x = ear_x)
    translate([x, rear_y + post_d + gap + plate_t, k * u + hole_z[1]]) mirror([0, 1, 0]) button_head();
}

// Every gear screw: faceplates from the front, rail ends from the bay faces.
module layout_screws() {
  for (i = [0 : len(rows) - 1]) if (row_front_u(rows[i]) > 0) for (k = [0 : row_front_u(rows[i]) - 1], x = ear_x, z = face_z)
    translate([x, 0, (row_at(i) + k) * u + z]) {
      rotate([-90, 0, 0]) cylinder(d = 6, h = bolt_len);
      rotate([90, 0, 0]) cylinder(d = 10.5, h = 3.3);
    }
  for (i = rail_us, z = [rail_z], x = [hole_x, W - hole_x]) {
    translate([x, rail_y0 + flange, i * u + z]) { rotate([90, 0, 0]) cylinder(d = 6, h = bolt_len); rotate([-90, 0, 0]) cylinder(d = 10.5, h = 3.3); }
    translate([x, rail_y1 - flange, i * u + z]) { rotate([-90, 0, 0]) cylinder(d = 6, h = bolt_len); rotate([90, 0, 0]) cylinder(d = 10.5, h = 3.3); }
  }
}

// $gear = "fronts" (faceplates and blanks), "inserts" (light bars, tags) or "rails" (rails, shelves,
// caddies) draws one kind only; undefined draws fronts and rails.
module layout_gear() {
  layout_items();
  if (is_undef($gear) || $gear == "rails") { for (k = kit_us) rail_pair(k); for (k = tie_us) rail_pair(k, tie = true); }
}

module row_front(r, i) let(f = r[0], k = row_at(i), d = row_dev(r)) translate([0, 0, k * u]) {
  fronts = is_undef($gear) || $gear == "fronts";
  if (f[0] == "blank") { if (fronts) blank(1, i == logo_row); }
  else if (f[0] == "keystone") { if (fronts) keystone_panel($ks = len(f) > 1 ? f[1] : ks_n); if (!is_undef($gear) && $gear == "inserts" && led_strip) light_bar(); }
  else if (!is_undef(d)) {
    assert(!led_strip || W / 2 - d[0] / 2 >= post_w + sc_w + 0.5, str(f[0], " leaves no room for the status strip carrier beside it: widen the opening"));
    assert(!led_strip || !dev_bezel(d) || bz_win_p(d)[0] - (lb_x + lb_w / 2) >= 1.2, str(f[0], ": light bar too close to the window"));
    if (fronts) device_front(f[0]);
    if (!is_undef($gear) && $gear == "inserts" && dev_bezel(d)) { if (led_strip) light_bar(); if (bz_tag(d)) name_tag(d, len(f) > 1 ? f[1] : ""); }
  }
}
module row_middle(r, i) let(m = r[1], k = row_at(i), d = row_dev(r)) if (is_undef($gear) || $gear == "rails") {
  if (m[0] == "rails") {
    assert(!is_undef(d) && dev_wide(d), str("U", k + 1, ": rails carry a wide device (", r[0][0], " needs a shelf)"));
    rail_pair(k, dev_rest(d), plate_t + gap + d[1] + 0.5, false, d[0]);
  } else if (m[0] == "shelf") {
    assert(!is_undef(d), str("U", k + 1, ": a shelf needs a device in front"));
    rail_pair(k, dev_rest(d), undef, true);
    device_shelf(r[0][0], k, len(m) > 1 ? m[1] : undef, len(m) > 2 && m[2]);
  } else if (m[0] == "caddy") {
    assert(is_undef(d), str("U", k + 1, ": a brick caddy can't sit behind ", r[0][0]));
    rail_pair(k, pc_lift, undef, true);
    brick_caddy(k, len(m) > 1 ? m[1] : caddy_bricks, len(m) > 2 ? m[2] : true);
  } else if (m[0] == "tray") {
    assert(is_undef(d), str("U", k + 1, ": a cable tray can't sit behind ", r[0][0]));
    rail_pair(k, pc_lift, undef, true);
    translate([0, 0, k * u + pc_lift]) tray_floor();
  }
}
module layout_items() if (len(rows) > 0) for (i = [0 : len(rows) - 1]) { row_front(rows[i], i); row_middle(rows[i], i); }

module layout_logo() if (logo_row >= 0) translate([0, 0, row_at(logo_row) * u]) blank_logo(1);

// power bricks and the controller board, for pictures and checks
module layout_bricks() if (len(rows) > 0) for (i = [0 : len(rows) - 1]) let(r = rows[i], m = r[1], z = row_at(i) * u) {
  if (m[0] == "caddy") let(n = len(m) > 1 ? m[1] : caddy_bricks, bw = brick[1] + 1, tw = n * bw + (n + 1) * 2.4, ey = rail_y1 - esp_board[1] - 5, by = ey - 2 - (brick[0] + 1)) {
    if (n > 0) for (k = [0 : n - 1]) translate([W / 2 - tw / 2 + 2.4 + k * (bw + 2.4) + 0.5, by + 0.5, z + pc_lift + tray_t]) cube([brick[1], brick[0], brick[2]]);
    if (len(m) <= 2 || m[2]) translate([W / 2 - esp_board[0] / 2, ey + 2, z + pc_lift + tray_t]) cube([esp_board[0], esp_board[1], 12]);
  }
  if (m[0] == "shelf") let(d = row_dev(r), by = plate_t + gap + d[1] + 4 + 25) {
    if (len(m) > 1 ? m[1] : has(brick_bays, r[0][0])) translate([W / 2 - brick[0] / 2, by + 0.5, z + dev_rest(d) + tray_t]) cube([brick[0], brick[1], brick[2]]);
    if (len(m) > 2 && m[2]) translate([post_w + 6, by + 2, z + dev_rest(d) + tray_t]) cube([esp_board[0], esp_board[1], 12]);
  }
}

module layout_devices() if (len(rows) > 0) for (i = [0 : len(rows) - 1]) let(d = row_dev(rows[i]))  // the devices themselves, for pictures
  if (!is_undef(d)) translate([(W - d[0]) / 2, plate_t + gap, row_at(i) * u + dev_floor(d)]) cube(d);

// switch trays at the back (a U whose back is "switch"), and the switch in each, for pictures
module layout_switch_trays() for (k = [0 : rack_u - 1]) if (u_back(k)[0] == "switch") translate([0, 0, k * u]) switch_tray();
module layout_switch_boxes() for (k = [0 : rack_u - 1]) if (u_back(k)[0] == "switch")
  translate([(W - sw[0]) / 2, rear_y + post_d - sw_recess - sw[1], k * u + z0 + 2.4]) cube(sw);

// Blank faceplate, n U, with the vent pattern. With logo = true the vents leave room for a
// medallion and blank_logo() adds the raised logo (print face up, change filament at 3 mm).
function blank_pill(n) = let(h = n * u - 0.8, ps = [min(logo_size * 0.7 + 16, plate_w - 60), 16])
  [px + (plate_w - ps[0]) / 2, z0 + (h - ps[1]) / 2, ps[0], ps[1]];

// n U of blanks = n 1U plates (the logo goes on the top one)
module blank(n = 1, logo = false) for (k = [0 : n - 1]) translate([0, 0, k * u]) blank1(logo && k == n - 1);
module blank1(logo = false) {
  n = 1;
  h = n * u - 0.8;
  bp = blank_pill(n);
  keep = logo ? [[bp[0] - px - 3, bp[1] - z0 - 3, bp[0] - px + bp[2] + 3, bp[1] - z0 + bp[3] + 3]] : [];
  difference() {
    translate([px, plate_t, z0]) rotate([90, 0, 0])
      vent_panel([plate_w, h], plate_t, 15, plate_r, 5, keep, n == 1 ? 5 : 8, $hex_d = n == 1 ? 6.5 : hex_d);
    for (z = [z0, z0 + h]) translate([px - 1, -0.01, z]) rotate([0, 90, 0]) linear_extrude(plate_w + 2) polygon([[-0.8, 0], [0.8, 0], [0, 0.8]]); // edge chamfers
    led_groove();
    for (k = [0 : n - 1], x = ear_x, z = face_z)
      translate([x, -1, k * u + z]) rotate([-90, 0, 0]) {
        cylinder(d = bolt_hole, h = plate_t + 2);
        translate([0, 0, 0.99]) cylinder(d1 = bolt_hole + 1.2, d2 = bolt_hole, h = 0.6);   // countersink, as on device fronts
      }
  }
  if (logo && is_undef($no_logo)) blank_logo(n);   // previews draw it separately, in the frame colour
}

module blank_logo(n = 1) if (detail) {
  bp = blank_pill(n);
  pr = medallion == "circle" || medallion == "pill" ? bp[3] / 2 - 0.01 : 4;
  translate([0, 0.01, 0]) rotate([90, 0, 0]) linear_extrude(0.6) {
    if (medallion != "none") translate([bp[0], bp[1]]) difference() { rrect([bp[2], bp[3]], pr); offset(-1.2) rrect([bp[2], bp[3]], pr); }
    translate([bp[0] + bp[2] / 2, bp[1] + bp[3] / 2]) resize([min(logo_size * 0.7, bp[2] - 12), 0], auto = true) logo2d();
  }
}

// --- enclosure parts -----------------------------------------------------------
// Filter retainer: an open frame with cross bars that clips under a vent area (pegs into
// holes in the solid border) and sandwiches a sheet of filter mesh against the plate.
function retainer_size(area) = [area[0] + 8, area[1] + 8];

module filter_retainer(area) {
  size = retainer_size(area);
  difference() {
    linear_extrude(1.6) rrect(size, 3);
    translate([4, 4, -1]) linear_extrude(4) difference() {
      rrect(area, 6);
      for (i = [1 : 2]) translate([i * area[0] / 3 - 1, 0]) square([2, area[1]]);  // bars keep the mesh flat
      translate([0, area[1] / 2 - 1]) square([area[0], 2]);
    }
  }
  for (p = retainer_pegs(size)) translate([p[0], p[1], 1.6]) difference() {   // split friction pegs
    cylinder(d = 3.8, h = filter_t + 2.6);
    translate([-0.4, -3, filter_t + 0.6]) cube([0.8, 6, 3]);
  }
}
function retainer_pegs(size) = [for (x = [2, size[0] - 2], y = [size[1] * 0.25, size[1] * 0.75]) [x, y]];

// Holes for the retainer pegs, in panel coordinates (vent area at `border`).
module retainer_holes(area, border, t) if (filters)
  for (p = retainer_pegs(retainer_size(area))) translate([border - 4 + p[0], border - 4 + p[1], -1]) cylinder(d = 4, h = t + 2);

// Base plate with a 140 mm fan: guard of hexagons over the rotor, M4 fan screw holes.
module base_plate_fan() {
  size = [plate_in[0] + 6, plate_in[1] + 6];
  c = size / 2;
  difference() {
    linear_extrude(3) rrect(size, 2);
    if (detail) translate([c[0] - 66, c[1] - 66, 0]) hex_field([132, 132], 3, 66, $vents = "full");
    for (dx = [-62.25, 62.25], dy = [-62.25, 62.25]) translate([c[0] + dx, c[1] + dy, -1]) cylinder(d = 4.4, h = 5);
  }
}

// Foot: a pad under each end of the base cross beams (screws to nothing: glued or press-fit
// over the corner screw head counterbore).
// Foot: a pad with a boss on top that slips into the base corner's counterbore under the screw
// head, held by the same ribs as the top caps (no glue, no extra screw). Prints pad down.
module foot() if (feet_h > 0) {
  linear_extrude(feet_h) rrect([30, cb + lip_t], corner_r);
  translate([a_x - feet_inset, a_y + lip_t - feet_inset, feet_h + cap_h]) mirror([0, 0, 1]) cap();
}

// Rear cover, n U: a plate_t plate straight on the back of the rear posts, flush with the frame
// beams like the faceplates in front; one button head each side at the middle hole of the U.
// n U of rear covers = n 1U plates; the bottom one gets the cable slots
module rear_cover(n = 1, slot = true, top_slot = false) for (k = [0 : n - 1]) translate([0, 0, k * u]) rear_cover1((slot && k == 0) || (top_slot && k == n - 1));
module rear_cover1(slot = true, solid = false) {
  n = 1;
  h = n * u - 0.8;
  difference() {
    union() {
      bz_face(plate_t) translate([px, z0]) rrect([plate_w, h], bz_corner);   // same rounded, chamfered plate as the fronts
    }
    for (k = [0 : n - 1], x = ear_x) translate([x, -1, k * u + hole_z[1]]) rotate([-90, 0, 0]) {   // middle hole, as the fronts
      cylinder(d = bolt_hole, h = plate_t + 2);
      translate([0, 0, 0.99]) cylinder(d1 = bolt_hole + 1.2, d2 = bolt_hole, h = 0.6);
    }
    if (slot) for (i = [0 : 2]) translate([W / 2 - 66 + i * 46, 4, z0 + 7]) rotate([90, 0, 0]) linear_extrude(6) rrect([40, 14], 6.99); // cable slots
    if (detail && !slot && !solid) translate([px + 30, 0, z0 + 8]) rotate([90, 0, 0]) mirror([0, 0, 1]) hex_field([plate_w - 60, h - 16], plate_t, 8, $vents = "full");   // full vents: the servers exhaust here
  }
}

// TL-SG108E rear tray (top U): a 1U plate on the back of the rear posts with the port
// opening, and a shelf with side walls reaching forward; the switch sits sw_recess inside.
module switch_tray() {
  by = rear_y + post_d + gap;
  sx = (W - sw[0]) / 2;
  shelf_y0 = by - sw_recess - sw[1] - 3;
  difference() {
    union() {
      translate([px, by, z0]) cube([plate_w, flange, panel_h]);
      translate([sx - 3, shelf_y0, z0]) cube([sw[0] + 6, by - shelf_y0, 2.4]);           // shelf
      for (x = [sx - 3, sx + sw[0]]) translate([x, shelf_y0, z0]) cube([3, by - shelf_y0, 12]); // walls
      translate([sx - 3, shelf_y0, z0]) cube([sw[0] + 6, 3, 10]);                          // front stop
    }
    translate([sx + 10, by - 1, z0 + 6]) cube([sw[0] - 20, flange + 2, sw[2] + 6]);       // ports
    for (x = ear_x, z = [hole_z[0], hole_z[2]]) translate([x, by - 1, z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = flange + 2);
    translate([sx + 20, shelf_y0 + 10, z0 - 1]) cube([sw[0] - 40, sw[1] - 20, 4]);       // vent
  }
}

// --- assembly (z = 0 is the top of the base frame) ----------------------------
module place_post(i, x_right, rear) {
  n = segs[i];
  b = i == 0;
  t = i == n_seg - 1;
  translate([0, 0, seg_start[i] * u])
    if (!rear) translate([x_right ? W : 0, front_y, 0]) mirror([x_right ? 1 : 0, 0, 0]) post_piece(n, b, t, $u0 = x_right ? undef : seg_start[i], $strip = !x_right);
    else translate([x_right ? W : 0, rear_y + post_d, 0]) mirror([x_right ? 1 : 0, 0, 0]) mirror([0, 1, 0]) post_piece(n, b, t);
}

module post_pieces() for (i = [0 : n_seg - 1], r = [false, true], rear = [false, true]) place_post(i, r, rear);
module posts() { post_pieces(); strip_carriers(); }

module frames() {
  translate([0, 0, H]) frame_end(true);
  mirror([0, 0, 1]) frame_end(false, true);
}

module plates() {
  translate([post_w - 2.5, front_y + cb - 2.5, H + beam_h - 3]) top_plate_body();
  translate([post_w - 2.5, front_y + cb - 2.5, -3])
    if (fan == "base") base_plate_fan(); else base_plate();
  if (fan == "base") color("#202224") translate([W / 2 - 70, front_y + rack_d / 2 - 70, 0]) difference() {
    cube([140, 140, 25]);  // the fan, for the picture and the fit checks
    translate([70, 70, -1]) cylinder(d = 134, h = 27, $fn = 64);
  }
  if (fan == "base") color("#202224") translate([W / 2, front_y + rack_d / 2, 10]) cylinder(d = 132, h = 2, $fn = 64); // rotor blur
}

module logo_placed() translate([post_w - 2.5, front_y + cb - 2.5, H + beam_h - 3]) top_logo();

module feet() if (feet_h > 0) for (x = [0, 1], y = [0, 1])
  translate([x * W + (1 - 2 * x) * feet_inset, y * (rack_d + 2 * lip_t) + (1 - 2 * y) * feet_inset, -beam_h - feet_h]) mirror([x, 0, 0]) mirror([0, y, 0]) foot();

// rear covers: one 1U plate per U whose back is a cover
module rear_covers() for (k = [0 : rack_u - 1]) let(b = u_back(k)[0]) if (has(["vent", "slots", "solid"], b))
  translate([0, rear_y + post_d + gap + plate_t, k * u]) mirror([0, 1, 0]) rear_cover1(b == "slots", b == "solid");

module side_panels() if (side != "none") for (i = [0 : n_seg - 1]) {
  z = seg_start[i] * u + gap;
  translate([0, side_y0 + 0.2, z]) rotate([90, 0, 90]) side_panel(segs[i], i);
  translate([W, side_y0 + 0.2, z]) rotate([90, 0, 90]) mirror([0, 0, 1]) side_panel(segs[i], i);
}

module frame() { posts(); frames(); plates(); side_panels(); feet(); rear_covers(); }

module hp_set() device_set("hp-mini");

// Every frame screw, in post coordinates (front-left post piece), for the fit checks.
module post_screws(n, bottom, top) {
  for (e = [if (bottom) 0, if (top) 1]) {
    ez = e == 1 ? n * u : 0;
    dir = e == 1 ? -1 : 1;
    translate([a_x, a_y, e == 1 ? ez + flange - bolt_len : -flange]) cylinder(d = 6, h = bolt_len);  // head on the beam flange
    translate([a_x, a_y, e == 1 ? ez + flange : -flange - 3.3]) cylinder(d = 10.5, h = 3.3);
    translate([b_x, post_d + gap + flange, ez - dir * b_z]) rotate([90, 0, 0]) cylinder(d = 6, h = bolt_len);
    translate([b_x, post_d + gap + flange, ez - dir * b_z]) rotate([-90, 0, 0]) cylinder(d = 10.5, h = 3.3);
  }
}

module frame_screws() for (i = [0 : n_seg - 1], r = [false, true], rear = [false, true]) {
  n = segs[i]; b = i == 0; t = i == n_seg - 1;
  translate([0, 0, seg_start[i] * u])
    if (!rear) translate([r ? W : 0, front_y, 0]) mirror([r ? 1 : 0, 0, 0]) post_screws(n, b, t);
    else translate([r ? W : 0, rear_y + post_d, 0]) mirror([r ? 1 : 0, 0, 0]) mirror([0, 1, 0]) post_screws(n, b, t);
}

// Bill of materials for the chosen height and options.
module bom() {
  corner = 16;
  panels = side == "none" ? 0 : 2 * n_seg;
  plates = 2 * len(face_z) * sum_to([for (r = rows) row_front_u(r)], len(rows));
  rails = 4 * len(rail_us);
  gear = plates + rails;
  backs = [for (k = [0 : rack_u - 1]) u_back(k)[0]];
  covers = 2 * len([for (b = backs) if (has(["vent", "slots", "solid"], b)) 1]);   // rear covers: 2 per U
  clips = covers == 0 ? 6 : 0;                                                       // cable clips (they clash with rear covers)
  screws = corner + gear + covers + clips + 4 * len([for (b = backs) if (b == "switch") 1]);
  echo(str("BOM ", rack_u, "U: ", screws, " x M6x12 button head + ", screws, nut_shape == "hex" ? " x M6 hex nut, ISO 4032 / DIN 934 (10 mm AF, ≤ 5.2 mm thick, plain, not nyloc)" : " x M6 square nut",
           panels > 0 ? str(", ", panels * 4 * 2, " x ", magnets, " mm magnets (4 per panel + 4 facing them in the posts)") : "",
           fan == "base" ? ", 1 x 140 mm fan" : ""));

}
