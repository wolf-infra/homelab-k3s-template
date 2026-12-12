// Shared dimensions + modules for the printed rack. No geometry at top level: include it
// from rack-frame.scad and fit-check.scad.
//
// A cabinet rack in the style of PrintableRacks R3 (our own model): rounded corner posts,
// interlocking top and base frames with inset plates, optional side panels, and gear that
// bolts to the front of the front posts and the back of the rear posts. Narrow enough that
// EVERY part prints in one piece on a 210 x 210 mm bed (Anycubic Mega Pro); long beams and
// faceplates print on the diagonal. 1U = 44.45 mm with EIA hole spacing.
//
// ONE fastener everywhere: M6 x 12 button head (ISO 7380) + M6 square nut (DIN 557).
// Every joint clamps exactly `clamp` = 6 mm (a 3 mm flange on a 3 mm wall), so the screw
// always gets a full nut. Axes: x = width, y = depth (front at y = 0), z = height.

/* [Printer] */
bed = [210, 210, 205]; // build volume x, y, z (Anycubic Mega Pro)
bed_margin = 3;        // keep parts this far from each bed edge

/* [Rack] */
rack_u = 8;            // rack height in U (posts and side panels split by themselves)
seg_max = 4;           // longest post / side panel piece in U (4U fits a 210 mm bed)
rack_d = 230;          // outer depth, front of the front posts to back of the rear posts
inner_w = 182;         // opening between the posts (HP Mini: 177.8 mm)
post_w = 24;           // post width (x)
post_d = 30;           // post depth (y)
cb = 24;               // how far the cross beams cover the post tops (the side beams take the rest)
tongue = 24;           // splice tongue length
corner_r = 3;          // rounding on posts and beams
beam_h = 14;           // top and base frame height

/* [Fastener: M6 x 12 + square nut] */
u = 44.45;
hole_z = [6.35, 22.225, 38.1]; // EIA hole positions inside each U
bolt_len = 12;
bolt_hole = 6.6;
head_d = 11;           // button head clearance
nut_w = 10.4;          // DIN 557 square nut (10 x 10 x 5) + clearance
nut_t = 5.6;
flange = 3;            // printed flange under every screw head
wall = 3;              // printed wall in front of every nut
clamp = flange + wall;

/* [Side panels] */
side = "magnet";       // [none, magnet, bolt] none = open frame, magnet = lift-off, bolt = permanent
side_t = 3;            // = flange: a bolted panel clamps like every other joint
side_overlap = 8;      // how far a panel laps onto each post
side_vents = "lower";  // [lower, all, none] which side panel pieces get a vent band
magnet_d = 6.2;        // 6 x 2 mm disc magnets
magnet_h = 2.2;

/* [Style] */
vents = "grade";       // [grade, radial, fade, band, full, solid] honeycomb: which cells open
fade_cut = 0.62;       // grade/radial/fade/band: how far the open area reaches (0..1)
grade_span = 0.4;      // grade: width of the zone where open hexagons shrink (to 45 %)
ring = 0.12;           // width of the single ring of closed dimples around the open area
top_style = "grill-logo"; // [grill-logo, logo, honeycomb] top plate
logo_text = "HOMELAB"; // printed on the top plate (or set logo_svg)
logo_svg = "";         // path to an SVG logo; overrides logo_text
logo_size = 60;        // logo width in mm
hex_d = 9;             // hexagon size across corners
hex_web = 2.5;         // material between hexagons
seed = 7;              // changes the partial pattern
detail = true;         // false skips vents and logos (fast collision checks)

/* [Gear: HP EliteDesk/ProDesk Mini] */
pc_w = 177.8;
pc_d = 175;
pc_h = 34;
pc_lift = 5;           // PC bottom above the bottom of its U
plate_t = 3;           // faceplate thickness (the flange at the ears)
plate_w = 204;         // faceplate width: 2U blanks must lie flat on the bed
ledge_arm = 75;        // rear ledge reach under the PC

/* [Enclosure + airflow] */
filters = false;       // filter retainers behind the vents (mesh sheet sandwiched by a clip-in frame)
filter_t = 1;          // filter sheet thickness: nylon PC dust mesh ~0.5-1 mm
fan = "none";          // [none, base] one 140 mm fan in the base plate, filtered intake
rear = "open";         // [open, cover] rear covers for a fully enclosed rack
feet_h = 0;            // feet under the base (needed for a base fan: 15 mm)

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
hole_x = px + 6;                      // rack holes sit 6 mm in from the faceplate edge
corner_x = post_w / 2;
ear_x = [hole_x, W - hole_x];
side_y0 = front_y + post_d - side_overlap;
side_y1 = rear_y + side_overlap;
side_len = side_y1 - side_y0;
plate_in = [inner_w - 1, rack_d - 2 * cb - 1]; // inset top/base plate
panel_h = u - 0.8;                    // EIA: a 1U panel is 0.79 mm short
z0 = (u - panel_h) / 2;

function fits_bed(footprint, h) =
  let(m = 2 * bed_margin, a = max(footprint), b = min(footprint), s = min(bed[0], bed[1]) - m)
  h <= bed[2] && ((a <= max(bed[0], bed[1]) - m && b <= s) || (a + b) / sqrt(2) <= s);

// --- checks ----------------------------------------------------------------
assert(clamp + nut_t - 0.6 <= bolt_len, "screw too short for a full nut");
assert(pc_w + 2 < inner_w, "PC too wide for the opening");
assert(plate_t + gap + pc_d + 8 <= rack_d - post_d / 2, "PC too deep for the rack");
assert(fits_bed([seg_max * u + tongue, post_d + lip_t], post_w), "post piece doesn't fit lying down: lower seg_max");
assert(fits_bed([W, cb + lip_t], beam_h), str("cross beam (", W, " mm) doesn't fit the printer"));
assert(fits_bed([rack_d - 2 * cb + 2 * nose[1], post_w], beam_h + b_z + 8), str("side beam (", rack_d, " mm deep rack) doesn't fit the printer"));
assert(fits_bed(plate_in + [6, 6], 3), "top/base plate doesn't fit the printer");
assert(fits_bed([side_len, seg_max * u], side_t), str("side panel (", side_len, " mm) doesn't fit: lower rack_d or seg_max"));
assert(fits_bed([plate_w, 2 * u], plate_t), "2U blank doesn't fit the printer: lower plate_w");
assert(hole_x + nut_w / 2 < post_w + 1 && hole_x > px + 5, "rack holes must land on the posts");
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
  t < fade_cut ? (vents == "grade" ? 1 - 0.55 * smooth(fade_cut - grade_span, fade_cut, t) : 1)
  : t < fade_cut + ring ? 0 : -1;   // one ring of dimples, then plain

function in_keep(x, y, keep) = len([for (k = keep) if (x > k[0] - hex_d / 2 && x < k[2] + hex_d / 2 && y > k[1] - hex_d / 2 && y < k[3] + hex_d / 2) 1]) > 0;

module hex_prism(d, h, chamfer = 0) {
  if (chamfer > 0) linear_extrude(h, scale = (d + 2 * chamfer) / d) rotate(30) circle(d = d, $fn = 6);
  else linear_extrude(h) rotate(30) circle(d = d, $fn = 6);
}

// 3D cutters for a w x h field of thickness t, decorative face at z = t.
module hex_field(size, t, r = 8, keep = [], margin = 2) {
  hex_d = hd();
  dx = (hd() * sqrt(3) / 2) + hex_web;
  dy = dx * sqrt(3) / 2;
  cols = floor((size[0] - 2 * margin - (hd() * sqrt(3) / 2) - dx / 2) / dx) + 1;
  rows = floor((size[1] - 2 * margin - hex_d) / dy) + 1;
  x0 = (size[0] - ((cols - 1) * dx + dx / 2 + (hd() * sqrt(3) / 2))) / 2 + (hd() * sqrt(3) / 2) / 2;
  y0 = (size[1] - ((rows - 1) * dy + hex_d)) / 2 + hex_d / 2;
  rc = r - margin - hex_d / 2;   // rounded corners: centre distance limit
  for (j = [0 : rows - 1], i = [0 : cols - 1]) {
    x = x0 + i * dx + (j % 2) * dx / 2;
    y = y0 + j * dy;
    cx = min(max(x, r), size[0] - r);
    cy = min(max(y, r), size[1] - r);
    if (norm([x - cx, y - cy]) <= max(rc, 0) + 0.01 && !in_keep(x, y, keep)) {
      k = cell_size(x / size[0], y / size[1]);
      if (k >= 0) translate([x, y, 0])
        if (k > 0) translate([0, 0, -1]) hex_prism(hex_d * k, t + 2);
        else translate([0, 0, t - 1]) hex_prism(hex_d - 2, 1.01, 1);  // 1 mm deep, 45 degree chamfer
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

// Nut slot: square nut standing in the xz plane, axis along y, pushed in from +x.
module nut_slot_y(depth_x) translate([-nut_w / 2, 0, -nut_w / 2]) cube([depth_x, nut_t, nut_w]);

// --- posts -------------------------------------------------------------------
// Front-left post piece, n U tall. The wall with the rack holes faces -y (front); square nuts
// slide in from the inner face (+x). The other corners: front-right = mirror in x,
// rear-right = this turned 180 degrees, rear-left = mirror in y (so rear gear bolts on from the
// back). `bottom`/`top` say whether this piece ends the post (frame corner nut) or splices.
module post_piece(n = seg_max, bottom = true, top = true) {
  deep = wall + nut_t + 3;  // screw holes run past the nut for the screw tip
  ends = [if (bottom) 0, if (top) 1];
  sz = [40, n * u - 40];    // side panel bolt heights (magnets 12 mm further in)
  difference() {
    union() {
      rounded_bar([post_w, post_d, n * u]);
      // cream lip beside the faceplates: they sit recessed in the frame, like R3
      translate([0, -lip_t, 0]) rounded_bar([px - 0.4, lip_t + corner_r * 2, n * u]);
      // splice tongue, flush with the inner face so the post prints lying on that face
      if (!top) difference() {
        translate([6.7, 11.2, n * u]) cube([post_w - 6.7, 15.6, tongue - 0.4]);
        translate([post_w - 0.4, 11.19, n * u - 1]) cube([1, 0.41, 18]);  // elephant-foot reliefs
        translate([post_w - 0.4, 26.4, n * u - 1]) cube([1, 0.41, 18]);
      }
    }
    // rack holes + square nuts behind a 3 mm wall (nuts slide in from the inner face)
    for (k = [0 : n - 1], z = hole_z) {
      translate([hole_x, -lip_t - 1, k * u + z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = lip_t + deep + 1);
      translate([hole_x, wall, k * u + z]) nut_slot_y(post_w);
    }
    for (e = ends) {
      ez = e == 1 ? n * u : 0;
      dir = e == 1 ? -1 : 1;
      // A: cross beam screw, vertical, nut under a 3 mm end wall (enters from the inner face)
      translate([a_x, a_y, ez + dir * (wall + nut_t / 2)]) translate([-nut_w / 2, -nut_w / 2, -nut_t / 2]) cube([post_w, nut_w, nut_t]);
      translate([a_x, a_y, e == 1 ? ez - deep : -1]) cylinder(d = bolt_hole, h = deep + 1);
      // B: side beam tab screw, through the 3 mm back wall into a nut slot
      translate([b_x, post_d - wall - nut_t, ez + dir * b_z - nut_w / 2]) translate([-nut_w / 2, 0, 0]) cube([post_w, nut_t, nut_w]);
      translate([b_x, post_d + 1, ez + dir * b_z]) rotate([90, 0, 0]) cylinder(d = bolt_hole, h = deep + 1);
    }
    // splice, upper piece: socket at the bottom, open on the inner face; screw through the back wall
    if (!bottom) {
      translate([6.5, 11, -1]) cube([post_w + 1, 16, tongue + 1]);
      translate([6.1, 10.6, -1]) cube([post_w + 1, 16.8, 1.4]);  // entry chamfer
      translate([b_x, post_d + 1, 8]) rotate([90, 0, 0]) cylinder(d = bolt_hole, h = wall + 2);
    }
    // splice, lower piece: nut slot in the tongue (open at the top) behind its 3 mm back wall
    if (!top) {
      translate([b_x - nut_w / 2, 26.8 - wall - nut_t, n * u + 8 - nut_w / 2]) cube([nut_w, nut_t, 20]);
      translate([b_x, 27, n * u + 8]) rotate([90, 0, 0]) cylinder(d = bolt_hole, h = 12);
    }
    // side panel recess on the outer face: a magnet pocket and a bolt + nut slot near each end
    translate([-1, post_d - side_overlap, -1]) cube([side_t + 1, side_overlap + 1, n * u + 2]);
    for (z = sz) {
      translate([side_t - 0.01, post_d - side_overlap / 2, z + (z < n * u / 2 ? 12 : -12)]) rotate([0, 90, 0]) cylinder(d = magnet_d, h = magnet_h);
      translate([side_t - 1, post_d - side_overlap / 2, z]) rotate([0, 90, 0]) cylinder(d = bolt_hole, h = deep + 1);
      translate([side_t + wall, post_d - side_overlap / 2 - nut_w / 2, z - nut_w / 2]) cube([nut_t, side_overlap / 2 + nut_w / 2 + 1, nut_w]);
    }
  }
}

// Print orientation: lying on the inner face (no supports, layers along the post).
module post_print(n, bottom, top) translate([0, 0, post_w]) rotate([0, 90, 0]) post_piece(n, bottom, top);

// --- frame ends ------------------------------------------------------------
// Top frame in local coordinates (z = 0 sits on the posts). At each corner the side beam is a
// 3 mm lap on the post and the cross beam sits on it with a 3 mm flange at the bottom of a
// counterbore: one M6 x 12 clamps both into the post's corner nut.
a_x = 12; a_y = 16;     // cross beam screw, in post coordinates
nose = [4, 6];          // side beam nose into the cross beam (x, y): the L-shaped corner seam
b_x = 15; b_z = 17;     // side beam tab screw: x in the post, depth below the frame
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
    translate([0, y0, 0]) rounded_bar([W, d, beam_h]);
    for (p = corner_pts) if (abs(p[1] - (front ? front_y : rear_y + post_d) ) < cb) {
      translate([p[0], p[1], -1]) cylinder(d = bolt_hole, h = beam_h + 2);
      translate([p[0], p[1], flange]) cylinder(d = head_d, h = beam_h);
    }
    translate([post_w - 3, front ? front_y + cb - 3 : rear_y + post_d - cb - 0.01, rz - (base ? 1 : 0)]) cube([inner_w + 6, 3.01, 4]);
    // finger groove in the front of the base, to pull the rack out of a shelf or cubby
    if (base && front) translate([W / 2 - 45, -1, beam_h / 2 + 3]) rotate([-90, 0, 0]) linear_extrude(5) rrect([90, 6], 2.99);
    // L-shaped interlock: notches at the outer ends take the side beams' noses
    for (x = [-1, W - nose[0]]) translate([x, front ? front_y + cb - nose[1] : rear_y + post_d - cb - 0.01, -1])
      cube([nose[0] + 1 + gap, nose[1] + 0.01, beam_h + 2]);
  }
}

module side_beam(x, grip = true, base = false) {
  y0 = front_y + cb + gap;
  y1 = rear_y + post_d - cb - gap;
  rz = base ? 0 : beam_h - 3;
  inner = x < W / 2 ? post_w - 3 : 0;   // rebate edge, x within the beam
  tx = x < W / 2 ? x + 6 : x;           // tab span inside the post footprint
  difference() {
    union() {
      translate([x, y0, 0]) rounded_bar([post_w, y1 - y0, beam_h]);
      for (ny = [front_y + cb - nose[1] + gap, y1 - 0.01])                   // interlock noses
        translate([x < W / 2 ? x : x + post_w - nose[0], ny, 0]) cube([nose[0], nose[1] - gap + 0.01, beam_h]);
      for (ty = [front_y + post_d + gap, rear_y - gap - flange])           // tabs down the posts
        translate([tx, ty, -b_z - 8]) cube([post_w - 6, flange, b_z + 8 + 0.01]);
    }
    for (ty = [front_y + post_d, rear_y - gap - flange - 1])
      translate([x < W / 2 ? x + b_x : x + post_w - b_x, ty, -b_z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = flange + 2 + gap);
    translate([x + inner, y0 - 1, rz - (base ? 1 : 0)]) cube([3.01, y1 - y0 + 2, 4]);
    if (grip) translate([x < W / 2 ? x - 1 : x + post_w - 3, (y0 + y1) / 2 - 35, beam_h / 2 - 3.5]) cube([4, 70, 7]);
  }
}

module frame_end(grip = true, base = false) {
  difference() {
    union() {
      for (y = [front_y, rear_y]) cross_beam(y, base);
      for (x = [0, W - post_w]) side_beam(x, grip, base);
    }
    if (detail) for (m = [0, 1], f = [0, 1]) seam_marks(m, f);
  }
}

// A crisp 0.8 mm groove along each corner seam (so the joint reads as deliberate) and R3's
// small L-shaped mark on the front face of the cross beams. m = right side, f = rear.
module seam_marks(m, f) {
  sy = f == 0 ? front_y + cb : rear_y + post_d - cb;     // seam between cross and side beam
  ny = f == 0 ? sy - nose[1] : sy + nose[1];
  translate([m * W, 0, 0]) mirror([m, 0, 0]) translate([0, 0, beam_h - 0.6]) linear_extrude(1) {
    translate([nose[0] - 0.4, min(sy, ny)]) square([0.8, nose[1]]);
    translate([nose[0], sy - 0.4]) square([post_w - nose[0], 0.8]);
    translate([0, ny - 0.4]) square([nose[0], 0.8]);
  }
  if (f == 0) translate([m * W, -0.01, 0]) mirror([m, 0, 0]) translate([0, 0, beam_h - 3.4]) rotate([-90, 0, 0])
    linear_extrude(0.6) { translate([3, 0]) square([9, 0.8]); translate([3, 0]) square([0.8, 6]); }
}

// Top/base plate: rests in the 3 mm rebates of the four beams. The top can carry a logo
// medallion: a solid pill with a raised rim and raised text (print the last 0.6 mm in the
// frame colour for a two-tone logo). top_logo() is the raised part, kept separate so the
// preview can colour it.
top_size = [plate_in[0] + 6, plate_in[1] + 6];
pill = [logo_size + 22, 22];
pill_at = [(top_size[0] - pill[0]) / 2, (top_size[1] - pill[1]) / 2];

module top_plate_body(style = top_style) {
  t = 3;
  keep = style == "honeycomb" ? [] : [[pill_at[0] - 2, pill_at[1] - 2, pill_at[0] + pill[0] + 2, pill_at[1] + pill[1] + 2]];
  if (style == "logo") difference() {   // dimpled field all over (no ventilation), logo pill in the middle
    linear_extrude(t) rrect(top_size, 3);
    if (detail) translate([14, 14, 0]) hex_field(top_size - [28, 28], t, 14, [for (k = keep) k - [14, 14, 14, 14]], $vents = "solid_dimples");
  }
  else vent_panel(top_size, t, 14, 3, 14, keep);
}

module top_logo(style = top_style) if (style != "honeycomb" && detail) translate([0, 0, 3]) {
  translate(pill_at) linear_extrude(0.6) difference() { rrect(pill, 10); offset(-1.4) rrect(pill, 10); }
  translate([top_size[0] / 2, top_size[1] / 2]) linear_extrude(0.6) logo2d();
}

module top_plate(style = top_style) { top_plate_body(style); top_logo(style); }

module base_plate() vent_panel([plate_in[0] + 6, plate_in[1] + 6], 3, 14, 2, 14);

// --- side panels -----------------------------------------------------------
module side_panel(n = seg_max, idx = 0) {  // flat, outer face at z = 0, magnet face at z = side_t
  size = [side_len, n * u - 2 * gap];
  band = [size[0] - 36, min(56, size[1] * 0.36)];
  vented = side_vents == "all" || (side_vents == "lower" && idx == 0);
  difference() {
    linear_extrude(side_t) rrect(size, 2);
    if (detail && vented) translate([18, 18, side_t]) mirror([0, 0, 1]) hex_field(band, side_t, band[1] / 2);
    if (vented) translate([18, 18, 0]) retainer_holes(band, 0, side_t);
    translate([size[0] / 2 - 15, size[1] - 17, -1]) linear_extrude(side_t + 2) rrect([30, 7], 3.49); // finger slot
    for (y = [side_overlap / 2, size[0] - side_overlap / 2], z = [40, n * u - 40]) {   // match post_piece
      if (side == "magnet") translate([y, z - gap + (z < n * u / 2 ? 12 : -12), side_t - magnet_h + 0.01]) cylinder(d = magnet_d, h = magnet_h);
      if (side == "bolt") translate([y, z - gap, -1]) {
        cylinder(d = bolt_hole, h = side_t + 2);
        cylinder(d = head_d, h = 1 + side_t - flange);  // counterbore leaves the 3 mm flange
      }
    }
  }
}

// --- gear ----------------------------------------------------------------------
// HP Mini faceplate: two ears, top and bottom bars with stiffening ribs, a window that shows
// the whole PC face (3 mm lip each side stops it), and two short ledges under the PC's front
// corners. Mostly air: about a third of the plastic of a full faceplate.
module hp_front() {
  win = [pc_w - 6, 32];
  wx = (W - win[0]) / 2;
  wz = z0 + (panel_h - win[1]) / 2;   // window centred: equal top and bottom bars
  lz = pc_lift;
  difference() {
    union() {
      translate([px, plate_t, z0]) rotate([90, 0, 0]) linear_extrude(plate_t) rrect([plate_w, panel_h], 2);
      for (z = [z0, z0 + panel_h - 2]) translate([post_w + 0.5, plate_t, z]) cube([inner_w - 1, 8, 2]); // ribs
      for (x = [(W - pc_w) / 2 - 0.5, (W + pc_w) / 2 - 13.5])   // solid front ledges under the PC
        translate([x, plate_t, z0]) cube([14, 30, lz - z0]);
    }
    translate([wx, plate_t + 1, wz]) rotate([90, 0, 0]) linear_extrude(plate_t + 2) rrect(win, 3);
    translate([wx, plate_t - 1.6 + 0.01, wz]) rotate([90, 0, 0]) translate(win / 2) linear_extrude(1.61, scale = [(win[0] + 2.4) / win[0], (win[1] + 2.4) / win[1]]) translate(-win / 2) rrect(win, 3); // chamfered bezel
    for (z = [z0, z0 + panel_h]) translate([px - 1, -0.01, z]) rotate([0, 90, 0]) linear_extrude(plate_w + 2) polygon([[-0.8, 0], [0.8, 0], [0, 0.8]]); // edge chamfers
    for (x = ear_x, z = [hole_z[0], hole_z[2]]) translate([x, -1, z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = plate_t + 2);
  }
}

// Rear ledge (left; the right one is mirrored): a 3 mm flange on the BACK of the rear post,
// screwed from behind, and an arm reaching forward under the PC's rear corner with a stop.
module hp_rear_ledge() {
  by = rear_y + post_d + gap;           // flange sits on the back face of the rear post
  ax = post_w + 0.5;                    // arm runs just inside the post
  pc_back = plate_t + gap + pc_d;       // PC front rests against the faceplate lip
  y0 = pc_back - ledge_arm;
  difference() {
    union() {
      translate([px, by, z0]) cube([ax + 14 - px, flange, 28]);               // flange
      translate([ax, y0, z0]) cube([14, by - y0 + 0.01, pc_lift - z0]);       // solid shelf
      translate([ax, pc_back + 0.5, z0]) cube([14, 3, pc_lift - z0 + 10]);    // stop behind the PC
      translate([ax, pc_back + 0.5, z0]) cube([3, by - pc_back - 0.5, 28]);   // brace to the flange
      translate([ax, by, z0]) rotate([90, 0, 0]) linear_extrude(by - pc_back - 3.5)  // gusset
        polygon([[3, 0], [14, 0], [3, 22]]);
    }
    for (z = [hole_z[0], hole_z[1]]) translate([hole_x, by - 1, z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = flange + 2);
  }
}

// Blank faceplate, n U, with the vent pattern.
module blank(n = 1) {
  h = n * u - 0.8;
  difference() {
    translate([px, plate_t, z0]) rotate([90, 0, 0]) vent_panel([plate_w, h], plate_t, 15, 2, 5, [], n == 1 ? 5 : 8, $hex_d = n == 1 ? 6.5 : hex_d);
    for (z = [z0, z0 + h]) translate([px - 1, -0.01, z]) rotate([0, 90, 0]) linear_extrude(plate_w + 2) polygon([[-0.8, 0], [0.8, 0], [0, 0.8]]); // edge chamfers
    for (k = [0 : n - 1], x = ear_x, z = [hole_z[0], hole_z[2]])
      translate([x, -1, k * u + z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = plate_t + 2);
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
module foot() if (feet_h > 0) difference() {
  linear_extrude(feet_h) rrect([30, cb + lip_t], corner_r);
  translate([a_x, a_y + lip_t, -1]) cylinder(d = head_d + 1, h = feet_h - 2 + 1);
}

// Rear cover, n U: sits behind the rear posts on cups at the free hole of each U (38.1 mm;
// the HP ledges use the other two). The cup floor is the 3 mm flange, so an M6 x 12 still
// clamps 6 mm. Cable slot with flexible comb fingers along the bottom edge.
module rear_cover(n = 4, slot = true) {
  h = n * u - 0.8;
  cup_d = 14;
  difference() {
    union() {
      translate([px, 0, z0]) cube([plate_w, 3, h]);
      for (k = [0 : n - 1], x = ear_x) translate([x, 0, k * u + hole_z[2]]) rotate([-90, 0, 0]) cylinder(d = cup_d, h = 3 + flange);
    }
    for (k = [0 : n - 1], x = ear_x) translate([x, 0, k * u + hole_z[2]]) rotate([-90, 0, 0]) {
      translate([0, 0, -1]) cylinder(d = bolt_hole, h = 10);
      translate([0, 0, -1]) cylinder(d = head_d, h = 1 + 3);  // head sits in the cup
    }
    if (slot) for (i = [0 : 2]) translate([W / 2 - 66 + i * 46, 4, z0 + 7]) rotate([90, 0, 0]) linear_extrude(6) rrect([40, 14], 6.99); // cable slots
    if (detail) translate([px + 22, 0, z0 + 34]) rotate([90, 0, 0]) mirror([0, 0, 1]) hex_field([plate_w - 44, h - 48], 3, 8);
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
    if (!rear) translate([x_right ? W : 0, front_y, 0]) mirror([x_right ? 1 : 0, 0, 0]) post_piece(n, b, t);
    else translate([x_right ? W : 0, rear_y + post_d, 0]) mirror([x_right ? 1 : 0, 0, 0]) mirror([0, 1, 0]) post_piece(n, b, t);
}

module posts() for (i = [0 : n_seg - 1], r = [false, true], rear = [false, true]) place_post(i, r, rear);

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
  translate([x * W, y * (rack_d + 2 * lip_t), -beam_h - feet_h]) mirror([x, 0, 0]) mirror([0, y, 0]) foot();

module rear_covers() if (rear == "cover") for (i = [0 : n_seg - 1]) {
  n = segs[i] - (i == n_seg - 1 ? 1 : 0);  // the top U is the switch tray
  if (n > 0) translate([0, rear_y + post_d + gap + 3 + flange, seg_start[i] * u]) mirror([0, 1, 0]) rear_cover(n);
}

module side_panels() if (side != "none") for (i = [0 : n_seg - 1]) {
  z = seg_start[i] * u + gap;
  translate([0, side_y0, z]) rotate([90, 0, 90]) side_panel(segs[i], i);
  translate([W, side_y0, z]) rotate([90, 0, 90]) mirror([0, 0, 1]) side_panel(segs[i], i);
}

module frame() { posts(); frames(); plates(); side_panels(); feet(); rear_covers(); }

module hp_set() { hp_front(); hp_rear_ledge(); translate([W, 0, 0]) mirror([1, 0, 0]) hp_rear_ledge(); }

// Every frame screw, in post coordinates (front-left post piece), for the fit checks.
module post_screws(n, bottom, top) {
  for (e = [if (bottom) 0, if (top) 1]) {
    ez = e == 1 ? n * u : 0;
    dir = e == 1 ? -1 : 1;
    translate([a_x, a_y, e == 1 ? ez + flange - bolt_len : -flange]) cylinder(d = 6, h = bolt_len);  // head on the beam flange
    translate([a_x, a_y, e == 1 ? ez + flange : -flange - 3.3]) cylinder(d = 10.5, h = 3.3);
    translate([b_x, post_d + gap + flange, ez + dir * b_z]) rotate([90, 0, 0]) cylinder(d = 6, h = bolt_len);
    translate([b_x, post_d + gap + flange, ez + dir * b_z]) rotate([-90, 0, 0]) cylinder(d = 10.5, h = 3.3);
  }
  if (!bottom) translate([b_x, post_d, 8]) { rotate([90, 0, 0]) cylinder(d = 6, h = bolt_len); rotate([-90, 0, 0]) cylinder(d = 10.5, h = 3.3); }
  if (side == "bolt") for (z = [40, n * u - 40]) translate([0, post_d - side_overlap / 2, z]) {
    rotate([0, 90, 0]) cylinder(d = 6, h = bolt_len);
    rotate([0, -90, 0]) cylinder(d = 10.5, h = 3.3);
  }
}

module frame_screws() for (i = [0 : n_seg - 1], r = [false, true], rear = [false, true]) {
  n = segs[i]; b = i == 0; t = i == n_seg - 1;
  translate([0, 0, seg_start[i] * u])
    if (!rear) translate([r ? W : 0, front_y, 0]) mirror([r ? 1 : 0, 0, 0]) post_screws(n, b, t);
    else translate([r ? W : 0, rear_y + post_d, 0]) mirror([r ? 1 : 0, 0, 0]) mirror([0, 1, 0]) post_screws(n, b, t);
}

// Every gear screw as installed in a slot holding an HP Mini.
module gear_screws() {
  for (x = ear_x, z = [hole_z[0], hole_z[2]]) translate([x, 0, z]) {
    rotate([-90, 0, 0]) cylinder(d = 6, h = bolt_len);
    rotate([90, 0, 0]) cylinder(d = 10.5, h = 3.3);
  }
  for (x = ear_x, z = [hole_z[0], hole_z[1]]) translate([x, rear_y + post_d + gap + flange, z]) {
    rotate([90, 0, 0]) cylinder(d = 6, h = bolt_len);
    rotate([-90, 0, 0]) cylinder(d = 10.5, h = 3.3);
  }
}

// Bill of materials for the chosen height and options.
module bom(servers = 5, blanks = 0) {
  corner = 16;
  splice = 4 * (n_seg - 1);
  panels = side == "none" ? 0 : 2 * n_seg;
  side_bolts = side == "bolt" ? panels * 4 : 0;
  gear = servers * 8 + blanks * 4 + 4;   // blanks: 4 screws per U; + the switch tray
  screws = corner + splice + side_bolts + gear;
  echo(str("BOM ", rack_u, "U: ", screws, " x M6x12 button head + ", screws, " x M6 square nut",
           side == "magnet" ? str(", ", panels * 4 * 2, " x 6x2 mm magnets") : ""));
}
