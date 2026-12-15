// Deterministic contact sheets. The separate performance run never takes screenshots.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:8712";
const pass = process.argv[2];
assert.match(pass, /^[1-9]\d*$/);
const dir = "review/edition-" + pass + "/motion";
fs.mkdirSync(dir, { recursive: true });
const rows = [];
async function capture(p, name, clip, frames, step) {
  console.log(name, frames);
  const prefix = dir + "/" + name;
  for (let i = 0; i <= frames.at(-1); i++) {
    if (step) await step(i / frames.at(-1));
    else
      await p.evaluate(
        (ms) => {
          for (const a of window.group || document.getAnimations()) {
            if (a.timeline !== document.timeline) continue;
            a.pause();
            a.currentTime = ms;
          }
        },
        (i * 1000) / 60,
      );
    await p.screenshot({ clip, path: prefix + "-" + i + ".jpg", quality: 90 });
  }
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-framerate",
    "60",
    "-i",
    prefix + "-%d.jpg",
    "-vf",
    "select='" +
      frames.map((f) => "eq(n," + f + ")").join("+") +
      "',scale=324:174:force_original_aspect_ratio=decrease,pad=324:174:(ow-iw)/2:(oh-ih)/2:color=0x353532,tile=4x1:padding=2",
    "-frames:v",
    "1",
    prefix + ".png",
  ]);
  rows.push(prefix + ".png");
}
async function checks(b, reduce) {
  const p = await b.newPage({
    viewport: { width: 1280, height: 900 },
    reducedMotion: reduce ? "reduce" : "no-preference",
  });
  const c = await p.context().newCDPSession(p);
  await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.goto(base);
  await p.waitForSelector("#phrase");
  await p.hover("#phrase");
  assert.notEqual(
    await p
      .locator(".quote q")
      .evaluate((e) => getComputedStyle(e).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  await p.focus("#phrase");
  await p.keyboard.press("Enter");
  await p.waitForSelector("#context");
  await p.click("#phrase");
  await p.focus("#reveal");
  for (const [key, value] of [
    ["Home", 0],
    ["End", 100],
    ["ArrowLeft", 99],
  ]) {
    await p.keyboard.press(key);
    assert.equal(await p.inputValue("#reveal"), String(value));
  }
  const grip = await p.locator("#reveal").boundingBox();
  await p.mouse.move(grip.x + grip.width - 12, grip.y + 20);
  await p.mouse.down();
  await p.mouse.move(grip.x + grip.width / 2, grip.y + 20, { steps: 12 });
  await p.mouse.up();
  assert.ok(Math.abs(+(await p.inputValue("#reveal")) - 50) < 3);
  await p.locator("#privacy").scrollIntoViewIfNeeded();
  assert.equal(await p.locator(".machine.offline").count(), 0);
  await p.context().setOffline(true);
  await p.waitForSelector(".machine.offline");
  await p.click("#run");
  await p.click(".record button");
  await p.waitForSelector("#citation");
  await p.click(".samples input");
  const calm = async () =>
    assert.deepEqual(
      await p.evaluate(() =>
        document
          .getAnimations()
          .filter((a) => a.playState === "running")
          .map((a) => a.animationName || a.id),
      ),
      [],
    );
  if (reduce) await calm();
  await p.context().setOffline(false);
  await p.goto(base + "/app#/meetings");
  await p.waitForSelector(".history a");
  await p.click(".history .grow");
  await p.waitForSelector(".meeting-head");
  await p.click(".meeting-head a");
  await p.waitForSelector(".history");
  await p.locator(".history .grow").nth(1).click();
  await p.waitForSelector(".meeting-head");
  assert.equal(await p.locator(".shared-title").count(), 1);
  await p.keyboard.press("Meta+k");
  await p.fill("dialog input", "launch");
  await p.waitForSelector("#matches mark");
  if (reduce) await calm();
  await p.keyboard.press("Escape");
  await p.click("#theme");
  await p.waitForSelector("html[data-theme=dark]");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.waitForFunction(() => !document.documentElement.dataset.turn);
  await calm();
  assert.deepEqual(errors, []);
  console.log("4x CPU", reduce ? "reduced" : "normal", "PASS");
  await p.close();
}
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    p.setDefaultTimeout(6000);
    const status = await (await p.request.get(base + "/api/ai/status")).json();
    assert.equal(status.database, "/tmp/resolve-v3.db");
    p.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    const c = await p.context().newCDPSession(p);
    await c.send("Animation.enable");
    await c.send("Animation.setPlaybackRate", { playbackRate: 0 });
    const go = async (path) => {
      await p.goto(base + path);
      await p.evaluate(() => document.fonts.ready);
    };
    await go("/");
    const box = (sel) => p.locator(sel).first().boundingBox();
    const proof = await box("#proof");
    await capture(p, "proof", { ...proof, x: 0, width: 1280 }, [2, 16, 33, 60]);
    const stamp = await box(".imprint");
    // Crop the original 60 Hz frames. Finished animations can drop out of
    // getAnimations() and cannot reliably be sought a second time.
    const stampFile = dir + "/stamp.png";
    execFileSync("magick", [
      ...[38, 43, 48, 58].map((frame) => dir + "/proof-" + frame + ".jpg"),
      "-crop",
      "230x100+" +
        Math.floor(stamp.x - 18) +
        "+" +
        Math.floor(stamp.y - proof.y - 34),
      "+repage",
      "-resize",
      "324x174",
      "-background",
      "#353532",
      "-gravity",
      "center",
      "-extent",
      "324x174",
      "+append",
      stampFile,
    ]);
    rows.push(stampFile);
    const how = await box("#how");
    await capture(
      p,
      "process",
      { x: how.x, y: 0, width: how.width, height: 900 },
      [0, 10, 20, 30],
      async (v) => {
        await p.evaluate(
          (y) => scrollTo(0, y),
          how.y - 460 + v * (how.height - 40),
        );
      },
    );
    await p
      .locator("#demo")
      .evaluate((e) => e.scrollIntoView({ block: "center" }));
    await capture(p, "pages", await box("#demo"), [0, 8, 12, 24], async (v) =>
      p.locator("#reveal").evaluate((e, v) => {
        e.value = Math.round(100 * v);
        e.dispatchEvent(new Event("input"));
      }, v),
    );
    await p
      .locator(".machine")
      .evaluate((e) => e.scrollIntoView({ block: "center" }));
    await p.context().setOffline(true);
    await p.waitForSelector(".machine.offline");
    await capture(p, "offline", await box(".machine"), [0, 3, 12, 31]);
    await p.context().setOffline(false);
    await go("/app#/upload");
    await p.waitForSelector("#drop");
    await p.locator("#drop").evaluate((el) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(
        new File(
          ["Nina: Let’s cap the beta at 50 readers."],
          "Launch review.txt",
        ),
      );
      el.dispatchEvent(
        new DragEvent("drop", {
          dataTransfer,
          cancelable: true,
          bubbles: true,
        }),
      );
    });
    await p.waitForSelector("#file-info:not(:empty)");
    await capture(p, "catch", await box("#drop"), [0, 6, 10, 20]);
    await p.click("#search");
    await p.locator("dialog input").fill("Launch");
    await p.waitForSelector("#matches mark");
    await capture(
      p,
      "palette",
      { x: 310, y: 50, width: 660, height: 360 },
      [0, 3, 8, 20],
    );
    await p.keyboard.press("Escape");
    await p.click("#theme");
    await p.waitForFunction(() =>
      document.getAnimations().some((a) => a.animationName === "ink-wipe"),
    );
    assert.ok(
      await p.locator("#search").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
        );
      }),
      "Search must be clickable through the wipe",
    );
    await capture(
      p,
      "theme",
      { x: 0, y: 0, width: 1280, height: 720 },
      [0, 1, 3, 20],
    );
    await p.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await go("/app#/meetings");
    const positions = () =>
      p
        .locator(".history")
        .evaluateAll((rows) =>
          Object.fromEntries(
            rows.map((row) => [row.id, row.getBoundingClientRect().top]),
          ),
        );
    await p.waitForSelector(".history");
    const first = await positions();
    assert.ok(Object.keys(first).length > 1);
    await p.click("#history-sort > button");
    await p
      .locator("#history-sort-options button")
      .filter({ hasText: "Title" })
      .click();
    await p.evaluate(() => {
      for (const a of document.getAnimations())
        if (a.id === "feedback") {
          a.pause();
          a.currentTime = 0;
        }
    });
    const inverted = await positions();
    console.log("Archive positions", JSON.stringify({ first, inverted }));
    const order = Object.keys(inverted);
    assert.notDeepEqual(order, Object.keys(first));
    assert.ok(
      order.some(
        (key, i) =>
          key !== Object.keys(first)[i] &&
          first[key] < 810 &&
          Math.abs(first[key] - inverted[key]) < 1,
      ),
      "sort should start at the old row position",
    );
    await capture(
      p,
      "sort",
      { x: 65, y: 292, width: 630, height: 395 },
      [0, 1, 4, 20],
    );
    await p.click(".history .grow");
    await p.waitForSelector(".meeting-head");
    await p.waitForFunction(() =>
      document
        .getAnimations()
        .some((a) => a.effect.pseudoElement?.includes("meeting-title")),
    );
    await capture(
      p,
      "detail",
      { x: 0, y: 0, width: 1280, height: 720 },
      [0, 2, 6, 20],
    );
    await p.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    const sample = await (
      await p.request.post(base + "/api/meetings/sample")
    ).json();
    try {
      await go("/app#/meetings/" + sample.id);
      await p.click("#d0 [data-edit]");
      await p.click("#review .primary");
      await p.waitForSelector("#d0 .confirmed");
      const mark = await box(".confirmed");
      await capture(
        p,
        "review",
        {
          x: mark.x - 40,
          y: mark.y - 22,
          width: mark.width + 80,
          height: mark.height + 44,
        },
        [0, 3, 6, 20],
      );
      await go("/app#/dashboard");
      const id = sample.action_items[0].id;
      await p.click("#a" + id + " input");
      await p.waitForSelector("#a" + id + ".done");
      await p
        .locator("#a" + id)
        .evaluate((e) => e.scrollIntoView({ block: "center" }));
      const task = await box("#a" + id);
      await p.evaluate(() => {
        window.group = document.getAnimations();
      });
      await capture(
        p,
        "task",
        {
          x: task.x - 10,
          y: task.y - 20,
          width: 370,
          height: task.height + 40,
        },
        [0, 1, 3, 12],
      );
      await capture(
        p,
        "toast",
        { x: 930, y: 760, width: 350, height: 140 },
        [0, 2, 6, 20],
      );
      await p.evaluate(() => scrollTo(0, 0));
      await capture(p, "count", await box(".stats"), [0, 1, 4, 12]);
    } finally {
      await p.request.delete(base + "/api/meetings/" + sample.id);
    }
    execFileSync("magick", [
      ...rows,
      "-background",
      "#353532",
      "-append",
      dir + "/sheet.jpg",
    ]);
    execFileSync("magick", [
      dir + "/../static.jpg",
      dir + "/sheet.jpg",
      "-resize",
      "1500",
      "-append",
      dir + "/../sheet.jpg",
    ]);
    await p.close();
    for (const reduced of [false, true]) await checks(b, reduced);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
