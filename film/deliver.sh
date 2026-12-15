#!/bin/sh
set -eu
for id in ResolveV2 Feed Vertical; do
  sh film/render.sh "$id"
done
cp film/cues.json out/cues.json
