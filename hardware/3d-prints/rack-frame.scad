// Printed rack (dimensions, layout and options in rack-lib.scad). Default build, 8U:
//   U8 1U blank (+ switch tray at the back), U3-U7 five HP Minis, U1-U2 2U blank (power bay)
//
// Parts (8U = 2 pieces per post):
//   post          4 per piece: front-left, front-right (right=true), and the same two for the rear
//   cross-beam    2 top + 2 base (base=true)          side-beam 2 with grip + 2 without (grip=false)
//   top-plate     1 (top_style)                        base-plate 1
//   side-panel    2 per piece (side = magnet|bolt; none = open frame)
//   device-front  1 per device and U (device=..., piece=0.. for 2U devices)
//   rail          2 per device + 2 pairs in the frame kit (right=true for the right; device= sets its stop)
//   device-shelf  1 per narrow device (NUC, Pi, custom)
//   blank         1U (every plate is 1U)               switch-tray, rear-cover (slot), filter-retainer, foot
//   cassette      4 front + 4 back per post piece (piece, back): the nuts ride inside the posts
//   light-bar     1 per bezel faceplate (white)          name-tag  1 per bezel faceplate (white, name=...)
// The BOM line in the console lists screws, nuts, magnets and the fan for the chosen options.
//
//   openscad -D 'part="device-front"' -D 'device="lenovo-tiny"' -o tiny-front.stl rack-frame.scad
//   openscad rack-frame.scad      # coloured preview of the whole rack
include <rack-lib.scad>

part = "assembly"; // [assembly, preview-frame, preview-plates, preview-sides, preview-rear, preview-fronts, preview-inserts, preview-rails, preview-devices, preview-hardware, post, cross-beam, side-beam, top-plate, base-plate, side-panel, device-front, rail, device-shelf, strip-carrier, hp-front, blank, switch-tray, rear-cover, filter-retainer, foot, cassette, light-bar, name-tag, keystone-panel, brick-caddy, cable-clip, fit-test]
device = "hp-mini"; // device-front / rail / device-shelf: which device ("" = a frame-kit rail)
piece = 0;         // post / side-panel / cassette: which piece, 0 = bottom; device-front: which U
right = false;     // post, hp-ledge: right-hand version (mirrored)
grip = true;       // side-beam: finger grip (top frame) or plain (base)
base = false;      // cross-beam: base version (plate rebate on the inner face, pull groove)
logo = false;      // blank: with the front logo
slot = true;       // rear-cover: with the cable slots (one per post piece)
name = "node-01";  // name-tag: the hostname, cut through as stencil letters
front = true;      // post (left): the front one, with the status strip carrier slot
back = false;      // cassette: the back one (rail and side beam nuts) instead of the front one (rack nuts)
show_sides = true; // assembly: show the side panels

colors = pick("classic", "graphite", "studio"); // [classic, inverse, stealth, graphite, studio] preview colours
cream = colors == "classic" ? "#F3F1EC" : colors == "inverse" ? "#2E3135" : colors == "graphite" ? "#5A5E65" : colors == "studio" ? "#F3F1EC" : "#26282B";
dark = colors == "classic" ? "#232427" : colors == "inverse" ? "#F2F0EA" : colors == "graphite" ? "#1E2023" : colors == "studio" ? "#56626E" : "#3A3D41";

module m(on) if (on) mirror([1, 0, 0]) children(); else children();

bom();

if (part == "post") m(right) post_print(segs[piece], piece == 0, piece == n_seg - 1, $u0 = right || !front ? undef : seg_start[piece], $strip = !right && front);
else if (part == "cross-beam") translate([0, 0, beam_h]) rotate([180, 0, 0]) cross_beam(front_y, base);  // upside down: the nut keys point up
else if (part == "side-beam") translate([0, 0, post_w]) rotate([0, 90, 0]) side_beam(0, grip, !grip); // lying on its inner face: tab loads along the layers
else if (part == "top-plate") top_plate();
else if (part == "base-plate") { if (fan == "base") base_plate_fan(); else base_plate(); }
else if (part == "side-panel") side_panel(segs[piece], piece);
else if (part == "device-front") rotate([90, 0, 0]) device_front(device, piece);   // face down
else if (part == "rail" && device == "keystone")   // keystone row: shelf rails with tray pins for the brick caddy
  m(right) translate([0, 0, -web_x]) rotate([0, -90, 0]) translate([0, -rail_y0, -z0]) rail(0, pc_lift, undef, true);
else if (part == "rail") let(d = device == "" ? undef : device(device))   // printed lying on the web's flat outer face
  m(right) translate([0, 0, -web_x]) rotate([0, -90, 0]) translate([0, -rail_y0, -z0]) rail(0, is_undef(d) ? pc_lift : dev_rest(d), is_undef(d) || !dev_wide(d) ? undef : plate_t + gap + d[1] + 0.5, !is_undef(d) && !dev_wide(d), is_undef(d) || !dev_wide(d) ? undef : d[0]);
else if (part == "device-shelf") translate([0, -rail_y0, 0]) device_shelf(device);
else if (part == "hp-front") hp_front();
else if (part == "blank") blank(1, logo);
else if (part == "switch-tray") switch_tray();
else if (part == "rear-cover") rotate([90, 0, 0]) rear_cover(1, slot);            // face down
else if (part == "cassette") cassette(piece, back);
else if (part == "keystone-panel") rotate([90, 0, 0]) keystone_panel();          // face down
else if (part == "brick-caddy") translate([0, -rail_y0, -pc_lift]) brick_caddy(0);
else if (part == "cable-clip") cable_clip();
else if (part == "strip-carrier") rotate([90, 0, 0]) translate([0, -front_y - 0.1, -0.2]) strip_carrier(segs[piece]);   // on its lips: no supports
else if (part == "light-bar") translate([0, 0, lb_w / 2 - insert_fit]) rotate([0, 90, 0]) translate([-lb_x, 0, 0]) light_bar();   // on its side: no supports
else if (part == "name-tag") rotate([90, 0, 0]) name_tag(device(device), name);                                       // face down
else if (part == "filter-retainer") filter_retainer([plate_in[0] + 6 - 28, plate_in[1] + 6 - 28]);
else if (part == "foot") foot();
else if (part == "cap") translate([0, 0, cap_h]) mirror([0, 0, 1]) cap();   // top face on the bed
// Fit test before a full post: the two splice ends cut from the real posts (rack hole + nut slot,
// rail screw + nut slot, splice counterbores, tongue in socket), lying as the posts print
else if (part == "fit-test") {
  translate([15 - segs[0] * u, 0, 0]) intersection() {
    post_print(segs[0], true, n_seg == 1);
    translate([segs[0] * u - 15, -50, -1]) cube([15 + tongue + 1, 150, post_w + 2]);
  }
  translate([0, 50, 0]) intersection() {
    post_print(segs[min(1, n_seg - 1)], n_seg == 1, n_seg <= 2, $strip = true);   // with a strip-carrier tab window
    translate([-1, -50, -1]) cube([47, 150, post_w + 2]);
  }
  translate([0, -60, 0]) cassette_u(1);   // a 1U cassette: the nuts should press in and slide into the channel
  // the left end of an HP faceplate, face down: light bar slot + name tag pocket (insert_fit)
  translate([0, -80, 0]) intersection() { rotate([90, 0, 0]) device_front("hp-mini", 0); translate([-1, -u - 1, -1]) cube([px + 70, u + 2, 20]); }
  translate([100, -60, 0]) cap();   // corner cap: tests the counterbore fit with the beam
}
// Preview groups for the web configurator (one STL per colour)
else if (part == "preview-frame") { posts(); frames(); logo_placed(); layout_logo(); caps_placed(); }
else if (part == "preview-inserts") layout_items($gear = "inserts");
else if (part == "preview-plates") { plates(); feet(); }   // feet in the panel colour: the rack floats
else if (part == "preview-sides") side_panels();
else if (part == "preview-rear") rear_covers();
else if (part == "preview-fronts") layout_gear($no_logo = true, $gear = "fronts");
else if (part == "preview-rails") { layout_gear($gear = "rails"); if (switch_tray) translate([0, 0, (rack_u - 1) * u]) switch_tray(); }
else if (part == "preview-hardware") visible_heads();
else if (part == "preview-devices") { layout_devices(); layout_bricks(); status_strip(); if (switch_tray) translate([(W - sw[0]) / 2, rear_y + post_d - sw_recess - sw[1], (rack_u - 1) * u + z0 + 2.4]) cube(sw); }
else {
  color(cream) { posts(); frames(); logo_placed(); layout_logo(); caps_placed(); }
  color("#F2F0EA") render() layout_items($gear = "inserts");   // render(): no z-fighting with the plates in preview
  color(dark) { plates(); feet(); if (show_sides) side_panels(); rear_covers(); }
  color(dark) layout_gear($no_logo = true);
  color("#0E0E10") { layout_devices(); layout_bricks(); }
  if (switch_tray) {
    color(dark) translate([0, 0, (rack_u - 1) * u]) switch_tray();
    color("#1C1D1F") translate([(W - sw[0]) / 2, rear_y + post_d - sw_recess - sw[1], (rack_u - 1) * u + z0 + 2.4]) cube(sw);
  }
}
