#!/bin/sh
set -eu
cd "$(dirname "$0")"
id=${1:-Master}
folder="../review/logs/film/$id"
mkdir -p "$folder"
node_modules/.bin/remotion render "$id" "$folder" --frames="${2:-0,74,142,201,352,510,590,731,889,987,1106,1180,1230,1310,1441,1547,1590,1705,1840,1944,2011,2056,2151,2230,2385,2550,2660,2730,2850,3119}" --scale=0.5 --image-format=png --is-production=false --concurrency=4 > "$folder.log" 2>&1 || { tail -26 "$folder.log"; exit 1; }
