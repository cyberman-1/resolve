// 60 Hz stepped capture. Still spans use one plate. Camera and pointer live in Remotion.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const root = process.argv[2];
assert.match(root, /^http:\/\/127\.0\.0\.1:\d+$/);
const W = 1200,
  H = 960,
  meta = {};
process.chdir(__dirname);
fs.mkdirSync("public/takes", { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 2.5,
    colorScheme: "light",
    reducedMotion: "reduce",
    locale: "en-US",
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(root + "/")) errors.push(r.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  const one = (s) => page.locator(s).first();
  async function shot(name, boxes = {}) {
    const box = {};
    for (const [k, sel] of Object.entries(boxes)) {
      const b = await one(sel).boundingBox();
      assert.ok(b, sel);
      box[k] = [b.x, b.y, b.width, b.height].map(Math.round);
    }
    const path = "takes/" + name + ".jpg";
    await page.screenshot({
      path: "public/" + path,
      type: "jpeg",
      quality: 96,
      caret: "hide",
    });
    meta[name] = { path, box };
  }
  async function visit(url, sel) {
    await page.goto(root + url);
    await page.waitForSelector(sel);
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(0, 0);
  }
  const endpoint = root + "/api/meetings/";
  let m;
  try {
    // Refuse capture unless the server identifies the disposable DB.
    const settings = await (
      await ctx.request.get(root + "/api/ai/status")
    ).json();
    assert.equal(settings.database, "/tmp/resolve-v2.db");
    assert.equal(settings.webhook, "127.0.0.1");
    await visit("/", "#source");
    await shot("hero", { source: "#source", proof: "#proof", hero: ".hero" });
    await page.click("#source");
    await shot("trace");
    await visit("/app#/meetings/8", "#results .decision");
    m = await (await ctx.request.get(endpoint + "8")).json();
    assert.equal(m.title, "Launch review");
    assert.equal(m.action_items[1].assignee, "");
    const id = m.action_items[1].id;
    const flag = "#a" + id + " .flag";
    await shot("record", {
      result: "#results",
      decision: "#d0",
      line: "#d0 [data-line]",
      quote: "#line-3",
      flag,
      task: "#a" + id,
      transcript: "#transcript",
      actions: "#tasks",
    });
    await page.click("#d0 [data-line]");
    await page.waitForSelector("#line-3.evidence");
    await shot("evidence", { quote: "#line-3", flag });
    await page.click(flag);
    const review = {
      edit: "dialog",
      owner: "[name=assignee]",
      due: "[name=due_date]",
      save: "#review button",
    };
    await page.click(review.owner);
    await shot("editor", review);
    for (const letter of "Leo") {
      await page.keyboard.press(letter);
      await shot("letter" + letter);
    }
    await page.fill(review.due, m.action_items[0].due_date);
    await shot("filled", review);
    await page.click(review.save);
    await page.waitForSelector("#a" + id + " .owner:text('Leo')");
    await shot("saved", { action: "#a" + id });
    await page.click("#theme");
    await page.reload();
    await page.waitForSelector("#results .decision");
    await page.evaluate(() => document.fonts.ready);
    await shot("ink");
    await page.keyboard.press("Meta+k");
    await page.waitForSelector("#matches a");
    await shot("palette", { panel: "dialog" });
    let q = "";
    for (const l of "invites") {
      q += l;
      const arrived = page.waitForResponse((r) =>
        r.url().endsWith("search?q=" + q),
      );
      await page.keyboard.press(l);
      await (await arrived).finished();
      await page.waitForSelector("#matches mark");
      await shot("key" + q.length, { panel: "dialog", hit: "#matches a" });
    }
    await page.keyboard.press("Enter");
    await page.waitForSelector("dialog", { state: "hidden" });
    await page.waitForSelector(".task:focus");
    await shot("hit", { action: ".task:focus" });
    await visit("/app#/dashboard", ".timeline a");
    await shot("dashboard", {
      log: ".timeline",
      first: ".timeline a",
      rows: "#tasks",
      head: "main header",
    });
    await page.click(".timeline a");
    await page.waitForSelector("#export");
    await page.evaluate(() => scrollTo(0, 0));
    await shot("exports", {
      rail: "#export",
      md: "[href$='=md']",
      csv: "[href$='=csv']",
      ics: "[href$='=ics']",
      hook: "#webhook",
    });
    for (const ext of ["md", "csv", "ics"]) {
      const [file] = await Promise.all([
        page.waitForEvent("download"),
        page.click("[href$='=" + ext + "']"),
      ]);
      assert.equal(await file.failure(), null);
      await shot(ext);
    }
    await page.click("#webhook");
    await page.waitForSelector("#confirm");
    await shot("webhook", { panel: "dialog" });
    await page.click("#close");
    await page.click("#theme");
    await visit("/", "#run");
    await page
      .locator("#demo")
      .evaluate((el) =>
        el.scrollIntoView({ block: "center", behavior: "instant" }),
      );
    const sample = {
      run: "#run",
      spread: ".spread",
      network: "#network",
      heading: "#demo h2",
      slider: "#reveal",
    };
    await shot("before", sample);
    // Step the app's own requestAnimationFrame loop exactly once per output frame.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => {
      let queue = [];
      window.requestAnimationFrame = (cb) => queue.push(cb);
      window.step = (frame) => {
        const batch = queue;
        queue = [];
        batch.forEach((fn) => fn((frame * 1000) / 60));
      };
      Object.defineProperty(performance, "now", { value: () => 0 });
      document.querySelector("#run").click();
    });
    for (let i = 0; i <= 84; i++) {
      await page.evaluate((i) => window.step(i), i);
      await shot("wipe" + i);
    }
    assert.equal(await page.inputValue("#reveal"), "100");
    await page.evaluate(() => {
      document.querySelector("#before").click();
      window.step(85);
    });
    await ctx.setOffline(true);
    await page.waitForFunction(() => !navigator.onLine, null, { polling: 30 });
    await shot("offline", sample);
    await page.evaluate(() => document.querySelector("#run").click());
    for (let i = 0; i <= 84; i++) {
      await page.evaluate((i) => window.step(i), i);
      await shot("off" + i);
    }
    assert.equal(await page.inputValue("#reveal"), "100");
    assert.deepEqual(errors, []);
    fs.writeFileSync("src/take.json", JSON.stringify(meta, null, 2));
    console.log(
      "Captured",
      Object.keys(meta).length,
      "plates. Offline reveal, local preview and downloads verified.",
    );
  } finally {
    await ctx.setOffline(false);
    if (m?.title === "Launch review" && m.action_items[1].assignee === "") {
      const a = m.action_items[1];
      const reset = await ctx.request.patch(endpoint + "8/review/a/" + a.id, {
        data: { title: a.title, assignee: "", due_date: null, line: 5 },
      });
      assert.equal(reset.status(), 200);
    }
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
