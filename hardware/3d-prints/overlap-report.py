#!/usr/bin/env python3
"""Print where a failed fit check overlaps: overlap-report.py intersection.stl
Groups the triangles of the (ASCII or binary) STL into connected pieces and prints each
piece's bounding box, largest first. Faces that merely touch are fine, even when they meet in
an L whose box looks solid: a piece counts only if it encloses more than 0.1 mm³ (exit code 1)."""
import struct, sys
data = open(sys.argv[1], 'rb').read()
if data[:5] == b'solid' and b'facet' in data[:300]:
    vs = [tuple(round(float(c), 3) for c in l.split()[1:4]) for l in data.decode().splitlines() if l.strip().startswith('vertex')]
else:
    n = struct.unpack('<I', data[80:84])[0]
    vs = [tuple(round(c, 3) for c in struct.unpack('<3f', data[84 + i * 50 + 12 + k * 12: 84 + i * 50 + 24 + k * 12])) for i in range(n) for k in range(3)]
parent = {}
def find(a):
    while parent.setdefault(a, a) != a:
        parent[a] = parent[parent[a]]; a = parent[a]
    return a
for i in range(0, len(vs), 3):
    for v in vs[i + 1:i + 3]: parent[find(v)] = find(vs[i])
def vol(a, b, c):  # signed volume of the tetrahedron (origin, a, b, c)
    return (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
groups, vols = {}, {}
for i in range(0, len(vs), 3):
    r = find(vs[i]); groups.setdefault(r, []).extend(vs[i:i + 3]); vols[r] = vols.get(r, 0) + vol(*vs[i:i + 3])
boxes = [([min(p[i] for p in g) for i in range(3)], [max(p[i] for p in g) for i in range(3)], abs(vols[r])) for r, g in groups.items()]
boxes.sort(key=lambda b: -b[2])
print(f"{len(boxes)} overlapping pieces")
for lo, hi, v in boxes[:15]:
    print("  x %7.1f..%7.1f  y %7.1f..%7.1f  z %7.1f..%7.1f  (%.1f x %.1f x %.1f, %.2f mm³)" % (lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], hi[0]-lo[0], hi[1]-lo[1], hi[2]-lo[2], v))
real = [b for b in boxes if b[2] > 0.1]
print(f"{len(real)} with real volume" + ("" if real else " (only touching faces: OK)"))
sys.exit(1 if real else 0)
