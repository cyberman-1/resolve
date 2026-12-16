const { browser: chromium, engine, clipboard } = require("./engine.cjs");
const assert = require("node:assert/strict");
const root = "http://127.0.0.1:8712";
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(4500);
    assert.equal(
      (await (await p.request.get(root + "/api/ai/status")).json()).database,
      "/tmp/resolve-v3.db",
    );
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const widths = [
      360, 375, 390, 414, 480, 600, 767, 768, 820, 850, 851, 900, 980, 981,
      1024, 1120, 1200, 1201, 1280, 1440, 1920, 2560,
    ];
    for (const path of ["/", "/app", "/design"]) {
      await p.goto(root + path, { waitUntil: "networkidle" });
      await p.evaluate(() => document.fonts.ready);
      for (const width of widths) {
        await p.setViewportSize({ width, height: 900 });
        const issues = await p.evaluate(() => {
          const problems = [];
          const box = (sel) =>
            document.querySelector(sel)?.getBoundingClientRect();
          if (document.documentElement.scrollWidth > innerWidth)
            problems.push("document");
          if (box(".quote")?.y < box(".gesture")?.y) problems.push("quote");
          for (const n of document.querySelectorAll(
            ".mast a,.mast .status,nav a,#sidebar .brand,.actions a,#connection .status",
          )) {
            if (n.offsetWidth && n.scrollWidth > n.clientWidth + 2)
              problems.push(n.textContent.trim().slice(0, 20));
          }
          return problems;
        });
        if (issues.length) errors.push([path, width, issues]);
      }
    }
    await p.locator("#mode button").filter({ hasText: "Dark" }).click();
    await p.reload();
    assert.equal(await p.getAttribute("html", "data-theme"), "dark");
    await p.locator("#mode button").filter({ hasText: "System" }).click();
    assert.equal(await p.getAttribute("html", "data-theme"), "light");
    await p.click("#commands");
    await p.waitForSelector("#matches a");
    await p.keyboard.press("Escape");
    await p.click("#notify");
    await p.click("#toast button");
    await p.waitForSelector('#toast:text("Undo selected")');
    const checks = await p.evaluate(async () => {
      const { controls } = await import("/js/review.js");
      const lines = [{ text: "Owner volunteered." }, { text: " " }];
      return [0, 1, 2, 3, 1.1, "1", null].map((line) => {
        const el = document.createElement("div");
        el.innerHTML = controls(
          {
            notes: {
              refs: { d0: { verified: true, line, status: "reversed" } },
            },
          },
          "d0",
          null,
          lines,
        );
        return [
          !!el.querySelector(".proof-mark"),
          !!el.querySelector(".flag"),
          el.querySelector(".decision-state").textContent,
        ];
      });
    });
    checks.forEach(([mark, flag, status], i) =>
      assert.deepEqual([mark, flag, status], [i === 1, i !== 1, "reversed"]),
    );
    assert.equal(await p.locator("#proofs .proof-mark").count(), 2);
    assert.equal(await p.locator("#proofs .flag").count(), 3);
    await p.goto(root + "/app");
    await p.setViewportSize({ width: 1280, height: 900 });
    const log = p.locator(".timeline");
    await log.waitFor();
    const recent = await p
      .locator(".stack section:last-child .feed")
      .first()
      .boundingBox();
    console.log(
      "Recent meeting y",
      recent.y,
      "bottom",
      recent.y + recent.height,
    );
    assert.ok(recent.y + recent.height <= 900);
    assert.equal(await log.locator(".feed:visible").count(), 2);
    await log.locator("button").press("Enter");
    assert.ok((await log.locator(".feed:visible").count()) > 2);
    await log.locator("button").press("Enter");
    assert.equal(await log.locator(".feed:visible").count(), 2);
    await p.click("#owners > button");
    await p
      .locator("#owners .options button")
      .filter({ hasText: "Unassigned" })
      .click();
    await p.locator("#task-tabs button").filter({ hasText: "Done" }).click();
    await p.click(".rows .empty button");
    await p.waitForSelector(".rows .task");
    await p.click(".stats button:nth-of-type(3)");
    await p.waitForSelector(".pipeline");
    assert.deepEqual(errors, []);
    console.log(
      widths.length,
      "widths × 3 routes, theme persistence, palette, toast, source validity, review flags, filters and pending shortcut PASS",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
