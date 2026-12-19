# Local browser verification

Start from the repository root with the virtual environment active. The design reference is opt-in. In a separate terminal run

```sh
export RESOLVE_DB=/tmp/resolve-v3.db
python seed_data.py
RESOLVE_DEV=1 uvicorn backend.main:app --host 127.0.0.1 --port 8712 --no-access-log
```

Use the standard eight-meeting seed, including Launch review as meeting 8. Never point these tools at an archive. Review creates and deletes a sample, landing writes the sample command to the browser clipboard and screenshots contain meeting names. Install the test tools once outside the shipped application.

```sh
npm install --prefix verification/tools --no-save --no-package-lock playwright@1.66.0 axe-core@4.14.1 lighthouse@12.8.2
verification/tools/node_modules/.bin/playwright install chromium firefox webkit
export NODE_PATH="$PWD/verification/tools/node_modules"
export PATH="$NODE_PATH/.bin:$PATH"
python tests/e2e/contrast.py
node tests/e2e/states.cjs
# One contact sheet per pass, using ImageMagick. Change 1 to 2 for pass two.
node tests/e2e/proof.cjs 1
for suite in landing review workspace; do
  node "tests/e2e/$suite.cjs" http://127.0.0.1:8712 || break
done
node tests/e2e/audit.cjs local
sh tests/e2e/lh.sh local
```

The landing suite cuts browser networking after load. Review uses the actual API and intercepts clipboard text in memory. Workspace uses fixtures to test processing, delivery confirmation, downloads, focus and the failure path. Its deliberate HTTP 502 is expected once per device. None of these tests needs model inference or a webhook receiver.

The audit writes screenshots and Lighthouse JSON to review/local. It injects axe with CSP bypass in its own contexts only. The other suites use the real policy. It covers both themes, four viewport widths, reduced motion, download availability, search and empty/error cases. Axe runs at 360 and 1280. The Lighthouse script takes CHROME_PATH if set. Scores are for a local mobile simulation. Stop the test server before removing its temporary database.

## Phase 3 motion

With the same seed and NODE_PATH as above, install ffmpeg and ImageMagick on the test host. Run each command separately while the machine is idle.

```sh
node tests/e2e/edition.cjs 4
node tests/e2e/motion.cjs 4
node tests/e2e/motion-trace.cjs
```

The first script pauses playback and seeks Web Animations at 1000/60 ms intervals. For input-driven shots it advances scroll position or range value once per frame. ffmpeg samples four frames per sequence and ImageMagick assembles one sheet. The script creates a disposable sample to exercise save and completion, then removes it. It also runs live 4× CPU checks in both motion modes. The second script records real unpaused CDP traces and browser performance entries without taking screenshots. Both require port 8712 and the disposable database. All output under review/motion stays ignored.

## Revised Phase 3 comparison

From the root, with the same isolated server, test dependencies and browser path as above, run `sh tests/e2e/edition.sh 3`. Change the number for each pass. The runner uses the project virtual environment for pytest. It combines static stills from edition.cjs and motion.cjs in `review/edition-3/sheet.jpg`, then runs state, landing, review, workspace, axe and Lighthouse checks. Standalone motion runs now need a matching static set first. Keep all output directories untracked. Workspace intercepts API calls and can overlap the accessibility scans. Performance runs wait for both. Inspect the actual numbers, since a successful Lighthouse invocation only means it produced reports.

## How it works

Use a freshly built disposable service on 127.0.0.1 port 8713 with the same seed. Check that the served section matches the checkout. Keep other tests idle during tracing. Pick a new label in place of `after` to retain earlier runs.

```sh
node tests/e2e/howitworks-sheets.cjs after
node tests/e2e/howitworks-trace.cjs after
node tests/e2e/howitworks.cjs http://127.0.0.1:8713
```

The sheets use ImageMagick. Each frame advances the viewport center by 5% of section height. Read across then down, 25 frames from −10% to 110% and 25 returning. Inspect all four `review/howitworks-after-*.png` files. Stills, timing samples and Chrome traces stay in the ignored `review/howitworks/` folder.

The trace uses 4× CPU and unpaused synthetic wheel input. Frame counts come from Chrome trace events within the marked gestures. Repeats compare consecutive scroll positions during motion, excluding stationary endpoints. Event Timing covers opening and dismissing keyboard help separately. The boundary test checks computed styles and geometry on both passes, emulates reduced motion, and simulates a missing timeline feature by excluding its CSS enhancement.

## Phase 4

On the disposable seed, with NODE_PATH set as above, run `node tests/e2e/matrix.cjs` and `node tests/e2e/preferences.cjs`. Run the four longer suites with each engine as well.

```sh
for engine in chromium firefox webkit; do
  for suite in landing review states workspace; do
    RESOLVE_BROWSER="$engine" node "tests/e2e/$suite.cjs" http://127.0.0.1:8712 || exit 1
  done
done
```

On macOS WebKit, use Option+Tab for full control traversal. WebKit's screenshot synchronization injects an inline stylesheet blocked by the application policy. That suite omits WebKit screenshots. Clipboard reads use a memory shim outside Chromium. The Firefox mobile context uses a narrow viewport with touch. The separate preferences test simulates CSS zoom and doubles computed font sizes. Hardware screen readers and physical displays require separate testing.

For ten extra axe scans on each of two Chromium viewports, run
`RESOLVE_AXE=1 node tests/e2e/workspace.cjs http://127.0.0.1:8712`.
The mock API makes failed and running analysis, an invalid upload, undo, delivery preview, failed delivery and offline settings reproducible.

### Phase 4b analysis

With the same disposable eight-meeting seed on port 8712, run `node tests/e2e/analysis.cjs` under each RESOLVE_BROWSER. It intercepts jobs and the meeting response, checks two viewports, source validity, progress changes across reload, keyboard cancellation and safe rendering. For an actual local run use `RESOLVE_LIVE=1 node tests/e2e/analysis.cjs` with the server configured for an installed model. It creates a disposable sample, stops after the first excerpt, compares the saved report and removes the sample. Avoid other inference during benchmarks.

## Static site

From the project root run `python3 -m http.server 8080 --directory frontend --bind 127.0.0.1`. In a second terminal with NODE_PATH set as above, run `node tests/e2e/landing.cjs http://127.0.0.1:8080`. Chromium maps resolve.test to that same server to exercise public links, keyboard setup, fallback copying and wheel scrolling. Pass a deployed HTTPS origin instead to check the live site. Request counts include the social image and touch icon.
