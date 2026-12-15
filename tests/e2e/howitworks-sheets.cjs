const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const run = require("node:child_process").execFileSync;
const phase = process.argv[2],
  base = process.argv[3] || "http://127.0.0.1:8713";
assert.match(phase, /^[a-z0-9-]+$/);
assert.match(base, /^http:\/\/127\.0\.0\.1:871[23]$/);
const wait = (p) =>
  p.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
(async () => {
  const b = await chromium.launch();
  try {
    for (const width of [1440, 390])
      for (const colorScheme of ["light", "dark"]) {
        const height = width === 390 ? 844 : 900,
          id = phase + "-" + width + "-" + colorScheme;
        const dir = "review/howitworks/" + id;
        fs.mkdirSync(dir, { recursive: true });
        const p = await b.newPage({ viewport: { width, height }, colorScheme });
        await p.goto(base, { waitUntil: "networkidle" });
        await p.evaluate(async () => {
          await document.fonts.ready;
          for (const a of document.getAnimations())
            if (a.timeline === document.timeline) a.finish();
        });
        assert.equal(await p.getAttribute("html", "data-theme"), colorScheme);
        const rect = await p.locator("#how").boundingBox();
        const info = [],
          files = [];
        for (const direction of ["down", "up"]) {
          for (let i = 0; i <= 24; i++) {
            const pct = direction === "down" ? 5 * i - 10 : 110 - 5 * i;
            const y = Math.round(
              rect.y + (rect.height * pct) / 100 - height / 2,
            );
            await p.evaluate((y) => scrollTo(0, y), y);
            await wait(p);
            const file = dir + "/" + direction + pct + ".png";
            const entry = await p.evaluate(() => ({
              y: scrollY,
              animations: document
                .querySelector("#how")
                .getAnimations({ subtree: true })
                .map((a) => [
                  a.animationName,
                  a.effect.target.getAttribute("class"),
                  a.effect.getComputedTiming().progress,
                ]),
            }));
            info.push({ direction, pct, ...entry });
            await p.screenshot({ path: file });
            files.push(file);
          }
        }
        fs.writeFileSync(dir + "/steps.json", JSON.stringify({ rect, info }));
        const out = "review/howitworks-" + id + ".png";
        // Build rows without a font renderer, keeping the sample order explicit.
        const columns = width === 390 ? 10 : 5,
          rows = [];
        for (let i = 0; i < files.length; i += columns) {
          const row = dir + "/row-" + i + ".png";
          run("magick", [
            ...files.slice(i, i + columns),
            "-resize",
            width === 390 ? "195" : "420",
            "-bordercolor",
            "#79766c",
            "-border",
            "1",
            "-depth",
            "8",
            "+append",
            row,
          ]);
          rows.push(row);
        }
        run("magick", [...rows, "-append", out]);
        run("magick", [
          out,
          "-resize",
          width === 390 ? "980" : "1140",
          dir + "/preview.jpg",
        ]);
        console.log(
          id,
          rect,
          info.filter(
            (r, i) =>
              i < 25 &&
              JSON.stringify(r.animations) !==
                JSON.stringify(info[49 - i].animations),
          ).length,
          "reverse differences",
        );
        await p.close();
      }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
