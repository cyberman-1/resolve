// Requires an explicitly chosen disposable instance. Remove only our own sample.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const root = process.argv[2];
assert.match(root, /^http:\/\/127\.0\.0\.1:\d+$/);
(async () => {
  const b = await chromium.launch();
  try {
    for (const width of [1280, 360]) {
      const c = await b.newContext({
        viewport: { width, height: 900 },
        reducedMotion: "reduce",
      });
      const p = await c.newPage(),
        errors = [];
      p.setDefaultTimeout(4500);
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => {
        if (!r.url().startsWith(root + "/")) errors.push(r.url());
      });
      const res = await c.request.post(root + "/api/meetings/sample");
      assert.equal(res.status(), 201);
      const m = await res.json(),
        id = m.id,
        action = m.action_items[1];
      try {
        await p.goto(root + "/app#/meetings/" + id);
        await p.click("#d0 [data-line]");
        await p.waitForSelector("#line-3.evidence");
        assert.match(await p.innerText("#line-3"), /50 readers/);
        if (width < 980) await p.click("#toggle");
        await p.click("#a" + action.id + " .flag");
        await p.fill("#review input[name=assignee]", "Leo");
        await p.fill("#review input[name=due_date]", "2027-01-05");
        await p.click("#review .primary");
        await p.waitForSelector("#a" + action.id + ' .owner:text("Leo")');
        await p.reload();
        await p.waitForSelector("#a" + action.id + ' .owner:text("Leo")');
        await p.keyboard.press("Meta+k");
        await p.fill("dialog input", "Export .ics");
        await p.waitForSelector("#matches button");
        const [file] = await Promise.all([
          p.waitForEvent("download"),
          p.keyboard.press("Enter"),
        ]);
        assert.equal(await file.failure(), null);
        assert.match(
          require("fs").readFileSync(await file.path(), "utf8"),
          /20270105/,
        );
        await p.keyboard.press("?");
        await p.waitForSelector("dialog[open]");
        await p.keyboard.press("Escape");
        await p.keyboard.press("Control+k");
        await p.fill("dialog input", "pair of eyes");
        await p.waitForSelector('#matches a[href*="/t"]');
        await p.keyboard.press("Enter");
        await p.waitForSelector("mark.current");
        await p.goto(root + "/app#/dashboard");
        await p.waitForSelector(".timeline a");
        await p.click(".timeline a");
        await p.waitForSelector("#results .decision");
        await p.emulateMedia({ media: "print" });
        assert.ok(
          (await p.isHidden("#transcript")) && (await p.isVisible("#results")),
        );
        assert.deepEqual(errors, []);
        console.log(
          width,
          "source, edit persistence, command, ICS, transcript search, log and print PASS",
        );
      } finally {
        await c.request.delete(root + "/api/meetings/" + id);
        await c.close();
      }
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
