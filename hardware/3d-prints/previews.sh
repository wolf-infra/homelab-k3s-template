#!/usr/bin/env bash
# Render preview images of design variants: previews.sh variants.txt outdir
# Locally: docker run --rm -v "$PWD:/w" -w /w openscad/openscad:trixie bash previews.sh variants.txt out
# Each line of variants.txt: name|camera|openscad -D options (separated by spaces)
#   camera: front (3/4 front), back (3/4 back), top, side
set -euo pipefail
list=$(realpath "$1"); mkdir -p "$2"; out=$(realpath "$2")
cd "$(dirname "$0")"
declare -A cam=([front]="0,0,0,62,0,28,0" [back]="0,0,0,62,0,208,0" [top]="0,0,0,25,0,20,0" [side]="0,0,0,80,0,90,0" [face]="0,0,0,90,0,0,0")
# Close-ups (eye x,y,z, centre x,y,z) on the default 8U rack: W = 224, depth 230, H = 356
declare -A eye=([corner]="-90,-150,470,40,40,356" [blanks]="112,-430,110,112,0,80" [topview]="112,40,980,112,118,360" [rear]="300,520,330,112,230,250")
xv=(); command -v xvfb-run >/dev/null && xv=(xvfb-run -a)   # the openscad/openscad image renders headless without it
backend=(); "${OPENSCAD:-openscad}" --help 2>&1 | grep -q -- '--backend' && backend=(--backend=manifold)
while IFS='|' read -r name view opts; do
  [[ -z "$name" || "$name" == \#* ]] && continue
  args=(); eval "args=($opts)"
  echo "== $name ($view): $opts"
  if [[ -n "${eye[$view]:-}" ]]; then camargs=(--camera "${eye[$view]}" --projection=p); else camargs=(--viewall --autocenter --camera "${cam[$view]}"); fi
  ${xv[@]+"${xv[@]}"} "${OPENSCAD:-openscad}" --render ${backend[@]+"${backend[@]}"} "${camargs[@]}" --imgsize 1200,1500 --colorscheme Tomorrow \
    "${args[@]}" -o "$out/$name.png" rack-frame.scad 2>&1 | grep -E 'ERROR|WARNING|BOM' || true
  [[ -s "$out/$name.png" ]] || { echo "FAILED: $name"; exit 1; }
done < "$list"
