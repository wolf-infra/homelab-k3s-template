// Printed rack frame (dimensions in rack-lib.scad). Parts for an 8U rack (segs = [4, 4]):
//   post        8 = 2 pieces x 4 corners (front/rear and left/right variants below)
//   cross-beam  4 (front + back, top + base: all the same part)
//   side-beam   4 (2 with finger grips for the top, 2 without for the base)
//   plate       2 (top + base)
//   side-panel  4 = 2 pieces x 2 sides (same part, flipped)
// Hardware: 4 M4 threaded rods (rack height + 2 frames + nuts), M4 heat-set inserts in the
// posts, 6 x 2 mm disc magnets (4 per side panel + 2 per post piece).
//
//   openscad -D 'part="post"' -D 'n=4' -D 'front=true' -D 'right=false' -o post.stl rack-frame.scad
//   openscad -D 'part="side-beam"' -D 'grip=true' -o side-beam-top.stl rack-frame.scad
//   openscad rack-frame.scad    # colored preview of the whole rack
include <rack-lib.scad>

part = "assembly"; // [assembly, post, cross-beam, side-beam, plate, side-panel]
n = segs[0];       // piece height in U for post / side-panel
front = true;      // post: front (takes the tray panels) or rear (takes the rear tabs)
right = false;     // post: right-hand posts are mirrored
grip = true;       // side-beam: finger grip (top frame) or plain (base)
panels = true;     // assembly: show the side panels
trays = 5;         // assembly: how many trays to show (4 servers + switch)

cream = "#ECE6D8";
dark = "#4B4F55";

if (part == "post") {
  if (right) mirror([1, 0, 0]) post_segment(n, front); else post_segment(n, front);
} else if (part == "cross-beam") {
  translate([0, -front_y, 0]) intersection() {
    frame_end("cross");
    translate([-1, front_y - 1, -1]) cube([rack_w + 2, post + 5, beam_h + 2]);
  }
} else if (part == "side-beam") {
  translate([0, -front_y, 0]) intersection() {
    frame_end("side", grip);
    translate([-2, front_y - 1, -1]) cube([post + 6, rack_d + 2, beam_h + 2]);
  }
} else if (part == "plate") frame_plate();
else if (part == "side-panel") side_panel(n);
else {
  color(cream) { posts(); frames(); }
  color(dark) { plates(); if (panels) side_panels(); }
  for (k = [0 : min(trays, rack_u) - 1]) translate([0, 0, k * u]) color("#C9CCD1") tray();
}
