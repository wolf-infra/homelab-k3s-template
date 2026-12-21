#!/usr/bin/env bash
# Every print renders and every fit check passes. CI runs this; run it locally before pushing:
#   ./check.sh            uses openscad from PATH, or the openscad/openscad Docker image if there is none
#   ./check.sh quick      skips the STL exports (fit checks only)
set -euo pipefail
cd "$(dirname "$0")"
OUT=${OUT:-$(mktemp -d)}
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
if command -v openscad >/dev/null; then
  scad() { openscad "$@"; }
else
  scad() { docker run --rm -v "$PWD:/w" -v "$OUT:$OUT" -w /w openscad/openscad:trixie openscad "$@"; }
fi
fail() { echo "FAIL: $*"; exit 1; }
# check NAME [-D ...]: render fit-check.scad and fail on a model error or on parts that overlap
check() {
  local name=$1; shift
  scad "$@" -o "$OUT/check.stl" fit-check.scad >"$OUT/check.log" 2>&1 || true
  grep -v 'top level object is empty' "$OUT/check.log" | grep -q 'ERROR' && { cat "$OUT/check.log"; fail "$name (model error)"; }
  if ! grep -q 'top level object is empty' "$OUT/check.log"; then
    python3 overlap-report.py "$OUT/check.stl" || fail "$name (parts overlap)"
  fi
  echo "ok: $name"
}

if [ "${1:-}" != quick ]; then
  # every part (fails on any fit assert, including the printer bed)
  while IFS='|' read -r out defs; do
    eval "scad --hardwarnings $defs -o \"$OUT/$out.stl\" rack-frame.scad" >"$OUT/r.log" 2>&1 || { cat "$OUT/r.log"; fail "$out"; }
    echo "ok: $out.stl"
  done <<'EOF'
post-lower|-D 'part="post"' -D 'piece=0'
post-upper|-D 'part="post"' -D 'piece=1'
cross-beam-top|-D 'part="cross-beam"'
cross-beam-base|-D 'part="cross-beam"' -D 'base=true'
side-beam-top|-D 'part="side-beam"'
side-beam-base|-D 'part="side-beam"' -D 'grip=false'
top-plate-grill-logo|-D 'part="top-plate"'
top-plate-logo|-D 'part="top-plate"' -D 'top_style="logo"'
base-plate|-D 'part="base-plate"'
side-panel-magnet|-D 'part="side-panel"'
hp-front|-D 'part="hp-front"'
rail-hp-mini|-D 'part="rail"'
rail-kit|-D 'part="rail"' -D 'device=""'
rail-keystone|-D 'part="rail"' -D 'device="keystone"'
cap|-D 'part="cap"'
rail-tie|-D 'part="rail"' -D 'tie=true'
cable-tray|-D 'part="cable-tray"'
caddy-2-no-cradle|-D 'part="brick-caddy"' -D 'bricks=2' -D 'cradle=false'
shelf-bay-cradle|-D 'part="device-shelf"' -D 'device="sg108e"' -D 'bay=true' -D 'cradle=true'
rear-cover-solid|-D 'part="rear-cover"' -D 'slot=false' -D 'solid=true'
foot|-D 'part="foot"' -D feet_h=10 -D feet_inset=6
shelf-nuc|-D 'part="device-shelf"' -D 'device="nuc"'
shelf-switch|-D 'part="device-shelf"' -D 'device="sg108e"'
blank-1u|-D 'part="blank"'
nuc-front-2|-D 'part="device-front"' -D 'device="nuc"' -D 'piece=1'
rear-cover|-D 'part="rear-cover"' -D 'slot=false'
cassette-front|-D 'part="cassette"'
cassette-back|-D 'part="cassette"' -D 'back=true' -D 'piece=1'
fit-test|-D 'part="fit-test"'
light-bar|-D 'part="light-bar"'
keystone-panel|-D 'part="keystone-panel"'
brick-caddy|-D 'part="brick-caddy"'
cable-clip|-D 'part="cable-clip"'
strip-carrier|-D 'part="strip-carrier"'
switch-front|-D 'part="device-front"' -D 'device="sg108e"'
post-upper-10inch|-D 'part="post"' -D 'piece=1' -D 'standard="10inch"' -D 'printer="custom"' -D 'custom_bed=[256,256,256]'
cassette-front-10inch|-D 'part="cassette"' -D 'standard="10inch"' -D 'printer="custom"' -D 'custom_bed=[256,256,256]'
cassette-back-10inch|-D 'part="cassette"' -D 'back=true' -D 'piece=1' -D 'standard="10inch"' -D 'printer="custom"' -D 'custom_bed=[256,256,256]'
cross-beam-10inch|-D 'part="cross-beam"' -D 'standard="10inch"' -D 'printer="custom"' -D 'custom_bed=[256,256,256]'
hp-front-10inch|-D 'part="hp-front"' -D 'standard="10inch"' -D 'printer="custom"' -D 'custom_bed=[256,256,256]'
fit-test-10inch|-D 'part="fit-test"' -D 'standard="10inch"' -D 'printer="custom"' -D 'custom_bed=[256,256,256]'
name-tag|-D 'part="name-tag"' -D 'name="node-01"'
EOF
  scad -D 'part="post"' -o "$OUT/bom.stl" rack-frame.scad 2>&1 | grep BOM || true
fi

python3 ../../site/check-params.py
for h in 4 5 6 10; do   # other heights pass the fit checks too
  scad --hardwarnings -D "rack_u=$h" -D 'layout=[["blank",1]]' -D 'part="side-panel"' -D 'detail=false' -o "$OUT/side.stl" rack-frame.scad >"$OUT/r.log" 2>&1 || { cat "$OUT/r.log"; fail "${h}U"; }
  echo "ok: ${h}U"
done
for c in frame screws joints parts stack; do check "$c" -D "check=\"$c\""; done
mix='layout=[["blank",1],["nuc"],["pi"],["lenovo-tiny"],["hp-mini"],["custom"]]'
for c in frame screws; do check "mixed $c" -D 'rack_u=10' -D "$mix" -D "check=\"$c\""; done
six='layout=[["hp-mini"],["hp-mini"],["hp-mini"],["hp-mini"],["sg108e"],["keystone"]]'   # the reference 6U build
slots6='slots=[[["hp-mini","node-01"],["rails"],["vent"]],[["hp-mini","node-02"],["rails"],["vent"]],[["hp-mini","node-03"],["rails"],["vent"]],[["hp-mini","node-04"],["rails"],["vent"]],[["sg108e"],["shelf",true,false],["slots"]],[["keystone",8],["caddy",3,true],["slots"]]]'   # the same build, per U
for c in frame screws bricks devices parts joints; do check "6U slots $c" -D 'rack_u=6' -D "$slots6" -D "check=\"$c\""; done
check "2U device over a splice" -D 'rack_u=6' -D 'led_strip=false' -D 'layout=[["blank",2],["dell-micro"]]' -D 'check="devices"'
for c in frame screws bricks devices parts joints; do check "6U build $c" -D 'rack_u=6' -D "$six" -D 'switch_tray=false' -D 'rear="cover"' -D "check=\"$c\""; done
for u in 8 5; do check "magnet ${u}U parts" -D 'side="magnet"' -D "rack_u=$u" -D 'layout=[["blank",1]]' -D 'check="parts"'; done
ten=(-D 'standard="10inch"' -D 'printer="custom"' -D 'custom_bed=[256,256,256]')   # EIA 10-inch: open-sided cassettes keep the inner wall
for c in frame screws joints parts stack; do check "10inch $c" "${ten[@]}" -D "check=\"$c\""; done
for p in monolith studio; do for c in joints parts; do check "$p $c" -D "preset=\"$p\"" -D "check=\"$c\""; done; done

# the checks can fail: a planted overlap and a too-small printer must be caught
scad -D 'check="control"' -o "$OUT/control.stl" fit-check.scad >"$OUT/control.log" 2>&1 || true
if grep -q 'top level object is empty' "$OUT/control.log" || python3 overlap-report.py "$OUT/control.stl" >/dev/null; then fail "control overlap not detected"; fi
if scad --hardwarnings -D 'bed=[180,180,180]' -D 'part="hp-front"' -o "$OUT/x.stl" rack-frame.scad >/dev/null 2>&1; then fail "a 180 mm bed was not rejected"; fi
echo "ok: control"
rm -f "$OUT"/{check,side,x,bom,control}.stl "$OUT"/*.log
echo "all checks passed ($OUT)"
