"""Decoded picture and sound gate. Keep all evidence outside source control."""

import json
import subprocess
import sys
from itertools import pairwise
from pathlib import Path

from PIL import Image, ImageDraw

src = Path(sys.argv[1])
out = Path("review/logs/film") / src.stem
out.mkdir(exist_ok=True, parents=True)
cues = json.loads(Path("film/cues.json").read_text())


def read(*cmd):
    return subprocess.check_output(cmd, text=True)


preview = src.name.startswith("pass-")
short = "15s" in src.name
fps = 30 if preview else 60
duration = 15 if short else 52
steps = 60 // fps
n = fps * duration
info = read(
    "ffprobe",
    "-v",
    "error",
    "-show_entries",
    "stream=codec_name,width,height,pix_fmt,r_frame_rate,avg_frame_rate,duration,nb_frames,sample_rate,channels",
    "-of",
    "compact",
    src,
)
print(src, info, sep="\n")
assert (
    "codec_name=h264" in info and "pix_fmt=yuv420p" in info and "codec_name=aac" in info
)
assert f"avg_frame_rate={fps}/1" in info and f"nb_frames={n}" in info
timestamps = read(
    "ffprobe",
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "frame=best_effort_timestamp_time",
    "-of",
    "csv=p=0",
    src,
)
t = [float(s.split(",")[0]) for s in timestamps.splitlines() if s and s[0].isdigit()]
error = max(abs(x - i / fps) for i, x in enumerate(t))
assert len(t) == n and error < 1e-5
marks = [s[0] for s in cues["shots"]] + [3120]
segments = cues["cut"] if short else list(pairwise(marks))
frames, peaks = set(), []
offset = 0
for a, b in segments:
    peaks.append((offset + (b - a) // 2) // steps)
    for f in [a, b - 1, (a + b) // 2, *cues["gestures"], *cues["keys"], *cues["stamp"]]:
        if a <= f < b:
            frames.add((offset + f - a) // steps)
    offset += b - a
frames = sorted(frames)
sel = "select=" + "+".join(f"eq(n\\,{i})" for i in frames)
cmd = [
    "ffmpeg",
    "-hide_banner",
    "-nostats",
    "-y",
    "-i",
    src,
    "-filter_complex",
    f"[0:v]split=2[a][b];[a]freezedetect=n=-60dB:d=0.50,blackdetect=d=0.033:pix_th=0.08[v];[b]{sel}[p];[0:a]ebur128=peak=true:framelog=verbose,silencedetect=n=-65dB:d=0.35[s]",
    "-map",
    "[v]",
    "-f",
    "framehash",
    "-hash",
    "md5",
    out / "hashes",
    "-map",
    "[p]",
    "-fps_mode",
    "vfr",
    "-q:v",
    "2",
    "-start_number",
    "0",
    out / "grab-%03d.jpg",
    "-map",
    "[s]",
    "-f",
    "null",
    "-",
]
with open(out / "ffmpeg.log", "w") as log:
    subprocess.run(cmd, check=True, stderr=log)
hashes = [
    s.split(",")[-1].strip()
    for s in (out / "hashes").read_text().splitlines()
    if not s.startswith("#")
]
assert len(hashes) == n
dups = [i for i in range(1, n) if hashes[i] == hashes[i - 1]]
runs = []
for i in dups:
    if runs and i == runs[-1][1] + 1:
        runs[-1][1] = i
    else:
        runs.append([i - 1, i])
(out / "holds.json").write_text(json.dumps(runs))
print(
    "frames",
    n,
    "max PTS error",
    round(error, 8),
    "s, adjacent identical frames",
    len(dups),
    "longest runs",
    sorted(runs, key=lambda r: r[1] - r[0], reverse=True)[:4],
)
lines = (out / "ffmpeg.log").read_text().splitlines()
for s in lines:
    if any(
        x in s
        for x in (
            "freeze_start",
            "freeze_end",
            "black_start",
            "silence_start",
            "silence_end",
            "    I:",
            "    Peak:",
        )
    ):
        print(s.strip())
print("black intervals", sum("black_start" in s for s in lines))
for i, f in enumerate(frames):
    (out / f"grab-{i:03}.jpg").replace(out / f"f{f * steps:04}.jpg")
for group, subset in [("peaks", peaks), ("contacts", frames)]:
    im = Image.open(out / "f0000.jpg")
    wide = im.width > im.height
    columns = 4 if group == "peaks" else 7
    w = (375 if wide else 205) if group == "peaks" else (207 if wide else 127)
    h = round(w * im.height / im.width)
    sheet = Image.new(
        "RGB",
        (columns * w, ((len(subset) + columns - 1) // columns) * (h + 15)),
        "#34312d",
    )
    for i, f in enumerate(subset):
        img = Image.open(out / f"f{f * steps:04}.jpg")
        x, y = i % columns * w, i // columns * (h + 15)
        sheet.paste(img.resize((w, h), Image.Resampling.LANCZOS), (x, y))
        ImageDraw.Draw(sheet).text((x + 3, y + h + 1), str(f * steps), fill="white")
    sheet.save(out / (group + ".jpg"), quality=94)
