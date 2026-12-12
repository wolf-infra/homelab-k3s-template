// Frame of the narrow printed rack (dimensions in rack-lib.scad):
//   4 posts x (rack_u / seg_u) segments, 2 caps, 4 M4 threaded rods (rack_u * 44.45 mm
//   + 2 caps + nuts) clamping everything, M3 heat-set inserts in the posts.
//
//   openscad -D 'part="post"'  -o post.stl  rack-frame.scad   # print 4 x (rack_u / seg_u)
//   openscad -D 'part="cap"'   -o cap.stl   rack-frame.scad   # print 2 (top + bottom)
//   openscad -D 'part="assembly"' rack-frame.scad             # preview with trays
include <rack-lib.scad>

part = "assembly"; // [post, cap, assembly]

if (part == "post") post();
else if (part == "cap") cap();
else {
  color("dimgray") frame();
  for (k = [0 : rack_u - 2]) translate([0, 0, k * u]) color("lightsteelblue") tray();
}
