#!/bin/sh
set -eu
cd "$(dirname "$0")"
id=$1
audio=mix
log=../review/logs/film
mkdir -p "$log"
case "$id" in
 Preview) dst="$log/pass-${2:?pass number}";set -- --scale=0.5 --is-production=false --crf=18 --x264-preset=veryfast;;
 Master) dst=../out/resolve-launch-master-1920x1080;set --;;
 Feed) dst=../out/resolve-launch-1080x1350;set --;;
 Vertical) dst=../out/resolve-launch-1080x1920;set --;;
 Short) dst=../out/resolve-launch-15s;audio=cut;set --;;
 *) exit 2;;
esac
if [ "$id" != Preview ]; then set -- --crf=15 --x264-preset=fast; fi
node_modules/.bin/remotion render "$id" "$log/$id.video.mp4" --muted --codec=h264 --pixel-format=yuv420p --color-space=bt709 --jpeg-quality=99 --concurrency=5 "$@" > "$log/$id-render.log" 2>&1 || { tail -24 "$log/$id-render.log";exit 1; }
sh conform.sh "$dst" "$audio" "$log/$id.video.mp4"
