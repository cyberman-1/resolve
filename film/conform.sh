#!/bin/sh
# Align the AAC edit list to 3120 frames, without another video encode.
set -eu
file=$1
ffmpeg -v error -y -i "$file" -map 0:v:0 -map 0:a:0 -c:v copy -af 'apad,atrim=end_sample=2496000' -ar 48000 -c:a aac -b:a 128k -movflags +faststart "$file.mux.mp4"
mv "$file.mux.mp4" "$file"
