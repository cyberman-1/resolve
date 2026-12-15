const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.argv[2] || "http://127.0.0.1:8000";
(async () => {
  const b = await chromium.launch();
  try {
    for (let width of [360, 768, 1280, 1920]) {
      const c = await b.newContext({
        viewport: { width, height: 900 },
        reducedMotion: "reduce",
        permissions: ["clipboard-read", "clipboard-write"],
      });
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
