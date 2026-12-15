const { chromium } = require("playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
// CDP wheel input runs without capture. Restrict frame/task counts to the
// gestures. Event Timing uses a separate real keyboard interaction.
const phase = process.argv[2];
fs.mkdirSync("review/howitworks", { recursive: true });
assert.match(phase, /^[a-z0-9-]+$/);
(async () => {
  const b = await chromium.launch();
  try {
    for (const width of [1440, 390]) {
      const height = width === 390 ? 844 : 900;
      const p = await b.newPage({ viewport: { width, height } });
      const c = await p.context().newCDPSession(p);
      await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await p.addInitScript(() => {
        window.data = { shifts: [], inputs: [], long: [], frames: [] };
        for (const type of [
          "layout-shift",
          "event",
          "first-input",
          "longtask",
        ]) {
          new PerformanceObserver((l) => {
            for (const e of l.getEntries()) {
              if (e.entryType === "layout-shift") {
                if (!e.hadRecentInput)
                  data.shifts.push([
                    e.startTime,
                    e.value,
                    e.sources.map((s) => s.node?.nodeName),
                  ]);
              } else if (e.entryType === "longtask")
                data.long.push([e.startTime, e.duration]);
              else if (e.interactionId)
                data.inputs.push([e.interactionId, e.name, e.duration]);
            }
          }).observe({ type, buffered: true, durationThreshold: 16 });
        }
      });
      await p.goto("http://127.0.0.1:8713", { waitUntil: "networkidle" });
      await p.evaluate(() => document.fonts.ready);
      const rect = await p.locator("#how").boundingBox();
      const start = Math.round(rect.y - height * 0.5);
      await p.evaluate((y) => scrollTo(0, y), start);
      await p.waitForTimeout(420);
      let trace = [];
      c.on("Tracing.dataCollected", ({ value }) => trace.push(...value));
      const done = new Promise((resolve) =>
        c.once("Tracing.tracingComplete", resolve),
      );
      await c.send("Tracing.start", {
        categories:
          "devtools.timeline,blink.user_timing,loading,latencyInfo,toplevel,disabled-by-default-devtools.timeline.frame",
        transferMode: "ReportEvents",
      });
      for (const [name, sign] of [
        ["down", -1],
        ["up", 1],
      ]) {
        await p.evaluate((name) => {
          window.record = true;
          performance.mark(name + "-begin");
          function frame(t) {
            if (record) {
              data.frames.push([name, t, scrollY]);
              requestAnimationFrame(frame);
            }
          }
          requestAnimationFrame(frame);
        }, name);
        await c.send("Input.synthesizeScrollGesture", {
          x: Math.floor(width / 2),
          y: Math.floor(height / 2),
          yDistance: sign * Math.round(rect.height),
          speed: 700,
          gestureSourceType: "mouse",
          preventFling: true,
        });
        await p.evaluate((name) => {
          window.record = false;
          performance.mark(name + "-end");
        }, name);
        await p.waitForTimeout(250);
      }
      await p.keyboard.press("Shift+?");
      await p.waitForSelector("dialog[open]", { timeout: 3000 });
      await p.waitForTimeout(200);
      await p.keyboard.press("Escape");
      await p.waitForTimeout(400);
      await c.send("Tracing.end");
      await done;
      const data = await p.evaluate(() => window.data);
      const path = "review/howitworks/" + phase + "-" + width;
      fs.writeFileSync(
        path + "-trace.json",
        JSON.stringify({ traceEvents: trace }),
      );
      fs.writeFileSync(path + "-timing.json", JSON.stringify(data));
      let cls = 0,
        windowScore = 0,
        origin = 0,
        last = -Infinity;
      for (const [t, v] of data.shifts) {
        if (t - last >= 1000 || t - origin >= 5000) {
          origin = t;
          windowScore = 0;
        }
        last = t;
        windowScore += v;
        cls = Math.max(cls, windowScore);
      }
      const summary = {
        width,
        section: rect.height,
        cls,
        inp: Math.max(0, ...data.inputs.map((e) => e[2])),
        inputs: data.inputs,
        long: data.long,
      };
      const threads = trace.filter(
        (e) => e.name === "thread_name" && e.args.name === "CrRendererMain",
      );
      for (const name of ["down", "up"]) {
        const at = (s) => trace.find((e) => e.name === name + "-" + s).ts;
        const begin = at("begin"),
          endTime = at("end");
        const events = trace.filter((e) => e.ts >= begin && e.ts <= endTime);
        const frames = data.frames.filter((f) => f[0] === name);
        const first = frames.findIndex((f) => f[2] !== frames[0][2]);
        const end = frames.findLastIndex((f) => f[2] !== frames.at(-1)[2]);
        const active = frames.slice(Math.max(first - 1, 0), end + 2);
        const gaps = active
          .slice(1)
          .map((e, i) => e[1] - active[i][1])
          .sort((a, b) => a - b);
        const count = (k) => events.filter((e) => e.name === k).length;
        summary[name] = {
          start: frames[0][2],
          end: frames.at(-1)[2],
          intervals: gaps.length,
          repeats: active.slice(1).filter((e, i) => e[2] === active[i][2])
            .length,
          p95: gaps[Math.floor(0.95 * gaps.length)]?.toFixed(1),
          over20: gaps.filter((t) => t > 20).length,
          drops: count("DroppedFrame"),
          partial: events.filter(
            (e) => e.name === "DroppedFrame" && e.args.hasPartialUpdate,
          ).length,
          layouts: count("Layout"),
          draws: count("DrawFrame"),
          tasks: events
            .filter(
              (e) =>
                e.name.endsWith("RunTask") &&
                e.dur >= 50000 &&
                threads.some((t) => t.pid === e.pid && t.tid === e.tid),
            )
            .map((e) => Math.round(e.dur / 1000)),
        };
      }
      console.log(JSON.stringify(summary));
      assert.ok(summary.down.end - summary.down.start >= rect.height - 5);
      assert.ok(summary.up.start - summary.up.end >= rect.height - 5);
      assert.ok(data.inputs.length > 0);
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
