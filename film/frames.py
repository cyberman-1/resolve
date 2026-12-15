"""Decode every frame, check cadence and extract cut-adjacent frames plus midpoints."""

import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw

src = Path(sys.argv[1])
cues = json.loads(Path("film/cues.json").read_text())
out = Path("review/final") / src.stem
out.mkdir(exist_ok=True, parents=True)
shots = cues["shots"]
wanted = {0, 3119}
for shot in shots:
    a, b = shot["frame"], shot["end"]
    wanted.update([a, a + 12, (a + b) // 2, b - 12, b])
for f in cues["hits"]:
    wanted.update([f - 2, f + 6])
frames = sorted(wanted)
info = json.loads(
    subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "frame=best_effort_timestamp_time",
            "-of",
            "json",
            src,
        ]
    )
)
times = [float(f["best_effort_timestamp_time"]) for f in info["frames"]]
assert (
    len(times) == 3120 and max(abs(t - i / 60) for i, t in enumerate(times)) < 0.00001
)
print(
    src,
    "3120 timestamps at 60 Hz, max deviation",
    max(abs(t - i / 60) for i, t in enumerate(times)),
)
sel = "select=" + "+".join(f"eq(n\\,{i})" for i in frames)
subprocess.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-i",
        src,
        "-vf",
        sel,
        "-fps_mode",
        "vfr",
        "-q:v",
        "2",
        "-start_number",
        "0",
        out / "grab-%03d.jpg",
    ],
    check=True,
)
for i, f in enumerate(frames):
    (out / f"grab-{i:03}.jpg").replace(out / f"f{f:04}.jpg")
for group, subset in [
    ("peaks", [(s["frame"] + s["end"]) // 2 for s in shots]),
    ("contacts", frames),
]:
    sample = Image.open(out / "f0000.jpg")
    wide = sample.width > sample.height
    columns = 4 if group == "peaks" else 6
    w = (425 if wide else 245) if group == "peaks" else (275 if wide else 150)
    h = round(w * sample.height / sample.width)
    sheet = Image.new(
        "RGB",
        (columns * w, ((len(subset) + columns - 1) // columns) * (h + 16)),
        "#292823",
    )
    draw = ImageDraw.Draw(sheet)
    for i, f in enumerate(subset):
        img = Image.open(out / f"f{f:04}.jpg")
        x, y = i % columns * w, i // columns * (h + 16)
        sheet.paste(img.resize((w, h), Image.Resampling.LANCZOS), (x, y))
        draw.text((x + 3, y + h + 1), str(f), fill="white")
    sheet.save(out / (group + ".jpg"), quality=91)
