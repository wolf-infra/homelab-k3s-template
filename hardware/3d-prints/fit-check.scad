// Collision checks for the printed rack, run by CI with detail = false (no vents) so they
// stay fast. Each check renders the intersection of parts that must NOT overlap; a pass
// prints "top level object is empty".
//   frame   HP Mini gear in every slot vs the frame (posts, beams, plates, side panels)
//   screws  every gear screw vs frame + gear: the holes and nut slots line up
//   stack   gear in one slot vs the slot above
//   joints  every frame screw (corners, splices, bolted side panels) vs the frame
//   parts   posts vs beams and side panels, beams vs side panels, rear covers vs the frame, the
//           strip carriers vs their post, locked and lifted for insertion (they must only touch)
//   control gear vs a copy shifted 5 mm down: must NOT be empty (proves the checks can fail)
include <rack-lib.scad>

check = "frame"; // [frame, screws, joints, parts, stack, control]
side = "magnet";
detail = false;

// Gear: the layout, plus the switch tray. A second run with an all-HP layout covers every slot.
module gear() { layout_gear(); if (switch_tray) translate([0, 0, (rack_u - 1) * u]) switch_tray(); }
module screws_all() layout_screws();

if (check == "frame") intersection() { gear(); frame(); }
else if (check == "screws") intersection() { screws_all(); union() { frame(); gear(); } }
else if (check == "joints") intersection() { frame_screws(); union() { frame(); gear(); } }
else if (check == "parts") union() {
  intersection() { posts(); union() { frames(); side_panels(); } }
  intersection() { frames(); side_panels(); }
  intersection() { rear_covers(); union() { posts(); frames(); } }
  intersection() { strip_carriers(); post_pieces(); }                                            // locked
  intersection() { translate([0, 0, sc_travel]) strip_carriers(); union() { post_pieces(); frames(); } }   // lifted, tabs in the windows
}
else if (check == "bricks") intersection() { layout_bricks(); union() { frame(); gear(); layout_devices(); } }
else if (check == "threads") intersection() { translate([0, 0, -3.29 - 1.01]) printed_screw(); printed_nut(); }   // in phase: a printed screw turns into a printed nut
else if (check == "stack") intersection() { device_set("hp-mini", 3); device_set("hp-mini", 4); }
else if (check == "control") intersection() { device_set("hp-mini", 3); translate([0, 0, u - 5]) device_set("hp-mini", 3); }
