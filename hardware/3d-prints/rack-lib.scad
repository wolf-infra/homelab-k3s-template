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
post_w = 21;           // post width (x)
post_d = 26;           // post depth (y)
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
side_t = 4;
side_overlap = 8;      // how far a panel laps onto each post
magnet_d = 6.2;        // 6 x 3 mm disc magnets
magnet_h = 3.2;

/* [Style] */
vents = "fade";        // [fade, radial, band, full, solid] honeycomb: which cells are open
fade_cut = 0.45;       // fade/radial/band: how much of the area is open (0..1)
fade_jitter = 0.18;    // how ragged the edge between open and closed cells is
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
rear_y = front_y + rack_d - post_d;   // rear posts
px = (W - plate_w) / 2;               // faceplate left edge
hole_x = px + 6;                      // rack holes sit 6 mm in from the faceplate edge
corner_x = post_w / 2;
ear_x = [hole_x, W - hole_x];
corner_by = 17;                       // corner screw, from a post's wall face
side_y0 = front_y + post_d - side_overlap;
side_y1 = rear_y + side_overlap;
side_len = side_y1 - side_y0;
plate_in = [inner_w - 1, rack_d - 2 * post_d - 1]; // inset top/base plate
panel_h = u - 0.8;                    // EIA: a 1U panel is 0.79 mm short
z0 = (u - panel_h) / 2;

function fits_bed(footprint, h) =
  let(m = 2 * bed_margin, a = max(footprint), b = min(footprint), s = min(bed[0], bed[1]) - m)
  h <= bed[2] && ((a <= max(bed[0], bed[1]) - m && b <= s) || (a + b) / sqrt(2) <= s);

// --- checks ----------------------------------------------------------------
assert(clamp + nut_t - 0.6 <= bolt_len, "screw too short for a full nut");
assert(pc_w + 2 < inner_w, "PC too wide for the opening");
assert(pc_d + 3 <= rack_d - 2 * post_d, "PC too deep for the rack");
assert(fits_bed([post_w, post_d], seg_max * u), "post piece doesn't fit: lower seg_max");
assert(fits_bed([W, post_d], beam_h), str("cross beam (", W, " mm) doesn't fit the printer"));
assert(fits_bed([rack_d, post_w], beam_h), str("side beam (", rack_d, " mm) doesn't fit the printer"));
assert(fits_bed(plate_in, 3), "top/base plate doesn't fit the printer");
assert(fits_bed([side_len, seg_max * u], side_t), str("side panel (", side_len, " mm) doesn't fit: lower rack_d or seg_max"));
assert(fits_bed([plate_w, 2 * u], plate_t), "2U blank doesn't fit the printer: lower plate_w");
assert(hole_x + nut_w / 2 < post_w + 1 && hole_x > px + 5, "rack holes must land on the posts");
assert(fits_bed([plate_w, panel_h], plate_t + 30), "HP faceplate doesn't fit the printer");

// --- 2D helpers --------------------------------------------------------------
module rrect(size, r) offset(r) offset(-r) square(size);

// Hexagon cells over `size`, kept if fully inside the rounded area. open=true returns the
// through-cells, open=false the closed ones (cut 1 mm deep as decoration). Styles:
//   fade    open cells gather in one corner and dissolve towards the opposite one
//   radial  open in the middle, dissolving outwards
//   band    a horizontal band of open cells
//   full    every cell open        solid  no cells at all
function cell_open(x, y, size, r) =
  vents == "full" ? true :
  vents == "solid" ? false :
  let(t = vents == "radial" ? norm([x / size[0] - 0.5, y / size[1] - 0.5]) * 1.41
        : vents == "band" ? abs(y / size[1] - 0.5) * 2
        : (x / size[0] + y / size[1]) / 2)
  t + (r - 0.5) * 2 * fade_jitter < fade_cut;

module hex_cells(size, open = true, r = 10) {
  dx = hex_d * sqrt(3) / 2 + hex_web;
  dy = dx * sqrt(3) / 2;
  nx = ceil(size[0] / dx) + 1;
  ny = ceil(size[1] / dy) + 1;
  rnd = rands(0, 1, (nx + 1) * (ny + 1), seed);
  intersection() {
    offset(-hex_web) rrect(size, r);
    for (j = [0 : ny], i = [0 : nx]) {
      x = i * dx + (j % 2) * dx / 2;
      y = j * dy;
      if (cell_open(x, y, size, rnd[j * nx + i]) == open) translate([x, y]) rotate(30) circle(d = hex_d, $fn = 6);
    }
  }
}

// Flat panel `size` x t with a vent area (inset `border`) on its +z face.
module vent_panel(size, t, border = 12, r = 2, area_r = 10) {
  area = [size[0] - 2 * border, size[1] - 2 * border];
  difference() {
    linear_extrude(t) rrect(size, r);
    if (detail && vents != "solid") translate([border, border, 0]) {
      translate([0, 0, -1]) linear_extrude(t + 2) hex_cells(area, true, area_r);
      translate([0, 0, t - 1]) linear_extrude(2) hex_cells(area, false, area_r);
    }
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
  deep = wall + nut_t + 3;  // screw hole runs past the nut for the screw tip
  sx = 11.8;                // splice screw, x
  difference() {
    union() {
      rounded_bar([post_w, post_d, n * u]);
      if (!top) translate([5.4, 10, n * u]) cube([12.8, 12.8, 15.6]);  // splice tongue
    }
    // rack holes + square nuts behind a 3 mm wall (nuts slide in from the inner face)
    for (k = [0 : n - 1], z = hole_z) {
      translate([hole_x, -1, k * u + z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = deep + 1);
      translate([hole_x, wall, k * u + z]) nut_slot_y(post_w);
    }
    // frame corners: nut pocket open at the post end, under the 6 mm of beam laps
    for (e = [if (top) n * u - nut_t, if (bottom) -1]) {
      translate([corner_x - nut_w / 2, corner_by - nut_w / 2, e]) cube([nut_w, nut_w, nut_t + 1]);
      translate([corner_x, corner_by, e == -1 ? nut_t - 1 : e - 3]) cylinder(d = bolt_hole, h = 4);
    }
    // splice, upper piece: socket at the bottom, screw from the back face through a 3 mm wall
    if (!bottom) {
      translate([5.2, 9.8, -1]) cube([13.2, 13.2, 17]);
      translate([sx, post_d + 1, 8]) rotate([90, 0, 0]) cylinder(d = bolt_hole, h = wall + 2);
    }
    // splice, lower piece: nut slot in the tongue (open at the top) behind its 3 mm back wall
    if (!top) {
      translate([sx - nut_w / 2, 22.8 - wall - nut_t, n * u + 8 - nut_w / 2]) cube([nut_w, nut_t, 20]);
      translate([sx, 23, n * u + 8]) rotate([90, 0, 0]) cylinder(d = bolt_hole, h = 14);
    }
    // side panel recess on the outer face: a magnet pocket and a bolt + nut slot at each end
    translate([-1, post_d - side_overlap, -1]) cube([side_t + 1, side_overlap + 1, n * u + 2]);
    for (z = [24, n * u - 24]) {
      translate([side_t - 0.01, post_d - side_overlap / 2, z + 12]) rotate([0, 90, 0]) cylinder(d = magnet_d, h = magnet_h);
      translate([side_t - 1, post_d - side_overlap / 2, z]) rotate([0, 90, 0]) cylinder(d = bolt_hole, h = deep + 1);
      translate([side_t + wall, post_d - side_overlap / 2 - nut_w / 2, z - nut_w / 2]) cube([nut_t, side_overlap / 2 + nut_w / 2 + 1, nut_w]);
    }
  }
}

// --- frame ends ------------------------------------------------------------
// Top frame in local coordinates (z = 0 sits on the posts). At each corner the side beam is a
// 3 mm lap on the post and the cross beam sits on it with a 3 mm flange at the bottom of a
// counterbore: one M6 x 12 clamps both into the post's corner nut.
corner_pts = [for (x = [corner_x, W - corner_x], y = [front_y + corner_by, rear_y + post_d - corner_by]) [x, y]];

module cross_beam(y) {  // front or back beam, full width
  difference() {
    translate([0, y, 0]) rounded_bar([W, post_d, beam_h]);
    for (x = [0, W - post_w]) translate([x - 1, y - 1, -1]) cube([post_w + 1 + (x > 0 ? 1 : 0), post_d + 2, wall + 1]);
    for (p = corner_pts) if (abs(p[1] - y - post_d / 2) < post_d) {
      translate([p[0], p[1], -1]) cylinder(d = bolt_hole, h = beam_h + 2);
      translate([p[0], p[1], wall + flange]) cylinder(d = head_d, h = beam_h);
    }
    translate([post_w, y + (y < rear_y ? post_d - 3 : 0), beam_h - 3]) cube([inner_w, 3.01, 4]); // plate rebate
  }
}

module side_beam(x, grip = true) {  // runs front to back; thin laps at both corners
  difference() {
    translate([x, front_y, 0]) rounded_bar([post_w, rack_d, beam_h]);
    for (y = [front_y, rear_y]) translate([x - 1, y - 1, wall]) cube([post_w + 2, post_d + 2, beam_h]);
    for (p = corner_pts) if (abs(p[0] - x - post_w / 2) < post_w) translate([p[0], p[1], -1]) cylinder(d = bolt_hole, h = wall + 2);
    translate([x + (x < W / 2 ? post_w - 3 : 0), front_y + post_d, beam_h - 3]) cube([3.01, rack_d - 2 * post_d, 4]); // plate rebate
    if (grip) translate([x < W / 2 ? x - 1 : x + post_w - 3, front_y + rack_d / 2 - 35, beam_h / 2 - 3.5]) cube([4, 70, 7]);
  }
}

module frame_end(grip = true) {
  for (y = [front_y, rear_y]) cross_beam(y);
  for (x = [0, W - post_w]) side_beam(x, grip);
}

// Top/base plate: rests in the 3 mm rebates of the four beams.
module top_plate(style = top_style) {
  size = [plate_in[0] + 6, plate_in[1] + 6];
  t = 3;
  if (style == "honeycomb") vent_panel(size, t, 14, 2, 14);
  else difference() {
    union() {
      if (style == "grill-logo") vent_panel(size, t, 14, 2, 14);
      else linear_extrude(t) rrect(size, 2);
      // solid medallion behind the logo in the grill
      if (style == "grill-logo") translate([size[0] / 2, size[1] / 2, 0])
        linear_extrude(t) offset(6) hull() logo2d();
    }
    if (detail) translate([size[0] / 2, size[1] / 2, t - 0.8]) linear_extrude(1) logo2d(); // 0.8 mm deep: fill or paint
  }
}

module base_plate() vent_panel([plate_in[0] + 6, plate_in[1] + 6], 3, 14, 2, 14);

// --- side panels -----------------------------------------------------------
module side_panel(n = seg_max) {  // flat, outer face at z = 0, magnet face at z = side_t
  size = [side_len, n * u - 2 * gap];
  band = [size[0] - 40, min(50, size[1] / 3)];  // vent band low on each panel, like R3
  difference() {
    linear_extrude(side_t) rrect(size, 2);
    if (detail && vents != "solid") translate([20, 16, 0]) {
      translate([0, 0, -1]) linear_extrude(side_t + 2) hex_cells(band, true, band[1] / 2 - 1);
      translate([0, 0, -1]) linear_extrude(2) hex_cells(band, false, band[1] / 2 - 1);
    }
    translate([size[0] / 2 - 15, size[1] - 16, -1]) linear_extrude(side_t + 2) rrect([30, 7], 3.4); // finger slot
    for (y = [side_overlap / 2, size[0] - side_overlap / 2], z = [24, n * u - 24]) {
      if (side == "magnet") translate([y, z - gap + 12, side_t - magnet_h + 0.01]) cylinder(d = magnet_d, h = magnet_h);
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
  win = [pc_w - 6, pc_h - 2];
  wx = (W - win[0]) / 2;
  lz = pc_lift;
  difference() {
    union() {
      translate([px, 0, z0]) cube([plate_w, plate_t, panel_h]);
      for (z = [z0, z0 + panel_h - 2]) translate([post_w + 0.5, plate_t, z]) cube([inner_w - 1, 8, 2]); // ribs
      for (x = [(W - pc_w) / 2 - 0.5, (W + pc_w) / 2 - 13.5]) {  // front ledges
        translate([x, plate_t, lz - 2.5]) cube([14, 30, 2.5]);
        translate([x + 5.5, plate_t, z0]) cube([3, 30, lz - 2.5 - z0]);
      }
    }
    translate([wx, -1, lz + 1]) cube([win[0], plate_t + 2, win[1]]);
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
      translate([0, by, z0]) cube([ax + 14, flange, 28]);                    // flange
      translate([ax, y0, pc_lift - 2.5]) cube([14, by - y0 + 0.01, 2.5]);    // shelf
      translate([ax, y0, z0]) cube([3, by - y0 + 0.01, pc_lift - 2.5 - z0 + 0.01]); // web
      translate([ax, pc_back + 0.5, pc_lift]) cube([14, 3, 10]);             // stop behind the PC
      translate([ax, pc_back + 0.5, z0]) cube([3, by - pc_back - 0.5, 28]);  // brace to the flange
    }
    for (z = [hole_z[0], hole_z[1]]) translate([hole_x, by - 1, z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = flange + 2);
  }
}

// Blank faceplate, n U, with the vent pattern.
module blank(n = 1) {
  h = n * u - 0.8;
  difference() {
    translate([px, plate_t, z0]) rotate([90, 0, 0]) vent_panel([plate_w, h], plate_t, 13, 2, 6);
    for (k = [0 : n - 1], x = ear_x, z = [hole_z[0], hole_z[2]])
      translate([x, -1, k * u + z]) rotate([-90, 0, 0]) cylinder(d = bolt_hole, h = plate_t + 2);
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
  mirror([0, 0, 1]) frame_end(false);
}

module plates() {
  translate([post_w - 2.5, front_y + post_d - 2.5, H + beam_h - 3]) top_plate();
  translate([post_w - 2.5, front_y + post_d - 2.5, -beam_h]) base_plate();
}

module side_panels() if (side != "none") for (i = [0 : n_seg - 1]) {
  z = seg_start[i] * u + gap;
  translate([0, side_y0, z]) rotate([90, 0, 90]) side_panel(segs[i]);
  translate([W, side_y0, z]) rotate([90, 0, 90]) mirror([0, 0, 1]) side_panel(segs[i]);
}

module frame() { posts(); frames(); plates(); side_panels(); }

module hp_set() { hp_front(); hp_rear_ledge(); translate([W, 0, 0]) mirror([1, 0, 0]) hp_rear_ledge(); }

// Every gear screw as installed in a slot holding an HP Mini.
module gear_screws() {
  for (x = ear_x, z = [hole_z[0], hole_z[2]]) translate([x, 0, z]) rotate([-90, 0, 0]) cylinder(d = 6, h = bolt_len);
  for (x = ear_x, z = [hole_z[0], hole_z[1]]) translate([x, rear_y + post_d + gap + flange, z]) rotate([90, 0, 0]) cylinder(d = 6, h = bolt_len);
}

// Bill of materials for the chosen height and options.
module bom(servers = 5, blanks = 0) {
  corner = 8;
  splice = 4 * (n_seg - 1);
  panels = side == "none" ? 0 : 2 * n_seg;
  side_bolts = side == "bolt" ? panels * 4 : 0;
  gear = servers * 8 + blanks * 4;
  screws = corner + splice + side_bolts + gear;
  echo(str("BOM ", rack_u, "U: ", screws, " x M6x12 button head + ", screws, " x M6 square nut",
           side == "magnet" ? str(", ", panels * 4 * 2, " x 6x3 mm magnets") : ""));
}
