# Line 03 · Resolve launch film

The [brief](brief.md), [storyboard](storyboard.md), [cue sheet](cues.json) and [captions](src/captions.json) use a single 60 fps grid. The master, feed and vertical edits each run 3,120 frames. The landscape short runs 900. All commands below run from the root of the Resolve checkout on `v3-art-direction`.

## With this take already on disk

The current images, local fonts, paper texture and mastered audio live under `out/line03/`. Regenerating sound or rendering will replace the respective local outputs. Keep those files with their matching camera manifest. No Docker service is needed to render them.

```sh
(cd film && npm run check)
node --test film/test.cjs
sh film/deliver.sh
```

To render one file, choose one command.

```sh
sh film/render.sh Master
sh film/render.sh Feed
sh film/render.sh Vertical
sh film/render.sh Short
(cd film && node_modules/.bin/remotion still Master ../out/resolve-launch-poster.png --frame=261)
```

|Composition|Output under out/|Size|
|---|---|---|
|Master|resolve-launch-master-1920x1080.mp4|1920 × 1080|
|Feed|resolve-launch-1080x1350.mp4|1080 × 1350|
|Vertical|resolve-launch-1080x1920.mp4|1080 × 1920|
|Short|resolve-launch-15s.mp4|1920 × 1080|
|Master frame 261|resolve-launch-poster.png|1920 × 1080|

Studio uses the same mastered audio and local assets. Launch with `(cd film && npm run dev -- --port=3185)`. The `EndCardDocker` composition is the final 360 frames in isolation. Its component takes a local frame number. The `EndCardDownload` type in `src/Print.tsx` reserves a future component taking a frame and an approved destination. To switch, supply the implementation and destination, replace the call in Close and register the new standalone composition. No download destination has been approved.

## From a clean checkout

Use Node 22.13+ in the 22 series, the project's Python 3.14 virtual environment, Pillow for QA, OpenSSL, FFmpeg and FFprobe. The composing toolchain is locked in this directory. The production workstation used Node 22.23.2. Install these once on a fresh checkout. Downloads require network access unless cached.

```sh
(cd film && npm ci && npm run check)
npm install --prefix verification/tools --no-save --no-package-lock playwright@1.66.0
verification/tools/node_modules/.bin/playwright install chromium
(cd film && node_modules/.bin/remotion browser ensure)
```

`src/take.json` is text only. It carries plate paths, measured boxes, cursor positions, viewport sizes, pixel scales and the observed Compose health field. It allows type-checking before capture. The actual screenshots, audio and local job logs are excluded from Git.

### Regenerate the plates and film/src/take.json

Start local Ollama with cloud features disabled and a local `qwen2.5-coder:7b` available to the Docker host alias. Use Docker Compose with support for `!reset` and `--wait`. Leave port 8765 free. These commands require Docker and local browser access.

```sh
sh film/stage.sh
sh film/prepare.sh
sh film/stage.sh down
node film/sound.cjs
(cd film && npm run check)
node --test film/test.cjs
```

Stage combines the base Compose file and `film/compose.yaml` in project `resolve-film5`. It drops the database mount and environment file, checks loopback binding, builds the image, seeds `/tmp/resolve-v3.db` on container tmpfs using `seed_data.py` and starts an internal loopback receiver with an ephemeral key. The down command checks the project label. Run it also after an interrupted shoot. No production archive is needed.

`sh film/prepare.sh` is the full regeneration command against that stage. To rebuild just the manifest from retained local take logs and plates, use `node film/manifest.cjs`. The manifest check stops if the new first unsupported item diverges from the filmed decision. Review any new take against [the claims audit](../review/claims-audit.md) before publishing. Fresh model output, timestamps, IDs and dates may change. Picture and sound use fixed frame inputs and seeded generators once the take is locked.

Each format gets a separate Chromium capture with reduced motion. The viewports are 1180 × 1120 at 2.5×, 486 × 1080 at 3× and 412 × 1120 at 3×. Static states reuse their own still. Playwright advances the live comparison slider one measured position per 60 Hz source frame, including both endpoints. The camera, cursor, keycaps, ripples and graphics render on that same grid. The stage montage cuts out inference waits. It uses the actual states of three separate jobs. The real model rejection and the reviewed sample are separate records. The reviewer edit is scripted through the real form. The dashboard count and row are two views of the same before and after states. The receiver verifies a fresh HMAC and completed assignment before returning 204. The offline test affects only Chromium after the sample has loaded.

### Sound and review

`node film/sound.cjs` synthesizes stereo pen, paper, stamp, keycaps, pulse and resolve stems in `out/stems/`. That directory also contains the full and short premixes. Each frame is 800 samples at 48 kHz. The two-pass masters are `out/line03/mix.wav` and `cut.wav`. The render script uses Remotion for H.264 picture and FFmpeg to mux the corresponding master as stereo AAC without re-encoding the picture.

```sh
sh film/proof.sh Master
sh film/render.sh Preview 3
.venv/bin/python film/frames.py review/logs/film/pass-3.mp4
```

Preview is a 960 × 540, 30 fps proxy. Choose a fresh pass number for new edits to preserve earlier evidence. Inspect the contact sheets before delivery. After rendering the four movies, run the following checks.

```sh
for name in resolve-launch-master-1920x1080 resolve-launch-1080x1350 resolve-launch-1080x1920 resolve-launch-15s; do
  .venv/bin/python film/frames.py "out/$name.mp4" > "review/logs/film/$name.txt" || exit 1
  ffmpeg -nostats -hide_banner -i "out/$name.mp4" -vn -af loudnorm=I=-14:TP=-1:LRA=9:print_format=summary -f null - 2>&1 | grep -E 'Input Integrated|Input True Peak'
done
node film/inspect.cjs out/line03/mix.wav out/resolve-launch-master-1920x1080.mp4 out/resolve-launch-1080x1350.mp4 out/resolve-launch-1080x1920.mp4 out/resolve-launch-15s.mp4
RESOLVE_DB=/tmp/resolve-v3.db .venv/bin/pytest -q
.venv/bin/python scripts/check-tracked.py
```

The decoded checks write contacts, midpoint sheets, frame hashes, repeated-frame ranges and FFmpeg logs under `review/logs/film/<movie name>/`. Read timing errors separately from intentional holds. See the [verdict](../review/film-verdict.md) for the release evidence.
