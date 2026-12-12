// Shared dimensions + modules for the narrow printed rack. No geometry at top level:
// include it from mini-pc-tray.scad, rack-frame.scad and fit-check.scad.
//
// The rack is sized so EVERY part prints in one piece on a 210 x 210 mm bed (Anycubic Mega
// Pro class). It keeps the 1U height (44.45 mm) and the EIA hole spacing, but not the
// 10-inch width: 204 mm overall, 184 mm between the posts (a 177 mm mini PC fits).
// Axes: x = width, y = depth (front at y = 0), z = height.

/* [Printer] */
bed = [210, 210, 205]; // build volume x, y, z (Anycubic Mega Pro)
bed_margin = 3;        // keep parts this far from each bed edge

/* [Rack] */
rack_u = 6;            // rack height in U (4 servers + switch + 1 spare)
seg_u = 3;             // posts are printed in segments of this many U
u = 44.45;             // 1U
rack_w = 204;          // overall width = one-piece panel width
ear = 10;              // post face width (holes in the middle)
post_d = 20;           // post depth (front to back)
hole_z = [6.35, 22.225, 38.1]; // EIA hole positions inside each U
screw_d = 3.4;         // M3 clearance in tray panels and tabs
insert_d = 4.0;        // M3 heat-set insert hole in the posts
insert_depth = 6;
rod_d = 4.5;           // M4 threaded rod through each post (clamps the frame)
cap_t = 5;             // top and bottom caps (plates)

/* [Device on the tray] (defaults: HP EliteDesk/ProDesk G3/G4 Mini) */
pc_w = 177;
pc_d = 175;
pc_h = 34;
pc_align = "right"; // [left, right] which side the device (and its window) sits on
pc_window_w = 105;  // front opening over the device face; measure where YOUR ports/button are (max 105 with the nameplate + LED)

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
inner_w = rack_w - 2 * ear;           // opening between the posts
ear_x = [ear / 2, rack_w - ear / 2];  // hole columns
in_x0 = ear + clr;
in_x1 = rack_w - ear - clr;
pc_x1 = in_x1 - wall - clr;
pc_x0 = pc_x1 - pc_w;
pc_y0 = panel_t + pixel_depth + clr;
tray_len = pc_y0 + pc_d + clr + wall; // front of panel to back of the rear tabs
fit_gap = 0.2;                        // modelled gap where parts press together
front_post_y = panel_t + fit_gap;     // posts sit right behind the tray panels
rear_post_y = tray_len + fit_gap;     // rear tabs bear on the rear posts' front face
rack_depth = rear_post_y + post_d - front_post_y; // cap depth
win_x0 = pc_x1 - pc_window_w;
pocket_w = plate_w + 2 * plate_clr;
pocket_h = plate_h + 2 * plate_clr;
plate_x0 = ear + gap;
lens_x = plate_x0 + pocket_w + gap + pixel_pocket / 2;
mid_z = panel_h / 2;
z0 = (u - panel_h) / 2;               // panel bottom inside its U
rod_pos = [for (x = ear_x, y = [front_post_y + post_d / 2, rear_post_y + post_d / 2]) [x, y]];

// A part fits if its footprint fits the bed (either way round) and its height fits Z.
function fits_bed(footprint, h) =
  let(m = 2 * bed_margin, a = max(footprint), b = min(footprint))
  a <= max(bed[0], bed[1]) - m && b <= min(bed[0], bed[1]) - m && h <= bed[2];

// --- checks (every file that includes this one runs them) ------------------
assert(pc_h + floor_t < panel_h, "device too tall for 1U");
assert(pc_x0 - clr - wall >= in_x0, str("device too wide: the opening fits ", inner_w - 2 * (2 * clr + wall), " mm"));
assert(lens_x + pixel_pocket / 2 + 1.2 + gap <= win_x0,
       "nameplate + LED don't fit beside the window: shrink pc_window_w or plate_w");
assert(insert_depth + rod_d / 2 < post_d / 2, "insert holes would break into the rod channel");
// Printed front-face down: the panel footprint is rack_w x panel_h, the tray length is the height.
assert(fits_bed([rack_w, panel_h], tray_len), str("tray (", rack_w, " x ", tray_len, " mm) doesn't fit the printer"));
assert(fits_bed([rack_w, rack_depth], cap_t), str("caps (", rack_w, " x ", rack_depth, " mm) don't fit the printer"));
assert(fits_bed([ear, post_d], seg_u * u) || fits_bed([seg_u * u, post_d], ear),
       str("a ", seg_u, "U post segment doesn't fit the printer: lower seg_u"));
assert(rack_u % seg_u == 0, "rack_u must be a multiple of seg_u");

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
        for (x = [0, pc_x1 + clr])                                          // rear tabs
          translate([x, tray_len - tab_t, z0])
            cube([x == 0 ? pc_x0 - clr : rack_w - x, tab_t, panel_h]);
        translate([lens_x - pixel_pocket / 2 - 1.2, panel_t, z0 + mid_z - pixel_pocket / 2 - 1.2])
          cube([pixel_pocket + 2.4, pixel_depth, pixel_pocket + 2.4]);      // pixel holder
      }
      // window over the device face
      translate([win_x0, -1, z0 + floor_t + 1]) cube([pc_window_w, panel_t + 2, pc_h - 2]);
      // nameplate pocket + push-out slot
      translate([plate_x0, -1, z0 + mid_z - pocket_h / 2]) cube([pocket_w, plate_t + 1, pocket_h]);
      translate([plate_x0 + 5, -1, z0 + mid_z - pocket_h / 2 + 3]) cube([pocket_w - 10, panel_t + 2, pocket_h - 6]);
      // lens hole + pixel pocket
      translate([lens_x, -1, z0 + mid_z]) rotate([-90, 0, 0]) cylinder(d = lens_d, h = panel_t + 2);
      translate([lens_x - pixel_pocket / 2, panel_t, z0 + mid_z - pixel_pocket / 2])
        cube([pixel_pocket, pixel_depth + 1, pixel_pocket]);
      // screw holes: front panel and rear tabs (outer holes of each U)
      for (x = ear_x, z = [hole_z[0], hole_z[2]], y = [0, tray_len - tab_t])
        translate([x, y - 1, z]) rotate([-90, 0, 0]) cylinder(d = screw_d, h = max(panel_t, tab_t) + 2);
      // floor vent
      translate([pc_x0 + vent_border, pc_y0 + vent_border, z0 - 1])
        cube([pc_w - 2 * vent_border, pc_d - 2 * vent_border, floor_t + 2]);
    }
  }
  // The window, nameplate and LED are laid out for a right-aligned device; mirror for left.
  if (pc_align == "left") translate([rack_w, 0, 0]) mirror([1, 0, 0]) body();
  else body();
}

// One post segment, standing at the origin. The insert holes face -y, towards the tray: true
// for the front posts (panel screws) and the rear posts (rear tab screws), so all 4 are the same.
module post(n = seg_u) {
  difference() {
    cube([ear, post_d, n * u]);
    for (k = [0 : n - 1], z = hole_z)
      translate([ear / 2, -1, k * u + z]) rotate([-90, 0, 0]) cylinder(d = insert_d, h = insert_depth + 1);
    translate([ear / 2, post_d / 2, -1]) cylinder(d = rod_d, h = n * u + 2);
  }
}

module cap() {
  difference() {
    cube([rack_w, rack_depth, cap_t]);
    for (p = rod_pos) translate([p[0], p[1] - front_post_y, -1]) cylinder(d = rod_d, h = cap_t + 2);
  }
}

// The assembled frame, in rack coordinates (z = 0 is the top of the bottom cap).
module frame() {
  for (x = [0, rack_w - ear], k = [0 : seg_u : rack_u - 1]) {
    translate([x, front_post_y, k * u]) post();
    translate([x, rear_post_y, k * u]) post();
  }
  translate([0, front_post_y, -cap_t]) cap();
  translate([0, front_post_y, rack_u * u]) cap();
}

// M3 screws as they'd sit in every slot: through the panel / rear tab into the post inserts.
module screws() {
  for (k = [0 : rack_u - 1], x = ear_x, z = [hole_z[0], hole_z[2]]) {
    translate([x, -2, k * u + z]) rotate([-90, 0, 0]) cylinder(d = 3, h = panel_t + insert_depth);
    translate([x, rear_post_y - tab_t - 2, k * u + z]) rotate([-90, 0, 0]) cylinder(d = 3, h = tab_t + insert_depth);
  }
}
