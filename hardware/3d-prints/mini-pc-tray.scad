// Parametric 1U tray for 10-inch racks, sized for 1L mini PCs
// (HP EliteDesk/ProDesk G3/G4 Mini: 177 x 175 x 34 mm).
//
// Front panel: a window over the PC's ports/power button, a recessed pocket for a
// snap-in nameplate (nameplate.scad), and a 5 mm lens hole with a WS2812B pixel
// pocket behind it (hardware/rack-led).
//
// Print front-face down. The panel is 254 mm wide: needs a 256 mm bed (e.g. 256x256 class).
// Axes: x = width, y = depth (front at y = 0), z = height.

/* [Mini PC] */
pc_w = 177;
pc_d = 175;
pc_h = 34;
pc_align = "right"; // [left, right] which side the PC (and its window) sits on
pc_window_w = 140;  // front opening over the PC face; measure where YOUR ports/button are

/* [Rack] */
rack_w = 254;        // 10-inch panel width
rack_inner = 222.25; // opening between rails
u = 44.45;           // 1U
ear_pitch = 236.525; // horizontal hole spacing
ear_hole_d = 6.5;
ear_hole_z = [6.35, 38.1];

/* [Printer + rack fit] (CI renders this file, so a part that won't fit fails the build) */
bed = [256, 256, 256]; // printer build volume x, y, z in mm (256 = Bambu A1/P1S/X1 class)
rack_depth = undef;    // usable depth of YOUR rack from the front rails, in mm (undef = not checked)

/* [Tray] */
panel_t = 4;
floor_t = 2.4;
wall = 3;
lip_h = 8;
clr = 0.5;
vent_border = 15; // floor vent cut-out under the PC, leaves this much rim

/* [Nameplate + LED] */
plate_w = 55;
plate_h = 14;
plate_t = 1.6;
plate_clr = 0.15; // friction fit: tune for your printer
lens_d = 5;
pixel_pocket = 10.5; // square pocket for a 10 mm WS2812B pixel board/strip segment
pixel_depth = 2.5;
gap = 2;

$fn = 48;

// --- derived ---------------------------------------------------------------
ear = (rack_w - rack_inner) / 2;
in_x0 = ear + clr;
in_x1 = rack_w - ear - clr;
pc_x1 = in_x1 - wall - clr;
pc_x0 = pc_x1 - pc_w;
pc_y0 = panel_t + pixel_depth + clr;
floor_y1 = pc_y0 + pc_d + clr + wall;
win_x0 = pc_x1 - pc_window_w;
pocket_w = plate_w + 2 * plate_clr;
pocket_h = plate_h + 2 * plate_clr;
plate_x0 = ear + gap;
lens_x = plate_x0 + pocket_w + gap + pixel_pocket / 2;
mid_z = u / 2;

assert(pc_h + floor_t < u, "PC too tall for 1U");
// Printed front-face down: the 254 x 44.45 mm panel lies on the bed, the depth is the height.
assert(max(rack_w, u) <= max(bed[0], bed[1]) && min(rack_w, u) <= min(bed[0], bed[1]),
       str("Panel (", rack_w, " x ", u, " mm) doesn't fit the printer bed"));
assert(floor_y1 <= bed[2], str("Tray depth ", floor_y1, " mm is taller than the printer's Z"));
assert(is_undef(rack_depth) || floor_y1 <= rack_depth,
       str("Tray depth ", floor_y1, " mm doesn't fit the rack (", rack_depth, " mm)"));
assert(pc_x0 - clr - wall > in_x0, "PC too wide for the rack opening");
assert(lens_x + pixel_pocket / 2 + 1.2 + gap <= win_x0,
       "nameplate + LED don't fit beside the window: shrink pc_window_w or plate_w");

module body() {
  difference() {
    union() {
      cube([rack_w, panel_t, u]);                                      // front panel
      translate([in_x0, 0, 0]) cube([in_x1 - in_x0, floor_y1, floor_t]); // floor
      for (x = [pc_x0 - clr - wall, pc_x1 + clr])                       // side guides
        translate([x, 0, 0]) cube([wall, floor_y1, lip_h]);
      translate([pc_x0 - clr - wall, floor_y1 - wall, 0])               // back stop
        cube([pc_w + 2 * (clr + wall), wall, lip_h]);
      translate([lens_x - pixel_pocket / 2 - 1.2, panel_t, mid_z - pixel_pocket / 2 - 1.2])
        cube([pixel_pocket + 2.4, pixel_depth, pixel_pocket + 2.4]);    // pixel holder
    }
    // window over the PC face
    translate([win_x0, -1, floor_t + 1]) cube([pc_window_w, panel_t + 2, pc_h - 2]);
    // nameplate pocket + push-out slot behind it
    translate([plate_x0, -1, mid_z - pocket_h / 2]) cube([pocket_w, plate_t + 1, pocket_h]);
    translate([plate_x0 + 5, -1, mid_z - pocket_h / 2 + 3]) cube([pocket_w - 10, panel_t + 2, pocket_h - 6]);
    // lens hole + pixel pocket (open at the back, wires exit rearward)
    translate([lens_x, -1, mid_z]) rotate([-90, 0, 0]) cylinder(d = lens_d, h = panel_t + 2);
    translate([lens_x - pixel_pocket / 2, panel_t, mid_z - pixel_pocket / 2])
      cube([pixel_pocket, pixel_depth + 1, pixel_pocket]);
    // rack ear holes
    for (x = [(rack_w - ear_pitch) / 2, (rack_w + ear_pitch) / 2], z = ear_hole_z)
      translate([x, -1, z]) rotate([-90, 0, 0]) cylinder(d = ear_hole_d, h = panel_t + 2);
    // floor vent under the PC
    translate([pc_x0 + vent_border, pc_y0 + vent_border, -1])
      cube([pc_w - 2 * vent_border, pc_d - 2 * vent_border, floor_t + 2]);
  }
}

if (pc_align == "left") translate([rack_w, 0, 0]) mirror([1, 0, 0]) body();
else body();
