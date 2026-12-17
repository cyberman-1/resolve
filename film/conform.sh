#!/bin/sh
set -eu
ffmpeg -v error -y -i "$3" -i "../out/line03/$2.wav" -map 0:v:0 -map 1:a:0 -c:v copy -ar 48000 -c:a aac -b:a 256k -movflags +faststart "$1.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,pix_fmt,r_frame_rate,duration,nb_frames -of csv "$1.mp4"
