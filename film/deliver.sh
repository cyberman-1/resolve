#!/bin/sh
set -eu
for id in Master Feed Vertical Short; do sh film/render.sh "$id"; done
cd film
node_modules/.bin/remotion still Master ../out/resolve-launch-poster.png --frame=261
