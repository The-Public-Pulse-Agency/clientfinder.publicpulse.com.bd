#!/usr/bin/env bash
# Regenerate the OG share image from scripts/og/og-image.html.
# Renders with headless Chrome at 1200x800 then crops the top
# 1200x630 region (Chrome adds ~85px overhead at exact 1200x630).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SRC="$ROOT/scripts/og/og-image.html"
OUT="$ROOT/apps/web/public/og-image.png"
TMP="$(mktemp -d)"
RAW="$TMP/og-raw.png"

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless --disable-gpu --no-sandbox --hide-scrollbars \
  --window-size=1200,800 --force-device-scale-factor=1 \
  --virtual-time-budget=10000 \
  --screenshot="$RAW" "file://$SRC"

node -e "
require('sharp')('$RAW')
  .extract({ left: 0, top: 0, width: 1200, height: 630 })
  .toFile('$OUT')
  .then(i => console.log('OG image:', i.width + 'x' + i.height, '·', i.size, 'bytes'));
"

rm -rf "$TMP"
