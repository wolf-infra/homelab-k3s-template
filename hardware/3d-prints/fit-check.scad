// Collision checks for the narrow printed rack, run by CI. Each check renders the
// intersection of parts that must NOT overlap: a pass prints "top level object is empty".
//   frame   trays in every slot vs the frame (posts, plates)
//   screws  M3 screws in every hole vs trays and frame: the holes line up
//   stack   a tray vs the tray in the slot above: they stack without touching
//   control a tray vs one overlapping it: must NOT be empty (proves the checks can fail)
include <rack-lib.scad>

check = "frame"; // [frame, screws, stack, control]

module trays() for (k = [0 : rack_u - 1]) translate([0, 0, k * u]) tray();

if (check == "frame") intersection() { trays(); frame(); }
else if (check == "screws") union() {
  intersection() { trays(); screws(); }
  intersection() { frame(); screws(); }
}
else if (check == "stack") intersection() { tray(); translate([0, 0, u]) tray(); }
else if (check == "control") intersection() { tray(); translate([0, 0, u - 5]) tray(); }
