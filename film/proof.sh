#!/bin/sh
set -eu
for id in ResolveV2 Feed Vertical; do
 sh film/render.sh "$id" "$1" "${2-}"
done
