// Verify the actual scroll timeline, including the first and last 5% of every beat.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.argv[2] || "http://127.0.0.1:8712";
assert.match(base, /^http:\/\/127\.0\.0\.1:871[23]$/);

async function checkTimeline(page) {
  const result = await page.evaluate(async () => {
    const section = document.querySelector("#how");
    const plate = section.querySelector(".process");
    const box = section.getBoundingClientRect();
    const start = scrollY + box.top;
    const distance = box.height - innerHeight;
    const nodes = plate
      .getAnimations({ subtree: true })
      .map((a) => a.effect.target);
    const points = new Set([0, 27, 36, 50, 60, 70, 76, 81, 100]);
    for (const node of nodes) {
      const css = getComputedStyle(node);
      const from = parseFloat(css.getPropertyValue("--from"));
      const to = parseFloat(css.getPropertyValue("--to"));
      for (const fraction of [0, 0.05, 0.32, 0.6, 0.95, 1])
        points.add(from + (to - from) * fraction);
    }
    const frames = [];
    const sorted = [...points].sort((a, b) => a - b);
    const wait = () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      );
    const path = plate.querySelector(".thread-line");
    const anchor = path.getPointAtLength(path.getTotalLength());
    for (const pct of [...sorted, ...sorted.slice().reverse()]) {
      scrollTo(0, start + (distance * pct) / 100);
      await wait();
      const sample = {
        pct,
        offset: parseFloat(getComputedStyle(path).strokeDashoffset),
      };
      for (const item of nodes) {
        const css = getComputedStyle(item);
        const name = item.classList[item.classList.length - 1];
        sample[name] = [
          +css.opacity,
          css.transform,
          css.strokeDasharray,
          css.strokeDashoffset,
        ];
      }
      const seal = plate.querySelector(".invite");
      const tip = new DOMPoint(78, 374).matrixTransform(seal.getScreenCTM());
      const end = anchor.matrixTransform(path.getScreenCTM());
      sample.gap = Math.hypot(tip.x - end.x, tip.y - end.y);
      frames.push(sample);
    }
    return { frames, nodes: nodes.length, distance };
  });
  assert.equal(result.nodes, 11);
  const n = result.frames.length / 2;
  const down = result.frames.slice(0, n);
  assert.deepEqual(result.frames.slice(n).reverse(), down, "rewind diverged");
  for (const [i, f] of down.entries()) {
    const at = "at " + f.pct + "%";
    if (i) assert.ok(f.offset <= down[i - 1].offset, at);
    for (const mark of ["read", "verified", "invite", "form"])
      assert.equal(f[mark][2], "none", mark + " must be solid " + at);
    if (f.read[0] > 0) assert.equal(f.knot[0], 0, at);
    if (f.verified[0] > 0) assert.ok(f.offset <= 552.01, at);
    if (f.invite[0] > 0) {
      assert.ok(f.gap < 0.1, at + " gap " + f.gap);
      assert.equal(f.offset, 0, at);
      assert.equal(parseFloat(f["table-rules"][3]), 0, at);
    }
    if (f.form[0] > 0) assert.equal(f.invite[0], 1, at);
    if (f.totals[0] > 0) assert.equal(f.form[0], 1, at);
  }
  assert.equal(down[0].knot[0], 1);
  for (const mark of ["read", "verified", "invite", "form", "totals"]) {
    assert.equal(down[0][mark][0], 0);
    assert.equal(down.at(-1)[mark][0], 1);
    assert.ok(down.some((f) => f[mark][0] > 0 && f[mark][0] < 1));
  }
  console.log("Matched", n, "boundary and intermediate positions each way");
}

async function checkPrint(page, mode) {
  if (mode === "reduced") await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    history.scrollRestoration = "manual";
    scrollTo(0, 0);
  });
  await page.reload({ waitUntil: "networkidle" });
  if (mode === "unsupported") {
    // Remove only the feature-gated enhancement in this test page. This
    // exercises the shipped base styles without fabricating a progress value.
    const removed = await page.evaluate(() => {
      for (const sheet of document.styleSheets)
        for (const [i, rule] of Array.from(sheet.cssRules).entries())
          if (
            rule instanceof CSSSupportsRule &&
            rule.conditionText.includes("animation-range") &&
            rule.cssText.includes("--scrub")
          ) {
            sheet.deleteRule(i);
            return true;
          }
      return false;
    });
    assert.ok(removed);
  }
  const fade = await page.locator(".process").evaluate(
    (el) =>
      new Promise((resolve) => {
        const timer = setTimeout(() => resolve([]), 1500);
        function sample() {
          const [entrance] = el.getAnimations();
          if (entrance) {
            clearTimeout(timer);
            resolve(entrance.effect.getKeyframes().map((f) => f.opacity));
          } else requestAnimationFrame(sample);
        }
        sample();
        el.scrollIntoView({ block: "center" });
      }),
  );
  assert.deepEqual(fade.map(Number), [0.75, 1]);
  // A fixed sleep races Web Animations under concurrent browser load.
  await page.waitForFunction(
    () => document.querySelector(".process").getAnimations({ subtree: true }).length === 0,
    null,
    { timeout: 3000 },
  );
  const print = await page.locator(".process").evaluate((el) => ({
    sticky: getComputedStyle(el.parentElement).position,
    visible: [
      ...el.querySelectorAll(".seal,.totals,.table-rules,.speech"),
    ].every((n) => getComputedStyle(n).opacity === "1"),
    knot: getComputedStyle(el.querySelector(".knot")).opacity,
    thread: getComputedStyle(el.querySelector(".thread-line")).strokeDasharray,
    running: el.getAnimations({ subtree: true }).length,
  }));
  assert.deepEqual(print, {
    sticky: "static",
    visible: true,
    knot: "0",
    thread: "none",
    running: 0,
  });
  console.log(mode, "finished state passed");
}
(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [1440, 390])
      for (const colorScheme of ["light", "dark"]) {
        console.log(width, colorScheme);
        const p = await browser.newPage({
          viewport: { width, height: width === 390 ? 844 : 900 },
          colorScheme,
        });
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        await p.goto(base, { waitUntil: "networkidle" });
        await checkTimeline(p);
        await checkPrint(p, "unsupported");
        await checkPrint(p, "reduced");
        assert.deepEqual(errors, []);
        await p.close();
      }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
