# Browser verification

Use a sample database. The script saves dashboard screenshots, including meeting names and tasks, under verification/. It also copies sample snippets to the browser clipboard.

From the project root with the Python environment active, run the following in one terminal.

```sh
export RESOLVE_DB="$(mktemp -d)/browser.db"
python seed_data.py
uvicorn backend.main:app
```

In another terminal with Node.js installed, run the following.

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/e2e/landing.cjs http://127.0.0.1:8000
node tests/e2e/workspace.cjs http://127.0.0.1:8000
```

Playwright is optional for development. The Python test suite does not invoke it. The full desktop screenshot includes the sticky stage's scroll distance. Use desktop-reduced-full.png to see all three stages in a single view.

The workspace suite intercepts API traffic with Playwright fixtures. It exercises file selection, processing, downloads and webhook confirmation without running Ollama or contacting a webhook. Chromium may report one network diagnostic per device for the injected HTTP 502. The suite checks its exact source and message and fails on other console errors or warnings. Compare the demo and real results layout in `verification/continuity-*.png`.
