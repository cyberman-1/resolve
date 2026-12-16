const { browser: chromium, engine, clipboard } = require("./engine.cjs");
const assert = require("node:assert/strict");
const url = process.argv[2] || "http://127.0.0.1:8000";
(async () => {
  const b = await chromium.launch();
  try {
    for (let width of [360, 768, 1280, 1920]) {
      const c = await b.newContext({
        viewport: { width, height: 900 },
        reducedMotion: "reduce",
      });
      await clipboard(c);
      const p = await c.newPage(),
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => {
        if (!r.url().startsWith(url + "/") || r.url().includes("/api/"))
          errors.push(r.url());
      });
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await p.goto(url);
      await p.evaluate(() => document.fonts.ready);
      const spread = p.locator(".spread");
      const offset = () =>
        spread.evaluate((e) => e.scrollLeft / (e.scrollWidth - e.clientWidth));
      assert.equal(await offset(), 0);
      assert.equal(await spread.locator("section").count(), 2);
      assert.equal(
        await spread.evaluate((e) => e.firstElementChild.clientWidth),
        await spread.evaluate((e) => e.clientWidth),
      );
      await p.click("#source");
      assert.equal(await p.getAttribute("#source", "aria-pressed"), "true");
      await p.click(".installation .command");
      assert.equal(
        await p.evaluate(() => navigator.clipboard.readText()),
        "docker compose up -d --build",
      );
      await p.click("#theme");
      const theme = await p.getAttribute("html", "data-theme");
      await p.reload();
      assert.equal(await p.getAttribute("html", "data-theme"), theme);
      await c.setOffline(true);
      await p.waitForSelector('#network:text("Network off")');
      await p.click("#run");
      await p.waitForSelector('#stage:text("Sample complete")');
      assert.ok((await offset()) > 0.99);
      await p.focus("#reveal");
      await p.keyboard.press("Home");
      assert.equal(await p.inputValue("#reveal"), "0");
      await p.click("[aria-controls=citation]");
      assert.ok(await p.isVisible("#citation"));
      await p.check(".samples input");
      const [file] = await Promise.all([
        p.waitForEvent("download"),
        p.click("#save"),
      ]);
      assert.equal(await file.failure(), null);
      await p.click(".sample-note a");
      await p.waitForSelector("#checks[open] p");
      assert.match(await p.innerText("#checks"), /39.39% \(n=33\)/);
      await p.keyboard.press("?");
      await p.waitForSelector("dialog[open]");
      await p.keyboard.press("Escape");
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      assert.deepEqual(errors, []);
      await c.close();
      console.log(
        width,
        "offline demo, keyboard, theme, clipboard, export PASS",
      );
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
