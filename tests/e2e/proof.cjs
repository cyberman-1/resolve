// Capture one sheet per refinement pass. All measurements use CSS pixels.
const { chromium } = require("playwright");
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const root = "http://127.0.0.1:8712";
const pass = process.argv[2];
assert.match(pass, /^[12]$/);
const dir = "review/pass-" + pass;
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch();
  try {
    const guard = await b.newContext();
    assert.equal(
      (await (await guard.request.get(root + "/api/ai/status")).json())
        .database,
      "/tmp/resolve-v3.db",
    );
    await guard.close();
    const metrics = {},
      errors = [];
    const routes = ["/", "/app", "/design"];
    for (const [index, path] of routes.entries()) {
      const row = [];
      for (const colorScheme of ["light", "dark"])
        for (const width of [1280, 360]) {
          const id = [index, colorScheme, width].join("-");
          const p = await b.newPage({
            colorScheme,
            viewport: { width, height: 900 },
          });
          p.on("pageerror", (e) => errors.push(e.message));
          p.on("request", (r) => {
            if (!r.url().startsWith(root + "/")) errors.push(r.url());
          });
          await p.goto(root + path, { waitUntil: "networkidle" });
          await p.evaluate(() => document.fonts.ready);
          assert.equal(await p.getAttribute("html", "data-theme"), colorScheme);
          metrics[id] = await p.evaluate(() => ({
            overflow: document.documentElement.scrollWidth - innerWidth,
            boxes: [
              ...document.querySelectorAll(
                "h1,h2,.hero .primary,#proof,#demo,.spread h3,.quick,.feed",
              ),
            ]
              .slice(0, 12)
              .map((el) => {
                let { x, y, width, height } = el.getBoundingClientRect();
                return [
                  el.textContent.trim().slice(0, 18),
                  ...[x, y, width, height].map(Math.round),
                  getComputedStyle(el).fontSize,
                ];
              }),
          }));
          const file = dir + "/" + id + ".png";
          await p.screenshot({ path: file });
          row.push(file);
          await p.close();
        }
      execFileSync("magick", [
        ...row,
        "+append",
        dir + "/row" + index + ".png",
      ]);
    }
    fs.writeFileSync(dir + "/geometry.json", JSON.stringify(metrics, null, 2));
    execFileSync("magick", [
      ...routes.map((_, i) => dir + "/row" + i + ".png"),
      "-append",
      "-resize",
      "1640",
      dir + "/sheet.png",
    ]);
    console.log(
      "overflow",
      Object.entries(metrics).filter(([, x]) => x.overflow),
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
