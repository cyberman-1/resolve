// Run in isolation. No frame stepping, screenshot capture or fixture responses.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = "http://127.0.0.1:8712";
const dir = "review/motion/traces";
fs.mkdirSync(dir, { recursive: true });
async function measure(b, route, rate) {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.setDefaultTimeout(6000);
  const c = await p.context().newCDPSession(p);
  await c.send("Emulation.setCPUThrottlingRate", { rate });
  await p.addInitScript(() => {
    window.metrics = { events: [], shifts: [], long: [], frames: [] };
    for (const type of ["event", "first-input", "layout-shift", "longtask"]) {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.entryType === "layout-shift") {
            if (!e.hadRecentInput)
              metrics.shifts.push([
                e.startTime,
                e.value,
                e.sources.map((s) => s.node?.parentElement?.className),
              ]);
          } else if (e.entryType === "longtask")
            metrics.long.push([e.startTime, e.duration]);
          else if (e.interactionId)
            metrics.events.push([e.interactionId, e.name, e.duration]);
        }
      }).observe({ type, buffered: true, durationThreshold: 16 });
    }
    function tick(now) {
      if (
        document
          .getAnimations()
          .some(
            (a) =>
              a.playState === "running" && a.timeline === document.timeline,
          )
      )
        metrics.frames.push(now);
      else metrics.frames.push(null);
      requestAnimationFrame(tick);
    }
    addEventListener("load", () => requestAnimationFrame(tick));
  });
  const trace = [];
  c.on("Tracing.dataCollected", ({ value }) => trace.push(...value));
  const done = new Promise((resolve) =>
    c.once("Tracing.tracingComplete", resolve),
  );
  await c.send("Tracing.start", {
    categories:
      "devtools.timeline,blink.user_timing,loading,latencyInfo,toplevel,disabled-by-default-devtools.timeline.frame",
    transferMode: "ReportEvents",
  });
  const wait = (ms) => p.waitForTimeout(ms);
  await p.goto(base + (route === "app" ? "/app" : "/"));
  await p.waitForSelector("h1");
  await wait(1100);
  if (route === "home") {
    await p.click("#theme");
    await wait(400);
    await p.click("#phrase");
    await p.click("#source");
    await p.locator("#how").evaluate((e) => e.scrollIntoView());
    for (let i = 0; i < 8; i++) {
      await p.mouse.wheel(0, 90);
      await wait(35);
    }
    await p.locator("#demo").evaluate((e) => e.scrollIntoView());
    const r = await p.locator("#reveal").boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + 20);
    await p.mouse.down();
    await p.mouse.move(r.x + r.width - 3, r.y + 20, { steps: 24 });
    await p.mouse.up();
    await p.click(".samples input");
    await wait(350);
    for (let i = 0; i < 12; i++) {
      await p.mouse.wheel(0, 90);
      await wait(35);
    }
    await p.context().setOffline(true);
    await p.waitForSelector(".machine.offline");
    await wait(400);
    await p.context().setOffline(false);
  } else {
    await p.click("#search");
    await wait(380);
    await p.keyboard.type("Launch", { delay: 55 });
    await p.waitForSelector("#matches mark");
    await p.keyboard.press("Escape");
    await p.click("nav a[href='#/meetings']");
    await p.click("#history-sort > button");
    await p
      .locator("#history-sort-options button")
      .filter({ hasText: "Title" })
      .click();
    await wait(350);
    await p.click(".history .grow");
    await p.waitForSelector(".meeting-head");
    await wait(400);
    await p.click(".meeting-head a");
    await p.waitForSelector(".history");
    await wait(400);
    await p.click("#theme");
    await wait(400);
    await p.click("nav a[href='#/upload']");
    await p.waitForSelector("#drop");
    await wait(650);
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
  }
  await wait(600);
  const metrics = await p.evaluate(() => window.metrics);
  await c.send("Tracing.end");
  await done;
  const path = dir + "/" + route + rate;
  fs.writeFileSync(path + ".json", JSON.stringify({ traceEvents: trace }));
  fs.writeFileSync(path + "-observations.json", JSON.stringify(metrics));
  // These short scenarios contain fewer than 50 interactions each.
  const inp = Math.max(...metrics.events.map((e) => e[2]));
  const gaps = metrics.frames
    .flatMap((v, i, a) => (v && a[i - 1] ? [v - a[i - 1]] : []))
    .sort((a, b) => a - b);
  let start = -Infinity,
    prev = -Infinity,
    total = 0,
    cls = 0;
  for (const [t, v] of metrics.shifts) {
    if (t - prev >= 1000 || t - start >= 5000) {
      start = t;
      total = 0;
    }
    prev = t;
    total += v;
    cls = Math.max(cls, total);
  }
  const renderer = trace.filter(
    (e) => e.name === "thread_name" && e.args.name === "CrRendererMain",
  );
  const tasks = trace.filter(
    (e) =>
      e.name.endsWith("RunTask") &&
      e.dur >= 50000 &&
      renderer.some((r) => r.tid === e.tid && r.pid === e.pid),
  );
  const summary = {
    route,
    rate,
    inp,
    cls,
    longTasks: metrics.long.map((x) => x[1]),
    traceLongTasks: tasks.map((e) => Math.round(e.dur / 1000)),
    traceMaxEventMs: Math.round(
      Math.max(
        ...trace
          .filter((e) => e.name === "EventTiming" && e.args.data?.interactionId)
          .map((e) => e.args.data.duration || 0),
      ),
    ),
    traceShifts: trace.filter(
      (e) => e.name === "LayoutShift" && !e.args.data.had_recent_input,
    ).length,
    traceDrops: trace.filter((e) => e.name === "DroppedFrame").length,
    traceDraws: trace.filter((e) => e.name === "DrawFrame").length,
    traceInteractions: trace.filter(
      (e) => e.name === "EventTiming" && e.args.data?.interactionId,
    ).length,
    samples: gaps.length,
    frameMedian: gaps[Math.floor(gaps.length * 0.5)]?.toFixed(1),
    frameP95: gaps[Math.floor(gaps.length * 0.95)]?.toFixed(1),
    over20: gaps.filter((t) => t > 20).length,
  };
  console.log(JSON.stringify(summary));
  if (cls) console.log(metrics.shifts);
  await p.close();
}
(async () => {
  const b = await chromium.launch();
  try {
    const guard = await b.newContext();
    assert.equal(
      (await (await guard.request.get(base + "/api/ai/status")).json())
        .database,
      "/tmp/resolve-v3.db",
    );
    await guard.close();
    for (const rate of [1, 4])
      for (const route of ["home", "app"]) await measure(b, route, rate);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
