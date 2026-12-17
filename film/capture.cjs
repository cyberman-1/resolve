// Launch photography only. Never point the camera at a configurable host.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const root = "http://127.0.0.1:8765",
  dir = "out/line03/",
  logs = "review/logs/film/";
const formats = {
  wide: [1180, 1120, 2.5],
  feed: [486, 1080, 3],
  tall: [412, 1120, 3],
};
const endpoint = root + "/api/meetings/";
async function shoot(browser, format) {
  const [width, height, dsf] = formats[format];
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dsf,
    reducedMotion: "reduce",
    colorScheme: "light",
    locale: "en-US",
    timezoneId: "UTC",
  });
  const page = await ctx.newPage(),
    errors = [],
    plates = {};
  fs.mkdirSync(dir + format, { recursive: true });
  page.setDefaultTimeout(8500);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (!r.url().startsWith(root + "/")) errors.push(r.url());
  });
  const one = (s) => page.locator(s).first(),
    wait = async (s, timeout = 8500) =>
      one(s).waitFor({ state: "visible", timeout });
  const click = (s) => one(s).click();
  const center = (s) =>
    one(s).evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  const go = async (path, s) => {
    await page.mouse.move(0, 0);
    await page.goto("about:blank");
    await page.goto(root + path);
    await wait(s);
    await page.evaluate(() => document.fonts.ready);
  };
  const rect = async (s) => {
    const b = await one(s).boundingBox();
    assert(b, s);
    return [b.x, b.y, b.width, b.height];
  };
  async function shot(name, selectors = {}, pointer) {
    const box = {};
    for (const [key, s] of Object.entries(selectors)) box[key] = await rect(s);
    const path = format + "/" + name + ".jpg";
    await page.screenshot({
      path: dir + path,
      quality: 97,
      type: "jpeg",
      caret: "hide",
    });
    plates[name] = { path, box, pointer };
  }
  const get = async (url) => {
    const r = await ctx.request.get(url);
    assert(r.ok());
    return r.json();
  };
  const status = await get(root + "/api/ai/status");
  assert.equal(status.database, "/tmp/resolve-v3.db");
  assert.equal(status.webhook, "127.0.0.1");
  assert.equal(status.signed, true);
  assert.equal(status.model_available, true);
  const seed = await get(endpoint + "8");
  assert.equal(seed.title, "Launch review");
  assert.equal(
    seed.transcript.split("\n")[2],
    "Nina: Let’s cap the beta at 50 readers.",
  );
  const sample = await ctx.request.post(endpoint + "sample");
  assert.equal(sample.status(), 201);
  const m = await sample.json(),
    a = m.action_items[1],
    task = "#a" + a.id,
    meeting = "/app#/meetings/" + m.id;
  assert.equal(m.transcript, seed.transcript);
  assert.equal(a.assignee, "");
  let job;
  try {
    await go("/", "#phrase");
    await shot("hero", {
      heading: ".poster",
      gesture: ".gesture",
      quote: ".quote",
      press: "#phrase",
    });
    await center(".gesture");
    await shot("paper", {
      gesture: ".gesture",
      press: "#phrase",
      quote: ".quote",
    });
    await click("#phrase");
    await wait("#context p:nth-child(2)");
    await center("#context");
    await shot("context", {
      context: "#context",
      line: "#context p:nth-child(2)",
      gesture: ".gesture",
    });
    console.log(format, "cover");
    await go("/app#/upload", "#drop");
    const file =
      "WEBVTT\n\n" +
      m.transcript
        .split("\n")
        .map(
          (text, i) =>
            `00:00:${String(i * 5).padStart(2, "0")}.000 --> 00:00:${String(i * 5 + 4).padStart(2, "0")}.500\n${text}\n`,
        )
        .join("\n");
    const dt = await page.evaluateHandle((data) => {
      const t = new DataTransfer();
      t.items.add(new File([data], "launch.vtt", { type: "text/vtt" }));
      return t;
    }, file);
    const zone = { zone: "#drop", submit: "form .primary" };
    await page.dispatchEvent("#drop", "dragover", { dataTransfer: dt });
    await shot("drag", zone);
    await page.dispatchEvent("#drop", "drop", { dataTransfer: dt });
    await wait("#file-info:not(:empty)");
    await shot("drop", zone);
    await click("form .primary");
    await page.waitForURL(/#\/analyze\/\d+/);
    job = Number(page.url().split("/").pop());
    for (const stage of ["Reader", "Analyst", "Tracker"]) {
      await wait('#steps .selected:has-text("' + stage + '")', 120000);
      await center("#steps");
      await shot(stage, { steps: "#steps", active: ".step.selected" });
      console.log(format, stage, await one("#elapsed").innerText());
    }
    await wait("#results .summary", 150000);
    await page.evaluate(() => document.fonts.ready);
    const draft = await get(endpoint + job);
    assert.equal(draft.cues.length, 6);
    await shot("draft", {
      summary: "#results .sheet",
      decisions: "#results .sheet:nth-child(2)",
    });
    if (draft.notes.unsupported?.length) {
      await center("#unsupported");
      await shot("unsupported", {
        section: "#unsupported",
        first: "#unsupported li",
        title: "#unsupported h2",
      });
    }
    fs.writeFileSync(
      logs + format + "-draft.json",
      JSON.stringify(draft, null, 2),
    );
    console.log(format, "job result", draft.summary);
    await go(meeting, "#d0");
    const entry = {
      decision: "#d0",
      ref: "#d0 [data-line]",
      summary: "#results .sheet",
      actions: "#tasks .section-head",
    };
    await shot("record", entry);
    await click(entry.ref);
    await wait("#line-3.evidence");
    assert.match(await one("#line-3").innerText(), /50 readers/);
    await shot("evidence", { line: "#line-3", article: "#transcript article" });
    if (width < 980) await click("#toggle");
    await center(task);
    await shot("flag", { task, flag: task + " .flag", tasks: "#tasks" });
    await click(task + " .flag");
    await wait("#review");
    const editor = {
      dialog: "dialog",
      owner: "[name=assignee]",
      due: "[name=due_date]",
      save: "#review .primary",
      quote: "#review blockquote",
    };
    assert.match(await one(editor.quote).innerText(), /Who will check/);
    await click(editor.owner);
    await shot("edit", editor);
    for (const l of "Leo") {
      await page.keyboard.press(l);
      await shot("type" + l, editor);
    }
    await one(editor.due).fill(m.action_items[0].due_date);
    await shot("filled", editor);
    await click(editor.save);
    await wait(task + ' .owner:text("Leo")');
    await shot("saved", { task });
    await go("/app#/dashboard", ".stats code");
    await wait(task);
    await center(task);
    await shot("check", { task, check: task + " .check" });
    const open = ".stats button:first-child code",
      count = async () => Number(await one(open).textContent());
    const before = await count();
    await page.evaluate(() => scrollTo(0, 0));
    await shot("count", { stats: ".stats", open });
    await center(task);
    await click(task + " .check");
    await wait(task + ".done");
    assert.equal(await count(), before - 1);
    await page.evaluate(() => scrollTo(0, 0));
    await shot("done", { stats: ".stats", open });
    console.log(format, "open", before, await count());
    await click("#theme");
    await go(meeting, "#export");
    await page.keyboard.press("Meta+k");
    await wait("#matches a");
    const panel = { panel: "dialog", input: "dialog input" };
    await shot("palette", panel);
    for (const q of ["5", "50"]) {
      const requested = page.waitForResponse((r) =>
        r.url().endsWith("search?q=" + q),
      );
      await page.keyboard.press(q.slice(-1));
      await (await requested).finished();
      await wait("#matches mark");
      const hit = '#matches a[href$="/' + m.id + '/d0"]';
      if (q === "50") await wait(hit);
      await shot("query" + q, q === "50" ? { ...panel, hit } : panel);
    }
    await click('#matches a[href$="/' + m.id + '/d0"]');
    await wait("#d0:focus");
    await shot("found", { decision: "#d0" });
    await page.evaluate(() => scrollTo(0, 0));
    const rail = {
      rail: "#export",
      hook: "#webhook",
      md: "[href$='=md']",
      csv: "[href$='=csv']",
      ics: "[href$='=ics']",
    };
    await shot("exports", rail);
    for (const ext of ["md", "csv", "ics"]) {
      const [d] = await Promise.all([
        page.waitForEvent("download"),
        click(rail[ext]),
      ]);
      assert.equal(await d.failure(), null);
      const content = fs.readFileSync(await d.path(), "utf8");
      assert.match(content, ext === "ics" ? /Send the invites/ : /Leo/);
      if (ext === "md") assert.match(content, /50 readers/);
      console.log(format, ext, content.length);
      await shot(ext, rail);
    }
    await click("#webhook");
    await wait("#confirm");
    await shot("send", {
      dialog: "dialog",
      confirm: "#confirm",
      title: "dialog h2",
    });
    await click("#confirm");
    await wait('#export-feedback:text("Report sent")');
    await go("/app#/settings", "#fire");
    await wait('ol li:text("HTTP 204")');
    await center("#fire");
    await shot("log", { sign: "#fire + p", attempt: "ol li", button: "#fire" });
    console.log(format, await one("ol li").innerText());
    await click("#theme");
    await go("/", "#network");
    await center(".spread");
    const sampleBox = {
      network: "#network",
      bar: "#demo .bar",
      spread: ".spread",
      slider: "#reveal",
    };
    await shot("online", sampleBox);
    await ctx.setOffline(true);
    await wait('#network:text("Network off")');
    assert.equal(await page.evaluate(() => navigator.onLine), false);
    await shot("offline", sampleBox);
    const [x, y, w, h] = await rect("#reveal");
    // Stepped input, one measured position per 1/60 s. No video recorder or sleep.
    for (let i = 0; i <= 72; i++) {
      const t = i / 72,
        u = t * t * (3 - 2 * t),
        pointer = [x + 12 + (w - 24) * u, y + h / 2];
      await page.mouse.move(...pointer);
      if (!i) await page.mouse.down();
      if (i === 72) await page.mouse.up();
      await shot("slide" + i, {}, pointer);
    }
    assert.equal(await page.inputValue("#reveal"), "100");
    await shot("brief", { ...sampleBox, decision: ".brief .record" });
    assert.deepEqual(errors, []);
    const data = { width, height, dsf, plates };
    fs.writeFileSync(logs + format + ".json", JSON.stringify(data, null, 2));
    console.log(
      format,
      Object.keys(plates).length,
      "plates. Offline sample complete.",
    );
  } catch (e) {
    console.error(
      page.url(),
      (await page.locator("body").innerText()).slice(-620),
    );
    throw e;
  } finally {
    await ctx.setOffline(false);
    for (const id of [job, m.id])
      if (id) await ctx.request.delete(endpoint + id);
    await ctx.close();
  }
}
(async () => {
  const browser = await chromium.launch();
  try {
    for (const key of process.argv.length > 2
      ? process.argv.slice(2)
      : Object.keys(formats))
      await shoot(browser, key);
    const take = {
      health: fs.readFileSync(logs + "health.txt", "utf8").trim(),
    };
    assert.equal(take.health, "healthy");
    for (const k of Object.keys(formats))
      take[k] = JSON.parse(fs.readFileSync(logs + k + ".json", "utf8"));
    fs.writeFileSync("film/src/take.json", JSON.stringify(take, null, 2));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
