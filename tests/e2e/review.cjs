// Requires an explicitly chosen disposable instance. Remove only our own sample.
const { browser: chromium, engine, clipboard } = require("./engine.cjs"),
  assert = require("node:assert/strict");
const root = process.argv[2];
assert.match(root, /^http:\/\/127\.0\.0\.1:\d+$/);
(async () => {
  const b = await chromium.launch();
  try {
    const guard = await b.newContext();
    const settings = await (
      await guard.request.get(root + "/api/ai/status")
    ).json();
    assert.equal(settings.database, "/tmp/resolve-v3.db");
    await guard.close();
    for (const width of [1280, 360]) {
      const c = await b.newContext({
        viewport: { width, height: 900 },
        reducedMotion: "reduce",
      });
      const p = await c.newPage(),
        errors = [];
      p.setDefaultTimeout(6000);
      await p.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", {
          value: {
            writeText: async (v) => {
              window.recapText = v;
            },
          },
        });
      });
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
        if (width >= 981) {
          await p.hover("#d0 [data-line]");
          await p.waitForSelector("#line-3.preview");
          await p.mouse.move(0, 0);
          await p.waitForSelector("#line-3.preview", { state: "detached" });
          await p.focus("#d0 [data-edit]");
          await p.keyboard.press(engine==="webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
          await p.waitForSelector("#line-3.preview");
          assert.equal(await p.locator(".evidence").count(), 0);
        }
        await p.click("#d0 [data-line]");
        await p.waitForSelector("#line-3.evidence");
        assert.match(await p.innerText("#line-3"), /50 readers/);
        if (width === 1280) {
          await p.setViewportSize({ width: 320, height: 780 });
          assert.equal(await p.innerText("#toggle"), "Results");
          assert.ok(await p.isHidden("#results"));
          await p.setViewportSize({ width, height: 900 });
          assert.equal(await p.innerText("#toggle"), "Transcript");
        }
        const next = p.getByRole("button", { name: "Next match" });
        await p.fill("#transcript input", " ");
        assert.equal(await p.innerText("#hits"), "");
        assert.ok(await next.isDisabled());
        await p.fill("#transcript input", " Nina ");
        assert.equal(await p.innerText("#hits"), "1/2");
        await next.click();
        assert.ok(await p.isVisible("#line-5 mark.current"));
        await p.fill("#transcript input", "");
        if (width < 980) await p.click("#toggle");
        await p.click("#a" + action.id + " .flag");
        await p.fill("#review input[name=assignee]", "Leo");
        await p.fill("#review input[name=due_date]", "2027-01-05");
        await p.click("#review .primary");
        await p.waitForSelector("#a" + action.id + ' .owner:text("Leo")');
        await p.reload();
        await p.waitForSelector("#a" + action.id + ' .owner:text("Leo")');
        await p.click("#more");
        await p.click("#recap");
        assert.match(
          await p.evaluate(() => window.recapText),
          /Decisions[\s\S]+Open actions[\s\S]+Leo · 2027-01-05/,
        );
        await p.keyboard.press("Meta+k");
        await p.fill("dialog input", "Export .ics");
        // The previous results remain visible while the query is in flight.
        await p.waitForSelector(
          '#matches button.selected mark:text-is("Export .ics")',
        );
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
        await p.emulateMedia({ media: "screen" });
        await p.goto(root + "/app#/settings");
        await p.waitForSelector("#refresh");
        const dark = p.getByRole("button", { name: "Dark", exact: true });
        await dark.press("Enter");
        assert.ok(await dark.evaluate((el) => el === document.activeElement));
        assert.equal(await dark.getAttribute("aria-pressed"), "true");
        await p.click("#theme");
        assert.equal(await dark.getAttribute("aria-pressed"), "false");
        if (settings.available_models?.length) {
          const chosen = settings.available_models[0];
          await p.selectOption("#model", chosen);
          await p.reload();
          assert.equal(await p.inputValue("#model"), chosen);
        }
        // A toast survives hash navigation. Undo must update the new view too.
        const row = "#a" + action.id;
        await p.goto(root + "/app#/meetings/" + id);
        await p.click(row + " input");
        await p.waitForSelector(row + ".done");
        await p.click('nav a[href="#/dashboard"]');
        await p.waitForSelector(".ledger " + row + ".done");
        const count = p.locator(".stats button:first-child code");
        const open = Number(await count.innerText());
        await p.click("#toast button");
        await p.waitForSelector(row + ":not(.done)");
        assert.equal(Number(await count.innerText()), open + 1);
        assert.ok(!(await p.isChecked(row + " input")));
        await p.click(row + " input");
        await p.waitForSelector(row + ".done");
        await p.click('nav a[href="#/meetings"]');
        await p.waitForSelector("#meeting-" + id + ' span:text-is("1 open")');
        await p.click("#toast button");
        await p.waitForSelector("#meeting-" + id + ' span:text-is("2 open")');
        assert.deepEqual(errors, []);
        console.log(
          width,
          "source, edit persistence, command, ICS, transcript search, log, recap, settings and print PASS",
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
