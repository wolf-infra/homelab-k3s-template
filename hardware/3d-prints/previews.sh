#!/usr/bin/env bash
# Render preview images of design variants: previews.sh variants.txt outdir
# Each line of variants.txt: name|camera|openscad -D options (separated by spaces)
#   camera: front (3/4 front), back (3/4 back), top, side
set -euo pipefail
list=$(realpath "$1"); mkdir -p "$2"; out=$(realpath "$2")
cd "$(dirname "$0")"
declare -A cam=([front]="0,0,0,62,0,28,0" [back]="0,0,0,62,0,208,0" [top]="0,0,0,25,0,20,0" [side]="0,0,0,80,0,90,0")
while IFS='|' read -r name view opts; do
  [[ -z "$name" || "$name" == \#* ]] && continue
  args=(); eval "args=($opts)"
  echo "== $name ($view): $opts"
  xvfb-run -a "${OPENSCAD:-openscad}" --render --backend=manifold --viewall --autocenter --imgsize 1200,1500 --colorscheme Tomorrow \
    --camera "${cam[$view]}" "${args[@]}" -o "$out/$name.png" rack-frame.scad 2>&1 | grep -E 'ERROR|WARNING|BOM' || true
  [[ -s "$out/$name.png" ]] || { echo "FAILED: $name"; exit 1; }
done < "$list"
