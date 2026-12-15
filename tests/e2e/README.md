# Local browser verification

Start the disposable seeded instance on port 8712 as described in [film setup](../../film/README.md). Never point these tools at an archive. Review creates and deletes a sample, landing writes the sample command to the browser clipboard and screenshots contain meeting names. Install the test tools once outside the shipped application.

```sh
npm install --prefix verification/tools --no-save --no-package-lock playwright@1.66.0 axe-core@4.14.1 lighthouse@12.8.2
verification/tools/node_modules/.bin/playwright install chromium
export NODE_PATH="$PWD/verification/tools/node_modules"
export PATH="$NODE_PATH/.bin:$PATH"
for suite in landing review workspace; do
  node "tests/e2e/$suite.cjs" http://127.0.0.1:8712 || break
done
node tests/e2e/audit.cjs local
sh tests/e2e/lh.sh local
```

The landing suite cuts browser networking after load. Review uses the actual API and intercepts clipboard text in memory. Workspace uses fixtures to test processing, delivery confirmation, downloads, focus and the failure path. Its deliberate HTTP 502 is expected once per device. None of these tests needs model inference or a webhook receiver.

The audit writes screenshots and Lighthouse JSON to review/local. It injects axe with CSP bypass in its own contexts only. The other suites use the real policy. It covers both themes, four viewport widths, reduced motion, download availability, search and empty/error cases. Axe runs at 360 and 1280. The Lighthouse script takes CHROME_PATH if set. Scores are for a local mobile simulation. Stop the test server before removing its temporary database.
