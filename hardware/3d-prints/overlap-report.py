#!/usr/bin/env python3
"""Print where a failed fit check overlaps: overlap-report.py intersection.stl
Groups the triangles of the (ASCII or binary) STL into connected pieces and prints each
piece's bounding box, largest first. Pieces thinner than 0.05 mm in any direction are faces
that merely touch (fine); the exit code is 1 only if a piece has real volume."""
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
groups = {}
for v in vs: groups.setdefault(find(v), []).append(v)
boxes = sorted(([min(p[i] for p in g) for i in range(3)], [max(p[i] for p in g) for i in range(3)]) for g in groups.values())
boxes.sort(key=lambda b: -((b[1][0]-b[0][0]) * (b[1][1]-b[0][1]) * (b[1][2]-b[0][2])))
print(f"{len(boxes)} overlapping pieces")
for lo, hi in boxes[:15]:
    print("  x %7.1f..%7.1f  y %7.1f..%7.1f  z %7.1f..%7.1f  (%.1f x %.1f x %.1f)" % (lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], hi[0]-lo[0], hi[1]-lo[1], hi[2]-lo[2]))
real = [b for b in boxes if min(b[1][i] - b[0][i] for i in range(3)) > 0.05]
print(f"{len(real)} with real volume" + ("" if real else " (only touching faces: OK)"))
sys.exit(1 if real else 0)
