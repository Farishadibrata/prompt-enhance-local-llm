#!/bin/sh
# Crops one area of a screenshot at full resolution and enlarges it.
# Usage: zoom.sh <image> <X,Y,W,H in percent of the image, e.g. 50,0,50,30> [out.png]
#        zoom.sh --compare <image> <reference> <X,Y,W,H> [out.png]
set -eu
command -v magick >/dev/null || { echo "ImageMagick is missing: brew install imagemagick" >&2; exit 1; }
mode=zoom
if [ "${1:-}" = "--compare" ]; then mode=compare; shift; ref=$2; img=$1; shift 2; else img=${1:?image path}; shift; fi
area=${1:?area as X,Y,W,H in percent}; out=${2:-$(cd "${TMPDIR:-/tmp}" && pwd)/ui-zoom-$$.png}
crop() { # image, output
  set -- "$1" "$2" $(magick identify -format '%w %h' "$1[0]") $(echo "$area" | tr ',' ' ')
  set -- "$1" "$2" "$3" "$4" $(echo "$3 $4 $5 $6 $7 $8" | awk '$3<0||$4<0||$5<=0||$6<=0||$3+$5>101||$4+$6>101{exit} {printf "%d %d %d %d", $1*$3/100, $2*$4/100, $1*$5/100, $2*$6/100}')
  [ $# -eq 8 ] || { echo "Bad area $area. Use X,Y,W,H as percent of the image (0-100), not pixels. Image is $3x$4." >&2; exit 1; }
  x=$5; y=$6; w=$7; h=$8
  magick "$1[0]" -crop "${w}x${h}+${x}+${y}" +repage -filter point -resize '1600x1600' "$2"
  echo "$1: source pixels x=$x..$((x + w)) y=$y..$((y + h)) (image is $3x$4)"
}
# Three zooms per image, then answer. The count resets after 10 minutes.
log="${TMPDIR:-/tmp}/ui-zoom-count-$(cksum <"$img" | cut -d' ' -f1)"
[ -n "$(find "$log" -mmin -10 2>/dev/null)" ] || : >"$log"
if [ "$(wc -l <"$log")" -ge 3 ]; then
  echo "Zoom limit reached for this image. Stop looking and answer now with what was measured." >&2; exit 1
fi
if [ $mode = zoom ]; then crop "$img" "$out"; else
  t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
  crop "$img" "$t/a.png"; crop "$ref" "$t/b.png"
  magick "$t/a.png" "$t/b.png" -bordercolor red -border 4 -append "$out"; echo "Top: current. Bottom: reference."
fi
echo x >>"$log"
echo "Open with the read tool: $out"
