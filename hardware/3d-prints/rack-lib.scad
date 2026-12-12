// Shared dimensions + modules for the printed rack. No geometry at top level: include it
// from mini-pc-tray.scad, rack-frame.scad and fit-check.scad.
//
// A cabinet-style rack (inspired by PrintableRacks R3, our own geometry): four rounded corner
// posts, a framed top and base with inset honeycomb plates, and lift-off honeycomb side panels
// held by magnets. Narrowed so EVERY part prints in one piece on a 210 x 210 mm bed (Anycubic
// Mega Pro); long beams and tray panels print on the diagonal. Keeps 1U = 44.45 mm and the
// EIA hole spacing; 184 mm between the posts (a 177 mm mini PC fits).
// Axes: x = width, y = depth (front at y = 0), z = height.

/* [Printer] */
bed = [210, 210, 205]; // build volume x, y, z (Anycubic Mega Pro)
bed_margin = 3;        // keep parts this far from each bed edge

/* [Rack] */
rack_u = 8;            // rack height in U (any height: posts and side panels split by themselves)
seg_max = 4;           // longest post / side panel piece in U (4U fits a 210 mm bed)
u = 44.45;             // 1U
inner_w = 184;         // opening between the posts
post = 20;             // post cross-section (square, rounded)
post_r = 3;            // rounding on the post and beam edges
hole_z = [6.35, 22.225, 38.1]; // EIA hole positions inside each U
screw_d = 4.5;         // M4 clearance in tray panels and tabs
insert_d = 5.6;        // M4 heat-set insert hole in the posts
insert_depth = 6.5;
rod_d = 4.5;           // M4 threaded rod through each post, clamping posts + frames
nut_recess_d = 9;      // counterbore for the rod nut in the top and base frames
beam_h = 14;           // top and base frame height
frame_plate_t = 3;     // inset honeycomb plates in the top and base
side_t = 4;            // side panel thickness (sits flush in a recess on the posts)
side_overlap = 8;      // how far a side panel laps onto each post (magnets live there)
magnet_d = 6.2;        // 6 x 2 mm disc magnets
magnet_h = 2.2;

/* [Honeycomb] */
hex_d = 8;             // hexagon size across corners
hex_web = 2;           // material between hexagons
hex_border = 12;       // solid rim around a honeycomb area

/* [Device on the tray] (defaults: HP EliteDesk/ProDesk G3/G4 Mini) */
pc_w = 177;
pc_d = 175;
pc_h = 34;
pc_align = "right"; // [left, right] which side the device (and its window) sits on
pc_window_w = 105;  // front opening over the device face; measure where YOUR ports/button are

/* [Tray] */
panel_t = 4;
panel_h = u - 0.8;  // EIA: a 1U panel is 0.79 mm short so stacked panels never touch
floor_t = 2.4;
wall = 2;
lip_h = 8;
tab_t = 3;          // rear tabs, screwed to the rear posts
clr = 0.5;
vent_border = 15;

/* [Nameplate + LED] */
plate_w = 55;
plate_h = 14;
plate_t = 1.6;
plate_clr = 0.15; // friction fit: tune for your printer
lens_d = 5;
pixel_pocket = 10.5;
pixel_depth = 2.5;
gap = 2;

$fn = 40;

// --- derived ---------------------------------------------------------------
rack_w = inner_w + 2 * post;          // outer width = tray panel width
rack_h = rack_u * u;
// Split rack_u into near-equal pieces of at most seg_max U: 8 -> [4, 4], 6 -> [3, 3], 5 -> [3, 2].
n_seg = ceil(rack_u / seg_max);
segs = [for (i = [0 : n_seg - 1]) floor(rack_u / n_seg) + (i < rack_u % n_seg ? 1 : 0)];
function sum_to(v, i) = i <= 0 ? 0 : v[i - 1] + sum_to(v, i - 1);
seg_start = [for (i = [0 : n_seg - 1]) sum_to(segs, i)];
ear_x = [post / 2, rack_w - post / 2]; // hole columns
in_x0 = post + clr;
in_x1 = rack_w - post - clr;
pc_x1 = in_x1 - wall - clr;
pc_x0 = pc_x1 - pc_w;
pc_y0 = panel_t + pixel_depth + clr;
tray_len = pc_y0 + pc_d + clr + wall; // front of panel to back of the rear tabs
fit_gap = 0.2;                        // modelled gap where parts press together
front_y = panel_t + fit_gap;          // front posts sit right behind the tray panels
rear_y = tray_len + fit_gap;          // rear tabs bear on the rear posts' front face
rack_d = rear_y + post - front_y;     // outer depth of the frame
post_y = [front_y, rear_y];
side_y0 = front_y + post - side_overlap; // side panel span
side_y1 = rear_y + side_overlap;
win_x0 = pc_x1 - pc_window_w;
pocket_w = plate_w + 2 * plate_clr;
pocket_h = plate_h + 2 * plate_clr;
plate_x0 = post + gap;
lens_x = plate_x0 + pocket_w + gap + pixel_pocket / 2;
mid_z = panel_h / 2;
z0 = (u - panel_h) / 2;               // panel bottom inside its U

// A part fits if its footprint fits the bed straight or on the diagonal, and it fits in Z.
function fits_bed(footprint, h) =
  let(m = 2 * bed_margin, a = max(footprint), b = min(footprint),
      s = min(bed[0], bed[1]) - m)
  h <= bed[2] && ((a <= max(bed[0], bed[1]) - m && b <= s) || (a + b) / sqrt(2) <= s);

// --- checks (every file that includes this one runs them) ------------------
assert(pc_h + floor_t < panel_h, "device too tall for 1U");
assert(pc_x0 - clr - wall >= in_x0, str("device too wide: the opening fits ", inner_w - 2 * (2 * clr + wall), " mm"));
assert(lens_x + pixel_pocket / 2 + 1.2 + gap <= win_x0,
       "nameplate + LED don't fit beside the window: shrink pc_window_w or plate_w");
assert(insert_depth + rod_d / 2 < post / 2, "insert holes would break into the rod channel");
assert(side_t + 1 < post / 2 - insert_d / 2, "side panel recess would break into the insert holes");
// Trays print front-face down: footprint = the panel, height = the tray length.
assert(fits_bed([rack_w, panel_h], tray_len), str("tray (", rack_w, " x ", tray_len, " mm) doesn't fit the printer"));
assert(fits_bed([post, post], seg_max * u) || fits_bed([seg_max * u, post], post), "post piece doesn't fit: lower seg_max");
assert(fits_bed([rack_w, post], beam_h), str("cross beam (", rack_w, " mm) doesn't fit the printer"));
assert(fits_bed([rack_d, post], beam_h), str("side beam (", rack_d, " mm) doesn't fit the printer"));
assert(fits_bed([inner_w, rack_d - 2 * post], frame_plate_t), "top/base plate doesn't fit the printer");
assert(fits_bed([side_y1 - side_y0, seg_max * u], side_t), "side panel doesn't fit: lower seg_max");

// --- helpers ---------------------------------------------------------------
module rrect(w, h, r) {  // 2D rounded rectangle at the origin
  offset(r) offset(-r) square([w, h]);
}

module honeycomb(w, h) {  // 2D hexagon holes filling w x h
  dx = (hex_d * sqrt(3) / 2) + hex_web;
  dy = dx * sqrt(3) / 2;
  intersection() {
    square([w, h]);
    for (j = [0 : ceil(h / dy)], i = [0 : ceil(w / dx)])
      translate([i * dx + (j % 2) * dx / 2, j * dy]) rotate(30) circle(d = hex_d, $fn = 6);
  }
}

// A flat panel w x h x t with a rounded-rect honeycomb area inset by hex_border.
module honey_panel(w, h, t, r = 2) {
  linear_extrude(t) difference() {
    rrect(w, h, r);
    intersection() {
      translate([hex_border, hex_border]) rrect(w - 2 * hex_border, h - 2 * hex_border, 6);
      translate([hex_border, hex_border]) honeycomb(w - 2 * hex_border, h - 2 * hex_border);
    }
  }
}

module rounded_bar(size) {  // bar with rounded vertical edges
  linear_extrude(size[2]) rrect(size[0], size[1], post_r);
}

// --- parts -----------------------------------------------------------------
module tray() {
  module body() {
    difference() {
      union() {
        translate([0, 0, z0]) cube([rack_w, panel_t, panel_h]);           // front panel
        translate([in_x0, 0, z0]) cube([in_x1 - in_x0, tray_len, floor_t]); // floor
        for (x = [pc_x0 - clr - wall, pc_x1 + clr])                         // side guides
          translate([x, 0, z0]) cube([wall, tray_len, lip_h]);
        translate([pc_x0 - clr - wall, tray_len - wall, z0])                // back stop
          cube([pc_w + 2 * (clr + wall), wall, lip_h]);
        for (x = [side_t + clr, pc_x1 + clr])                               // rear tabs
          translate([x, tray_len - tab_t, z0])
            cube([x < pc_x0 ? pc_x0 - clr - x : rack_w - side_t - clr - x, tab_t, panel_h]);
        translate([lens_x - pixel_pocket / 2 - 1.2, panel_t, z0 + mid_z - pixel_pocket / 2 - 1.2])
          cube([pixel_pocket + 2.4, pixel_depth, pixel_pocket + 2.4]);      // pixel holder
      }
      translate([win_x0, -1, z0 + floor_t + 1]) cube([pc_window_w, panel_t + 2, pc_h - 2]);
      translate([plate_x0, -1, z0 + mid_z - pocket_h / 2]) cube([pocket_w, plate_t + 1, pocket_h]);
      translate([plate_x0 + 5, -1, z0 + mid_z - pocket_h / 2 + 3]) cube([pocket_w - 10, panel_t + 2, pocket_h - 6]);
      translate([lens_x, -1, z0 + mid_z]) rotate([-90, 0, 0]) cylinder(d = lens_d, h = panel_t + 2);
      translate([lens_x - pixel_pocket / 2, panel_t, z0 + mid_z - pixel_pocket / 2])
        cube([pixel_pocket, pixel_depth + 1, pixel_pocket]);
      for (x = ear_x, z = [hole_z[0], hole_z[2]], y = [0, tray_len - tab_t])
        translate([x, y - 1, z]) rotate([-90, 0, 0]) cylinder(d = screw_d, h = max(panel_t, tab_t) + 2);
      translate([pc_x0 + vent_border, pc_y0 + vent_border, z0 - 1])
        cube([pc_w - 2 * vent_border, pc_d - 2 * vent_border, floor_t + 2]);
    }
  }
  // The window, nameplate and LED are laid out for a right-aligned device; mirror for left.
  if (pc_align == "left") translate([rack_w, 0, 0]) mirror([1, 0, 0]) body();
  else body();
}

// One post segment at the origin, for the LEFT side (side panel recess on x = 0). The right
// posts are the same part mirrored. Holes face -y: front posts take the tray panels, rear
// posts the rear tabs. `front` picks which edge the side-panel recess is on.
module post_segment(n = seg_max, front = true) {
  ry = front ? post - side_overlap : 0;
  difference() {
    rounded_bar([post, post, n * u]);
    for (k = [0 : n - 1], z = hole_z)
      translate([post / 2, -1, k * u + z]) rotate([-90, 0, 0]) cylinder(d = insert_d, h = insert_depth + 1);
    translate([post / 2, post / 2, -1]) cylinder(d = rod_d, h = n * u + 2);
    // side panel recess + magnet pockets
    translate([-1, front ? ry : -1, -1]) cube([side_t + 1, side_overlap + 1, n * u + 2]);
    for (zz = [20, n * u - 20])
      translate([side_t - 0.01, ry + side_overlap / 2, zz]) rotate([0, 90, 0]) cylinder(d = magnet_d, h = magnet_h);
  }
}

// Top frame in local coordinates (z = 0 sits on the posts). Cross beams (front/back) and side
// beams lap over each other at the corners; the rod nut sits in a counterbore at each corner.
// The base is the same frame flipped. `which` = "cross", "side" or "all".
module frame_end(which = "all", grip = true) {
  half = beam_h / 2;
  corners = [for (x = [0, rack_w - post], y = post_y) [x, y]];
  module laps(top) for (c = corners) translate([c[0] - 1, c[1] - 1, top ? half : -1]) cube([post + 2, post + 2, half + 1]);
  module ledge(x, y, w, d) translate([x, y, beam_h - frame_plate_t - 3]) cube([w, d, 3]);
  difference() {
    union() {
      if (which != "side") for (y = post_y) difference() {
        translate([0, y, 0]) rounded_bar([rack_w, post, beam_h]);
        laps(false);  // cross beams keep the upper half at the corners
      }
      if (which != "cross") for (x = [0, rack_w - post]) difference() {
        translate([x, front_y, 0]) rounded_bar([post, rack_d, beam_h]);
        laps(true);   // side beams keep the lower half at the corners
      }
      // ledges that carry the inset plate
      if (which != "side") for (y = [front_y + post, rear_y - 3]) ledge(post, y, inner_w, 3);
      if (which != "cross") for (x = [post, rack_w - post - 3]) ledge(x, front_y + post, 3, rear_y - front_y - post);
    }
    for (c = corners) {
      translate([c[0] + post / 2, c[1] + post / 2, -1]) cylinder(d = rod_d, h = beam_h + 2);
      translate([c[0] + post / 2, c[1] + post / 2, beam_h - 5]) cylinder(d = nut_recess_d, h = 6);
    }
    // finger grips moulded into the outer face of the top side beams
    if (grip && which != "cross") for (x = [-1, rack_w - 3])
      translate([x, front_y + rack_d / 2 - 30, beam_h / 2 - 3]) cube([4, 60, 6]);
  }
}

module frame_plate() {  // inset honeycomb plate for the top and base
  honey_panel(inner_w - 2 * clr, rear_y - front_y - post - 2 * clr, frame_plate_t, r = 1);
}

module side_panel(n = seg_max) {  // n U tall, laps onto both posts, lies flat (magnets face +z)
  w = side_y1 - side_y0;
  h = n * u - 2 * fit_gap;
  difference() {
    honey_panel(w, h, side_t);
    translate([w / 2 - 12, h - 14, -1]) linear_extrude(side_t + 2) rrect(24, 6, 3); // finger slot
    for (y = [side_overlap / 2, w - side_overlap / 2], z = [20 - fit_gap, h - 20 + fit_gap])
      translate([y, z, side_t - magnet_h]) cylinder(d = magnet_d, h = magnet_h + 1);
  }
}

// --- assembly (rack coordinates; z = 0 is the top of the base frame) -------
module posts() {
  for (i = [0 : n_seg - 1], f = [true, false]) {
    y = f ? front_y : rear_y;
    translate([0, y, seg_start[i] * u]) post_segment(segs[i], f);
    translate([rack_w, y, seg_start[i] * u]) mirror([1, 0, 0]) post_segment(segs[i], f);
  }
}

module frames() {
  translate([0, 0, rack_h]) frame_end();
  mirror([0, 0, 1]) frame_end(grip = false);
}

module plates() {
  for (z = [rack_h + beam_h - frame_plate_t, -beam_h])
    translate([post + clr, front_y + post + clr, z]) frame_plate();
}

// Panels stand in the post recesses with their magnet face inward.
module side_panels() {
  for (i = [0 : n_seg - 1]) {
    z = seg_start[i] * u + fit_gap;
    translate([side_t, side_y0, z]) rotate([90, 0, 90]) mirror([0, 0, 1]) side_panel(segs[i]);
    translate([rack_w - side_t, side_y0, z]) rotate([90, 0, 90]) side_panel(segs[i]);
  }
}

module frame() { posts(); frames(); plates(); side_panels(); }

// M4 screws as they'd sit in every slot: through the panel / rear tab into the post inserts.
module screws() {
  for (k = [0 : rack_u - 1], x = ear_x, z = [hole_z[0], hole_z[2]]) {
    translate([x, -2, k * u + z]) rotate([-90, 0, 0]) cylinder(d = 4, h = panel_t + insert_depth);
    translate([x, rear_y - tab_t - 2, k * u + z]) rotate([-90, 0, 0]) cylinder(d = 4, h = tab_t + insert_depth);
  }
}
