# Line 03

This is the editable 52-second film for Resolve. See [brief](brief.md), [music cues](cues.json) and [timed screen titles](src/captions.json). The three layouts use one 60 Hz timeline with separate desktop and portrait camera windows. The changing sample advances one animation frame per capture. Held states reuse a high-resolution still. Camera, cursor, keycaps, ripples, type and easing render at the output frame rate. The assignment and date are sample edits. Downloads happen in Chromium. The webhook scene stops at preview. Browser offline refers to the bundled demo after loading.

## Render from prepared frames

Run from the repository root with Node 22.13+, FFmpeg and FFprobe. The local production checkout already has the capture, toolchain and fonts.

```sh
sh film/deliver.sh
```

For just the master use `sh film/render.sh ResolveV2`. Feed and Vertical are separate composition names. Each render replaces its v2 output. The script conforms the guide audio to exactly 2,496,000 samples and preserves the H.264 picture. For a music pass replace public/guide.m4a after preparation. Do not commit recorded frames, sound or movies.

## Rebuild on a clean checkout

Install the Python dependencies as in the root README. Install the locked studio toolchain and isolated optional browser tools once.

```sh
(cd film && npm ci)
npm install --prefix verification/tools --no-save --no-package-lock playwright@1.66.0
verification/tools/node_modules/.bin/playwright install chromium
```

The following starts a throwaway local service in a dedicated terminal. Stop if the path is in use. Do not run captures against your archive.

```sh
export RESOLVE_DB=/tmp/resolve-v2.db
test ! -e "$RESOLVE_DB" && .venv/bin/python seed_data.py && \
  WEBHOOK_URL=http://127.0.0.1:8713/report .venv/bin/uvicorn backend.main:app --port 8712 --no-access-log
```

In another terminal, from the root, run

```sh
export NODE_PATH="$PWD/verification/tools/node_modules"
sh film/prepare.sh
(cd film && npm run check)
sh film/proof.sh proof
sh film/deliver.sh
```

Preparation makes the silent track, copies bundled fonts and records the plates. It checks the database path, receiver host, meeting 8 and missing owner. It restores the sample action on exit. The seeded dates are relative, so refresh the Friday title in src/captions.json if you change the sample. Stop the disposable server and remove only the database you just created. To open Studio after preparing, run `cd film && npm run dev`.

With Pillow available in the Python environment, extract encoded frame contacts and check every presentation timestamp from the root.

```sh
for file in out/resolve-launch-v2*.mp4; do .venv/bin/python film/frames.py "$file"; done
```

Review the peaks and contacts under review/final. The full frame numbers include adjacent cuts, midpoints and gesture cues. A flat color at a chapter boundary is the full-page transition. The timestamp test measures cadence. Inspect movement and reading holds separately.
