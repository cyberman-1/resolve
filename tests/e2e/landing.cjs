// With Uvicorn running, install playwright and Chromium, then run
// node tests/e2e/landing.cjs [http://127.0.0.1:8000]
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const origin = new URL(process.argv[2] || "http://127.0.0.1:8000").origin;
const dir = path.resolve(__dirname, "../../verification");
fs.mkdirSync(dir, { recursive: true });
const errors = [];

async function check(browser, mobile) {
  const label = mobile ? "mobile" : "desktop";
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const responses = new Map(),
    api = [];
  page.on("console", (m) => {
    if (
      ["error", "warning"].includes(m.type()) ||
      /Content Security Policy/i.test(m.text())
    )
      errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.origin !== origin) errors.push(r.url());
    if (u.pathname.startsWith("/api/")) api.push(u.pathname);
  });
  page.on("response", (r) =>
    responses.set(new URL(r.url()).pathname, r.status()),
  );
  await page.exposeFunction("captureViolation", (v) => errors.push(v));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) =>
      window.captureViolation(e.violatedDirective + " " + e.blockedURI),
    );
    // Count actual canvas paints as well as checking rendered pixels.
    window.paints = 0;
    const original = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.isConnected) window.paints++;
      return original.apply(this, args);
    };
    window.shifts = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        if (!entry.hadRecentInput) window.shifts += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  const snap = async (name, fullPage = false) => {
    await page.mouse.move(0, 0);
    await page.waitForTimeout(750);
    await page.screenshot({
      path: path.join(dir, label + "-" + name + ".png"),
      fullPage,
      scale: "css",
    });
  };
  const jump = async (s) => {
    await page
      .locator(s)
      .evaluate((el) =>
        el.scrollIntoView({ behavior: "instant", block: "start" }),
      );
    await page.waitForTimeout(350);
  };
  const fits = async () => {
    const [doc, width] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      innerWidth,
    ]);
    assert.ok(doc <= width, `overflow ${doc} > ${width}`);
  };
  const fonts = async (landing) => {
    const files = [
      ["geist", "Geist"],
      ["geist-mono", "Geist Mono"],
    ];
    if (landing) files.push(["fraunces", "Fraunces"]);
    await page.evaluate(() => document.fonts.ready);
    for (const [file, family] of files) {
      assert.equal(
        responses.get("/assets/fonts/" + file + ".woff2"),
        200,
        file,
      );
      assert.ok(
        await page.evaluate(
          (f) =>
            document.fonts.check('500 18px "' + f + '"') &&
            [...document.fonts].some(
              (face) =>
                face.family.replaceAll('"', "") === f &&
                face.status === "loaded",
            ),
          family,
        ),
        family,
      );
    }
  };
  const pixels = () =>
    page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      const sample = document.createElement("canvas");
      sample.width = 200;
      sample.height = 130;
      const ctx = sample.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(canvas, 0, 0, 200, 130);
      const data = ctx.getImageData(0, 0, 200, 130).data;
      let hash = 0;
      for (let i = 3; i < data.length; i += 4)
        hash = (Math.imul(hash, 31) + data[i]) | 0;
      return hash;
    });
  const response = await page.goto(origin);
  assert.equal(response.status(), 200);
  assert.match(
    response.headers()["content-security-policy"],
    /default-src 'self'/,
  );
  await page.waitForSelector("#lines .line");
  await fonts(true);
  await fits();
  await page.waitForTimeout(600);
  await snap("hero");
  const a = await pixels();
  assert.notEqual(a, 0);
  await page.waitForTimeout(500);
  assert.notEqual(a, await pixels());
  const metrics = await page.evaluate(async () => {
    const times = [];
    await new Promise((resolve) => {
      function frame(t) {
        times.push(t);
        if (t - times[0] < 3000) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
    const ms = (times.at(-1) - times[0]) / (times.length - 1);
    const resources = [
      ...performance.getEntriesByType("navigation"),
      ...performance.getEntriesByType("resource"),
    ];
    const bytes = (font) =>
      resources
        .filter((r) => r.name.endsWith(".woff2") === font)
        .reduce((sum, r) => sum + r.transferSize, 0);
    return {
      ms,
      fps: 1000 / ms,
      cls: window.shifts,
      otherBytes: bytes(false),
      fontBytes: bytes(true),
    };
  });
  console.log(label, metrics);
  assert.ok(
    metrics.cls < 0.05 &&
      metrics.otherBytes < 600000 &&
      metrics.fontBytes < 350000,
  );
  await jump("#demo");
  const click = (s) => (mobile ? page.tap(s) : page.click(s));
  await click("#run");
  await page.waitForSelector("#tasks .item:nth-child(2)");
  assert.equal(await page.locator("#decisions .entry").count(), 2);
  assert.ok(await page.innerText("#summary"));
  const box = page.locator(".check input").first();
  await box.check();
  assert.ok(await box.isChecked());
  await jump(mobile ? ".ledger" : "#demo");
  await snap("resolved");
  await box.uncheck();
  await click("#entry-3");
  assert.equal(await page.evaluate(() => document.activeElement.id), "quote-3");
  await page.waitForTimeout(500);
  await click("#quote-3");
  assert.equal(await page.evaluate(() => document.activeElement.id), "entry-3");
  await click("#run");
  assert.ok(await page.isDisabled("#run"));
  await page.selectOption("#sample", { index: 1 });
  assert.match(await page.innerText("#lines"), /budget/);
  assert.equal(await page.locator(".entry").count(), 0);
  await page.selectOption("#sample", { index: 2 });
  assert.match(await page.innerText("#lines"), /redesign/);
  await jump("#privacy");
  await click(".switch button:last-child");
  await page.waitForFunction(
    () => document.querySelector(".network strong").textContent === "3",
  );
  await click(".switch button:first-child");
  await page.waitForFunction(
    () => document.querySelector(".network strong").textContent === "0",
  );
  await snap("privacy");
  for (let i = 0; i < 3; i++) {
    if (mobile) await jump("#stage-" + i);
    else
      await page.locator("#pipeline").evaluate(
        (el, i) =>
          scrollTo({
            top:
              el.offsetTop + ((el.offsetHeight - innerHeight) * (i + 0.5)) / 3,
            behavior: "instant",
          }),
        i,
      );
    await page.waitForSelector('#pipeline[data-stage="' + i + '"]');
    assert.equal(
      await page.locator(".rail [aria-current=step]").textContent(),
      ["Reader", "Analyst", "Tracker"][i],
    );
    await snap(["reader", "analyst", "tracker"][i]);
  }
  if (!mobile) {
    await click(".rail button:first-child");
    await page.waitForSelector('#pipeline[data-stage="0"]');
    await page.waitForTimeout(600);
  }
  await jump("#uses");
  await click("#tab-1");
  assert.match(await page.innerText("#case"), /liability/);
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.getAttribute("#tab-2", "aria-selected"), "true");
  assert.match(await page.innerText("#case"), /handoff/);
  const healthcare = page.getByRole("tab", { name: "Healthcare" });
  const outline = () =>
    healthcare.evaluate((el) => getComputedStyle(el).outlineStyle);
  assert.equal(await outline(), "solid");
  await click("#tab-1");
  await click("#tab-2");
  assert.equal(await outline(), "none");
  await snap("use-case");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  assert.equal(await outline(), "solid");
  console.log(label, "Healthcare pointer=none keyboard=solid");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.getAttribute("#tab-4", "aria-selected"), "true");
  await click("#tab-0");
  for (const button of await page.locator(".copy").all()) {
    await button.click();
    await page.waitForFunction(
      (el) => el.textContent.includes("Copied"),
      await button.elementHandle(),
    );
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      await button.locator("xpath=../..").locator("pre").textContent(),
    );
  }
  await page.waitForTimeout(1850);
  await jump("#exports");
  await snap("exports");
  await jump("#local");
  await snap("setup");
  await jump(".final");
  await snap("footer");
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.selectOption("#sample", { index: 0 });
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await snap("full", true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(250);
  const still = await pixels();
  assert.notEqual(still, 0);
  const count = await page.evaluate(() => window.paints);
  await page.waitForTimeout(550);
  assert.equal(await page.evaluate(() => window.paints), count);
  if (!mobile) await snap("reduced-full", true);
  assert.equal(still, await pixels());
  assert.equal(
    await page
      .locator(".frame")
      .evaluateAll((nodes) =>
        nodes.every((n) => getComputedStyle(n).opacity === "1" && !n.inert),
      ),
    true,
  );
  await click("#watch");
  await page.waitForSelector("#tasks .item");
  assert.deepEqual(api, []);
  assert.deepEqual(errors, []);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  if (!mobile) {
    for (const width of [360, 375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(200);
      await fits();
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(450);
  responses.clear();
  const [app] = await Promise.all([
    page.waitForResponse(origin + "/app"),
    click('nav a[href="/app"]'),
  ]);
  assert.equal(app.status(), 200);
  assert.match(app.headers()["content-security-policy"], /default-src 'self'/);
  await page.waitForSelector(".quick");
  assert.equal(page.url(), origin + "/app");
  await fonts(false);
  await fits();
  await snap("app");
  await click(".brand");
  await page.waitForURL(origin + "/");
  await page.waitForSelector("#lines .line");
  assert.deepEqual(errors, []);
  console.log(label, "PASS");
  await context.close();
}
(async () => {
  const browser = await chromium.launch();
  try {
    await check(browser, false);
    await check(browser, true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e, errors);
  process.exitCode = 1;
});
