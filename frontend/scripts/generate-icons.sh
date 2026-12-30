#!/bin/sh
# Regenerates the PWA icons to match public/icon.svg. Needs ImageMagick 7 (`magick`).
# The gradient is drawn here because ImageMagick's own SVG renderer ignores it,
# so keep these colours and the corner radius in step with icon.svg.
set -eu
cd "$(dirname "$0")/../public"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

sed '/<rect /d' icon.svg > "$work/letter.svg"
magick -background none "$work/letter.svg" -resize 512x512 "$work/letter.png"

# Square tile: Android (maskable) and iOS crop the corners themselves. The T sits
# inside the central 80% safe zone that maskable icons need.
magick -size 512x512 -define gradient:vector=0,0,511,511 "gradient:#6366f1-#7c3aed" \
  "$work/letter.png" -composite "$work/square.png"
magick "$work/square.png" \
  \( -size 512x512 xc:black -fill white -draw "roundrectangle 0,0,511,511,116,116" \) \
  -alpha off -compose CopyOpacity -composite "$work/rounded.png"

magick "$work/rounded.png" -resize 192x192 -strip PNG32:pwa-192x192.png
magick "$work/rounded.png" -strip PNG32:pwa-512x512.png
magick "$work/square.png" -strip PNG24:pwa-maskable-512x512.png
magick "$work/square.png" -resize 180x180 -strip PNG24:apple-touch-icon.png
# Android draws the status bar badge from the alpha channel only: the T alone.
magick "$work/letter.png" -resize 96x96 -strip PNG32:badge-96x96.png
