#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p public/fonts public/takes
cp ../frontend/assets/fonts/*.woff2 public/fonts/
cp ../frontend/assets/img/mark.svg ../frontend/assets/img/grain.png public/
ffmpeg -loglevel error -y -f lavfi -i anullsrc=r=48000:cl=stereo -t 52 -c:a aac public/guide.m4a
node capture.cjs http://127.0.0.1:8712
