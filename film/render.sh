#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p ../out
id=${1:-ResolveV2}
case "$id" in
ResolveV2) suffix="";;
Feed) suffix="-1080x1350";;
Vertical) suffix="-1080x1920";;
*) exit 2;;
esac
if [ "$#" -gt 1 ]; then
  dir="../review/$2/$id"
  mkdir -p "$dir"
  frames=${3:-5,43,108,166,222,326,432,498,589,698,795,833,996,1163,1241,1319,1380,1512,1598,1676,1788,1891,2033,2155,2250,2320,2372,2495,2560,2659,2770,2896,3030}
  npx remotion render "$id" "$dir" --frames="$frames" --image-format=png --is-production=false --concurrency=4 > "$dir.log" 2>&1 || { tail -28 "$dir.log"; exit 1; }
  tail -c 250 "$dir.log"
else
  file="../out/resolve-launch-v2$suffix.mp4"
  npx remotion render "$id" "$file" --codec=h264 --crf=17 --pixel-format=yuv420p --color-space=bt709 --jpeg-quality=98 --concurrency=5 --audio-codec=aac --x264-preset=fast > "../out/$id.log" 2>&1 || { tail -28 "../out/$id.log"; exit 1; }
  sh conform.sh "$file"
  ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,pix_fmt,width,height,r_frame_rate,avg_frame_rate,duration -of default=nw=1 "$file"
fi
