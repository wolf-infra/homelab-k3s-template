#!/usr/bin/env python3
"""CI: every option the website sends to OpenSCAD must exist in the .scad files, and every
device it offers must be in the device library. Keeps the site and the model in step."""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
app = (root / "site/app.js").read_text()
scad = (root / "hardware/3d-prints/rack-lib.scad").read_text() + (root / "hardware/3d-prints/rack-frame.scad").read_text()
keys = set(re.findall(r'\{ key: "(\w+)"', app)) - {"colors"}
keys |= {"layout", "show_sides", "part", "detail", "piece", "right", "base", "grip", "slot", "back", "front", "name", "device", "logo_svg"}
missing = sorted(k for k in keys if not re.search(rf"^\s*{k}\s*=", scad, re.M))
block = app[app.index("const DEVICES"):app.index("};", app.index("const DEVICES"))]
devices = set(re.findall(r'(?:^|[\s,{])"?([a-z][\w-]*)"?:\s*"', block)) - {"blank", "empty", "keystone"}
unknown = sorted(d for d in devices if f'name == "{d}"' not in scad)
for k in missing: print(f"site option not in the model: {k}")
for d in unknown: print(f"site device not in the model: {d}")
print(f"{len(keys)} options, {len(devices)} devices checked")
sys.exit(1 if missing or unknown else 0)
