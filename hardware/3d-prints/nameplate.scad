// Snap-in hostname nameplate for mini-pc-tray.scad. Two-tone: raised text on a base.
//
// Single nozzle: print part = "all" and add a filament change at layer height = base_t.
// Multi-material: export part = "base" and part = "text" as two STLs, load as one object.
//
//   openscad -D 'name="k3s-srv-01"' -o k3s-srv-01.stl nameplate.scad

name = "k3s-srv-01";
part = "all"; // [all, base, text]

plate_w = 55;  // must match the tray's plate_w / plate_h
plate_h = 14;
base_t = 1.6;  // = tray plate_t: sits flush in the pocket
text_t = 0.6;  // raised text height
text_size = 6; // shrink for long names
font = "Liberation Mono:style=Bold";
corner_r = 1;

$fn = 32;

module base() {
  hull() for (x = [corner_r, plate_w - corner_r], y = [corner_r, plate_h - corner_r])
    translate([x, y, 0]) cylinder(r = corner_r, h = base_t);
}

module label() {
  translate([plate_w / 2, plate_h / 2, base_t])
    linear_extrude(text_t)
      text(name, size = text_size, font = font, halign = "center", valign = "center");
}

if (part != "text") color("black") base();
if (part != "base") color("white") label();
