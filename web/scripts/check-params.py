#!/usr/bin/env python3
"""CI: the Angular app's options and devices (models/rack.ts) must exist in the .scad files, like
site/check-params.py checks site/app.js, and must match site/app.js while both sites live."""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parents[2]
scad = (root / "hardware/3d-prints/rack-lib.scad").read_text() + (root / "hardware/3d-prints/rack-frame.scad").read_text()
EXTRA = {"layout", "show_sides", "part", "detail", "piece", "right", "base", "grip", "slot", "back", "front", "name", "device", "logo_svg"}


def read(path):
    src = (root / path).read_text()
    keys = set(re.findall(r"""\{\s*key:\s*["'](\w+)["']""", src)) - {"colors"}
    start = src.index("const DEVICES")
    block = src[start:src.index("};", start)]
    devices = set(re.findall(r"""(?:^|[\s,{])["']?([a-z][\w-]*)["']?:\s*["']""", block)) - {"blank", "empty", "keystone"}
    return keys, devices


keys, devices = read("web/src/app/features/configurator/models/rack.ts")
missing = sorted(k for k in keys | EXTRA if not re.search(rf"^\s*{k}\s*=", scad, re.M))
unknown = sorted(d for d in devices if f'name == "{d}"' not in scad)
for k in missing: print(f"web option not in the model: {k}")
for d in unknown: print(f"web device not in the model: {d}")

drift = []
site = root / "site/app.js"
if site.exists():
    site_keys, site_devices = read("site/app.js")
    drift = [f"option only in {w}: {k}" for w, ks in (("web", keys - site_keys), ("site", site_keys - keys)) for k in sorted(ks)]
    drift += [f"device only in {w}: {d}" for w, ds in (("web", devices - site_devices), ("site", site_devices - devices)) for d in sorted(ds)]
    for line in drift: print(line)

print(f"{len(keys | EXTRA)} options, {len(devices)} devices checked" + (", same as site/app.js" if site.exists() and not drift else ""))
sys.exit(1 if missing or unknown or drift else 0)
