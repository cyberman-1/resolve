// Capture the two routes in fresh contexts. Animation frames come from motion.cjs.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const base = "http://127.0.0.1:8712";
const pass = process.argv[2];
assert.match(pass, /^\d+$/);
const dir = "review/edition-" + pass;
fs.mkdirSync(dir, { recursive: true });
const join = (files, layout, name, width = 1640) =>
  execFileSync("magick", [
    ...files,
    "-bordercolor",
    "#706c66",
    "-border",
    "4",
    layout,
    "-resize",
    String(width),
    dir + "/" + name + ".jpg",
  ]);
(async () => {
  const b = await chromium.launch();
  try {
    const guard = await b.newContext();
    assert.equal(
      (await (await guard.request.get(base + "/api/ai/status")).json())
        .database,
      "/tmp/resolve-v3.db",
    );
    await guard.close();
    const errors = [],
      summary = {};
    for (const page of ["home", "app"]) {
      let files = [];
      for (const colorScheme of ["light", "dark"])
        for (const width of [1280, 390]) {
          const p = await b.newPage({
            colorScheme,
            viewport: { width, height: 900 },
          });
          const id = [page, width, colorScheme].join("-");
          p.on("pageerror", (e) => errors.push(String(e)));
          p.on("request", (r) => {
            if (!r.url().startsWith(base + "/")) errors.push(r.url());
          });
          await p.addInitScript(() => {
            window.shifts = [];
            new PerformanceObserver((l) =>
              l.getEntries().forEach((e) => {
                if (!e.hadRecentInput)
                  shifts.push([
                    e.value,
                    e.sources.map((s) => s.node?.className),
                  ]);
              }),
            ).observe({ type: "layout-shift", buffered: true });
          });
          await p.goto(base + (page === "home" ? "/" : "/app"), {
            waitUntil: "networkidle",
          });
          await p.evaluate(async () => {
            await document.fonts.ready;
            for (const a of document.getAnimations())
              if (a.timeline === document.timeline) a.finish();
          });
          const file = dir + "/" + id + ".png";
          await p.screenshot({ path: file });
          files.push(file);
          summary[id] = await p.evaluate(() => ({
            overflow: document.documentElement.scrollWidth - innerWidth,
            shifts,
            headline: [...document.querySelectorAll("h1 span")].map((el) => [
              el.offsetWidth,
              el.scrollWidth,
            ]),
          }));
          if (page === "home") {
            await p.screenshot({
              path: dir + "/" + id + "-full.png",
              fullPage: true,
            });
            await p.locator("#how").evaluate((e) => e.scrollIntoView());
            await p.screenshot({ path: dir + "/" + id + "-story.png" });
            await p
              .locator("#privacy")
              .evaluate((e) => e.scrollIntoView({ block: "center" }));
            await p.screenshot({ path: dir + "/" + id + "-privacy.png" });
          }
          await p.close();
        }
      join(files, "+append", page);
    }
    join(
      ["home", "app"].map((x) => dir + "/" + x + ".jpg"),
      "-append",
      "static",
    );
    const report = JSON.stringify(summary, null, 2);
    fs.writeFileSync(dir + "/layout.json", report);
    console.log(summary);
    for (const [id, layout] of Object.entries(summary)) {
      assert.equal(layout.overflow, 0, id);
      assert.deepEqual(layout.shifts, [], id);
      for (const [width, content] of layout.headline)
        assert.ok(content <= width + 1, id);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
