// Printed rack (dimensions and options in rack-lib.scad). Default build, 8U:
//   U8 1U blank, U3-U7 five HP Minis, U1-U2 2U blank (power bay)
//
// Parts (8U, 2 pieces per post):
//   post         8: per corner a lower + upper piece; print `right=true` for the right side
//   cross-beam   4  (front + back, top + base)       side-beam  2 with grip + 2 without
//   top-plate    1  (top_style)                       base-plate 1
//   side-panel   4  (2 per side, side = magnet|bolt; none = open frame)
//   hp-front     1 per HP Mini, hp-ledge 2 per HP Mini (`right=true` for the right one)
//   blank        1U / 2U (n)
// The BOM line in the console lists screws, nuts and magnets for the chosen options.
//
//   openscad -D 'part="post"' -D 'piece=0' -D 'right=false' -o post.stl rack-frame.scad
//   openscad rack-frame.scad      # colored preview of the whole rack
include <rack-lib.scad>

part = "assembly"; // [assembly, post, cross-beam, side-beam, top-plate, base-plate, side-panel, hp-front, hp-ledge, blank, switch-tray, rear-cover, filter-retainer, foot]
piece = 0;         // post / side-panel: which piece, 0 = bottom
right = false;     // post, hp-ledge: right-hand version (mirrored)
grip = true;       // side-beam: finger grip (top frame) or plain (base)
base = false;      // cross-beam: base version (plate rebate on the inner face, pull groove)
n = 1;             // blank: height in U
servers = 5;       // assembly / BOM
show_sides = true; // assembly: show the side panels

colors = "classic"; // [classic, inverse, stealth] preview only: frame / panel filament colours
cream = colors == "classic" ? "#ECE6D8" : colors == "inverse" ? "#2E3135" : "#26282B";
dark = colors == "classic" ? "#3E4247" : colors == "inverse" ? "#F2F0EA" : "#3A3D41";

module m(on) if (on) mirror([1, 0, 0]) children(); else children();

bom(servers, 3);   // 1U + 2U blanks = 3 U of blanks

if (part == "post") m(right) post_print(segs[piece], piece == 0, piece == n_seg - 1);
else if (part == "cross-beam") translate([0, 0, 0]) cross_beam(front_y, base);
else if (part == "side-beam") translate([0, 0, beam_h]) mirror([0, 0, 1]) side_beam(0, grip, !grip); // tabs up
else if (part == "top-plate") top_plate();
else if (part == "base-plate") base_plate();
else if (part == "side-panel") side_panel(segs[piece]);
else if (part == "hp-front") hp_front();
else if (part == "hp-ledge") m(right) hp_rear_ledge();
else if (part == "blank") blank(n);
else if (part == "switch-tray") switch_tray();
else if (part == "rear-cover") rear_cover(segs[piece]);
else if (part == "filter-retainer") filter_retainer([plate_in[0] + 6 - 28, plate_in[1] + 6 - 28]);
else if (part == "foot") foot();
else {
  color(cream) { posts(); frames(); logo_placed(); feet(); }
  color(dark) { plates(); if (show_sides) side_panels(); rear_covers(); }
  color(dark) translate([0, 0, (rack_u - 1) * u]) switch_tray();
  color("#1C1D1F") translate([(W - sw[0]) / 2, rear_y + post_d - sw_recess - sw[1], (rack_u - 1) * u + z0 + 2.4]) cube(sw);
  color(dark) {
    blank(2);
    for (k = [2 : 1 + servers]) translate([0, 0, k * u]) hp_set();
    translate([0, 0, (rack_u - 1) * u]) blank(1);
  }
  color("#1C1D1F") for (k = [2 : 1 + servers])  // the PCs, for the picture
    translate([(W - pc_w) / 2, plate_t + gap, k * u + pc_lift]) cube([pc_w, pc_d, pc_h]);
}
