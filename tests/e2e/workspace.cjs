// Run against Uvicorn. Static files are real. All /api/ traffic is intercepted.
const { browser: chromium, engine, clipboard } = require("./engine.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const origin = new URL(process.argv[2] || "http://127.0.0.1:8000").origin;
const output = path.resolve(__dirname, "../../verification");
fs.mkdirSync(output, { recursive: true });
const transcript =
  "Nina: Yes, we’ll launch on May 28.\nSam: Support has room for fifty.\nNina: Okay, cap the beta at 50 customers.\nNina: I’ll send the invites by May 12.\nSam: Great, I’ll finish the copy by May 16.";
const created_at = "2026-05-04T12:00:00";
const meeting = {
  id: 1,
  title: "Product sync",
  meeting_date: "2026-05-04",
  created_at,
  word_count: transcript.split(/\s+/).length,
  participants: "Nina, Sam, Leo",
};
const summary = {
  id: 1,
  meeting_id: 1,
  created_at,
  summary_text:
    "The dashboard ships May 28 after a small beta. Nina and Sam will prepare the invitations and launch copy.",
  key_decisions: [
    "Launch the dashboard on May 28.",
    "Limit beta access to 50 customers.",
  ],
};
const stages = ["Reader", "Analyst", "Tracker"];
async function fixtures(page) {
  const state = {
    online: true,
    saved: false,
    complete: false,
    step: -1,
    failJob: false,
    failHook: false,
    deliveries: 0,
    uploads: [],
    actions: [
      {
        id: 11,
        meeting_id: 1,
        title: "Send beta invites",
        assignee: "Nina",
        due_date: "2026-05-12",
        status: "pending",
        created_at,
      },
      {
        id: 12,
        meeting_id: 1,
        title: "Finish launch copy",
        assignee: "Sam",
        due_date: "2026-05-16",
        status: "pending",
        created_at,
      },
    ],
  };
  await page.route("**/api/**", (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      p = url.pathname.slice(5);
    const json = (json, status = 200) => route.fulfill({ json, status });
    const data = {
      ...meeting,
      transcript,
      cues: [],
      summary: state.complete ? summary : null,
      action_items: state.complete ? state.actions : [],
    };
    if (p === "ai/status")
      return json({
        status: state.online ? "online" : "offline",
        host: "localhost",
        model: "mistral",
        model_available: state.online,
        available_models: state.online ? ["mistral:latest"] : [],
        remote: false,
        webhook: "reports.example.test",
      });
    if (p === "meetings/history")
      return json(
        !state.saved || (state.complete && url.searchParams.has("status"))
          ? []
          : [
              {
                ...meeting,
                has_summary: state.complete,
                action_count: data.action_items.length,
                pending_actions: data.action_items.filter(
                  (a) => a.status === "pending",
                ).length,
              },
            ],
      );
    if (p === "dashboard/actions")
      return json(
        data.action_items.map((a) => ({ ...a, meeting_title: meeting.title })),
      );
    if (p === "dashboard/search")
      return json({
        meetings: [{ id: 1, title: meeting.title }],
        actions: [],
        decisions: [],
      });
    if (p === "meetings/upload-file" || p === "meetings/upload") {
      assert.equal(req.method(), "POST");
      state.uploads.push(
        p === "meetings/upload-file"
          ? req
              .postDataBuffer()
              .toString()
              .match(/filename="([^"]+)"/)[1]
          : "paste",
      );
      state.saved = true;
      return json(data, 201);
    }
    if (p === "ai/jobs/1") {
      assert.equal(req.method(), "POST");
      state.step = 0;
      return json({ state: "queued" }, 202);
    }
    if (p === "ai/jobs") {
      if (state.step < 0) return json([]);
      const i = state.step;
      const failed = state.failJob && i >= 1;
      if (!failed && i < 3) state.step++;
      state.complete = i >= 3;
      return json([
        {
          meeting_id: 1,
          state: failed ? "failed" : state.complete ? "complete" : "running",
          stage: stages[Math.min(i, 2)],
          progress: "1 of 1",
          error: failed
            ? "Check Ollama and the selected model, then retry. Your transcript is saved."
            : "",
        },
      ]);
    }
    if (p === "meetings/1") return json(data);
    if (p.startsWith("meetings/actions/")) {
      assert.equal(req.method(), "PATCH");
      const row = state.actions.find((a) => a.id === Number(p.split("/")[2]));
      row.status = url.searchParams.get("status");
      return json(row);
    }
    if (p === "meetings/1/download") {
      const ext = url.searchParams.get("format");
      return route.fulfill({
        status: 200,
        headers: {
          "Content-Disposition": 'attachment; filename="resolve-1.' + ext + '"',
          "Content-Type": {
            ics: "text/calendar",
            json: "application/json",
            csv: "text/csv",
            md: "text/markdown",
            txt: "text/plain",
          }[ext],
        },
        body:
          ext === "csv"
            ? "Action,Assignee\nSend beta invites,Nina"
            : "# Resolve\n## Product sync",
      });
    }
    if (p === "meetings/1/webhook") {
      assert.equal(req.method(), "POST");
      state.deliveries++;
      return state.failHook
        ? json({ detail: "Delivery failed. Check the webhook receiver." }, 502)
        : json({ sent: true });
    }
    throw new Error("Unexpected endpoint " + p);
  });
  return state;
}

// Join unmodified element captures without a screenshot processing dependency.
async function pair(page, left, right, name) {
  const data = await page.evaluate(
    async (images) => {
      const [a, b] = await Promise.all(
        images.map((s) =>
          createImageBitmap(
            new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], {
              type: "image/png",
            }),
          ),
        ),
      );
      const canvas = document.createElement("canvas");
      canvas.width = a.width + b.width + 24;
      canvas.height = Math.max(a.height, b.height);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = getComputedStyle(document.body).backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(a, 0, 0);
      ctx.drawImage(b, a.width + 24, 0);
      return canvas.toDataURL().split(",")[1];
    },
    [left, right].map((b) => b.toString("base64")),
  );
  fs.writeFileSync(
    path.join(output, name + ".png"),
    Buffer.from(data, "base64"),
  );
}
async function tabSweep(page) {
  // Begin before the skip link and visit all visible controls in DOM order.
  const total = await page.evaluate(() => {
    document.activeElement.blur();
    const targets = [
      ...document.querySelectorAll(
        'button:enabled,a[href],input:enabled,textarea:enabled,select:enabled,summary,[tabindex="0"]',
      ),
    ].filter((el) => el.getClientRects().length && el.tabIndex >= 0);
    window.targets = targets;
    targets[1].focus();
    return targets.length;
  });
  for (let i = 0; i < total; i++) {
    await page.keyboard.press((engine==="webkit" ? "Alt+" : "") + (i ? "Tab" : "Shift+Tab"));
    // Date fields expose multiple internal keyboard stops.
    for (
      let n = 0;
      n < 4 &&
      (await page.evaluate(
        (index) =>
          document.activeElement === window.targets[index - 1] &&
          document.activeElement.type === "date",
        i,
      ));
      n++
    )
      await page.keyboard.press(engine==="webkit" ? "Alt+Tab" : "Tab");
    const check = await page.evaluate((index) => {
      const el = document.activeElement;
      const control = el.closest(".check,#drop,.quick:has(input:focus)") || el;
      const s = getComputedStyle(control);
      return {
        focused: window.targets[index] === el,
        ring: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0,
        expected: window.targets[index].outerHTML.slice(0, 78),
        actual: el.outerHTML.slice(0, 78),
      };
    }, i);
    assert.ok(check.focused && check.ring, JSON.stringify(check));
  }
  return total;
}
async function verify(browser, mobile) {
  const name = mobile ? "mobile" : "desktop";
  const viewport = mobile
    ? { width: 390, height: 844 }
    : { width: 1440, height: 900 };
  const ctx = await browser.newContext({
    viewport,
    hasTouch: mobile,
    isMobile: mobile && engine !== "firefox",
    colorScheme: "light",
  });
  await clipboard(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  const auditStates = process.env.RESOLVE_AXE === "1";
  if (auditStates) await page.addInitScript({ path: require.resolve("axe-core") });
  async function audit(label) {
    if (!auditStates) return;
    const failures = await page.evaluate(async () => {
      const { violations } = await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      });
      return violations.map(({ id, nodes }) => [id, nodes.map(n => [n.target, n.failureSummary])]);
    });
    console.log("axe", name, label, JSON.stringify(failures));
    assert.deepEqual(failures, [], label);
  }
  const state = await fixtures(page);
  const errors = [],
    responses = new Map(),
    diagnostics = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (
      state.failHook &&
      msg.type() === "error" &&
      msg.location().url === origin + "/api/meetings/1/webhook" &&
      msg.text() ===
        "Failed to load resource: the server responded with a status of 502 (Bad Gateway)"
    ) {
      diagnostics.push(msg.text());
      return;
    }
    if (
      ["warning", "error"].includes(msg.type()) ||
      /content security policy/i.test(msg.text())
    )
      errors.push(msg.text());
  });
  page.on("request", (req) => {
    if (new URL(req.url()).origin !== origin) errors.push(req.url());
  });
  page.on("response", (r) => {
    const pathname = new URL(r.url()).pathname;
    responses.set(pathname, r.status());
    if (
      pathname === "/" ||
      pathname === "/app" ||
      pathname.startsWith("/assets/fonts/")
    ) {
      const headers = r.headers();
      if (headers["cache-control"] !== "no-store")
        errors.push("Unexpected Cache-Control on " + pathname);
      if (
        !headers["content-security-policy"]?.startsWith("default-src 'self';")
      )
        errors.push("Unexpected CSP on " + pathname);
    }
  });
  await page.exposeFunction("violation", (msg) => errors.push(msg));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) =>
      window.violation(e.violatedDirective + " " + e.blockedURI),
    );
    window.announcements = [];
    document.addEventListener("DOMContentLoaded", () => {
      const live = document.querySelector("#announcer[aria-live=polite]");
      if (live)
        new MutationObserver(() =>
          window.announcements.push(live.textContent),
        ).observe(live, { childList: true });
    });
  });
  const click = (s) => (mobile ? page.tap(s) : page.click(s));
  const wait = (s) => page.waitForSelector(s);
  const nav = async (view) => {
    await click('nav a[href="#/' + view + '"]');
    await wait("main h1");
  };
  const fits = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " overflow " + page.url(),
    );
  const fonts = async () => {
    await page.evaluate(() => document.fonts.ready);
    assert.equal(
      await page
        .locator(
          'link[rel=preload][as=font][type="font/woff2"][crossorigin][href="/assets/fonts/fraunces.woff2"]',
        )
        .count(),
      1,
    );
    for (const [file, family] of [
      ["fraunces", "Fraunces"],
      ["geist", "Geist"],
      ["geist-mono", "Geist Mono"],
    ]) {
      assert.equal(responses.get("/assets/fonts/" + file + ".woff2"), 200);
      assert.ok(
        await page.evaluate(
          (f) =>
            document.fonts.check('500 16px "' + f + '"') &&
            [...document.fonts].some(
              (face) =>
                face.family.replaceAll('"', "") === f &&
                face.status === "loaded",
            ),
          family,
        ),
      );
    }
  };
  const snap = async (tag) => {
    await page.mouse.move(0, 0);
    await page.waitForTimeout(370);
    await fits();
    // Playwright injects an unnonced style to synchronize WebKit screenshots.
    // Keep policy enforcement on and run the same actions without capture there.
    if (engine === "webkit") return;
    await page.screenshot({
      path: path.join(output, "workspace-" + name + "-" + tag + ".png"),
    });
  };
  const upload = async (ext) => {
    const time =
      ext === "srt"
        ? "1\n00:00:00,000 --> 00:00:05,000\n"
        : ext === "vtt"
          ? "WEBVTT\n\n00:00.000 --> 00:05.000\n"
          : "";
    const text = time + transcript;
    await page.setInputFiles("input[name=file]", {
      name: "Product sync." + ext,
      mimeType: "text/plain",
      buffer: Buffer.from(text),
    });
    await wait("#drop.has-file #file-info:not(:empty)");
    assert.ok((await page.innerText("#drop strong")).endsWith(ext));
    assert.equal(
      await page.innerText("#file-info"),
      Buffer.byteLength(text) + " B · " + text.split("\n").length + " lines",
    );
  };
  try {
    const home = await page.goto(origin);
    assert.equal(home.status(), 200);
    await wait(".hero .entry-link");
    await fonts();
    responses.clear();
    await click('.mast a[href="/app"]');
    await wait(".quick");
    assert.equal(page.url(), origin + "/app");
    assert.equal(responses.get("/app"), 200);
    await fonts();
    await fits();
    await wait(".empty a");
    await audit("empty archive");
    await click(".empty a");
    await wait("textarea:enabled");
    assert.match(await page.inputValue("textarea"), /SQLite/);
    await click("form .controls button:first-child");
    await wait("#results .sheet a");
    await nav("upload");
    await wait("#drop");
    let tabs = await tabSweep(page);
    // Sample and navigation buttons must not silently discard typed notes.
    await click(".tabs button:last-child");
    await page.fill("textarea", transcript);
    const answer = async (selector, accept) => {
      const handled = page.waitForEvent("dialog").then((dialog) =>
        accept ? dialog.accept() : dialog.dismiss(),
      );
      await Promise.all([handled, click(selector)]);
    };
    await answer("#sample", false);
    assert.equal(await page.inputValue("textarea"), transcript);
    await answer('nav a[href="#/dashboard"]', false);
    await page.waitForURL(origin + "/app#/upload");
    assert.equal(await page.inputValue("textarea"), transcript);
    await answer("#sample", true);
    assert.match(await page.inputValue("textarea"), /SQLite/);
    await click(".tabs button:first-child");
    const title = page.locator("input[name=title]");
    await page.setInputFiles("input[name=file]", {
      name: "Earlier meeting.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(transcript),
    });
    assert.equal(await title.inputValue(), "Earlier meeting");
    await upload("txt");
    assert.equal(await title.inputValue(), "Product sync");
    await title.fill("Edited title");
    await upload("vtt");
    assert.equal(await title.inputValue(), "Edited title");
    await click("#remove");
    assert.equal(await title.inputValue(), "Edited title");
    assert.ok(await page.isVisible("input[name=file]:focus"));
    await title.fill("");
    await page.setInputFiles("input[name=file]", {
      name: "notes.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("bad"),
    });
    assert.match(await page.innerText("#error"), /TXT/);
    await audit("invalid file");
    for (const ext of ["txt", "vtt", "srt"]) {
      await upload(ext);
      if (ext === "txt") {
        await click("#remove");
        assert.equal(await page.innerText("#file-info"), "");
        assert.equal(await title.inputValue(), "");
        await upload(ext);
      }
      if (ext !== "srt") {
        await click("form .controls button:first-child");
        await wait("#results .sheet a");
        await nav("upload");
      }
    }
    await page.waitForSelector("#toast", { state: "hidden" });
    await snap("upload");
    await audit("file ready");
    state.failJob = true;
    await click("form .primary");
    await wait("#analysis-note [role=alert]");
    assert.match(await page.innerText("#analysis-note"), /saved/);
    await audit("failed analysis");
    await page.waitForSelector("#toast", { state: "hidden" });
    tabs += await tabSweep(page);
    state.failJob = false;
    await page.evaluate(() => (window.announcements.length = 0));
    await click("#run");
    await wait("#steps .selected");
    await wait("#elapsed:not([hidden])");
    await snap("pipeline");
    await audit("running analysis");
    await wait("#results .decision");
    assert.deepEqual(state.uploads, [
      "paste",
      "Product sync.txt",
      "Product sync.vtt",
      "Product sync.srt",
    ]);
    const events = await page.evaluate(() => window.announcements);
    assert.deepEqual(
      events
        .filter((x) => x.includes("processing"))
        .map((x) => x.split(" ")[0]),
      stages,
    );
    assert.match(events.at(-1), /Analysis complete/);
    assert.equal(await page.innerText(".summary"), summary.summary_text);
    assert.deepEqual(
      await page.locator(".highlight").allTextContents(),
      summary.key_decisions,
    );
    assert.equal(await page.locator(".task").count(), 2);
    tabs += await tabSweep(page);
    await click("#a11 input");
    await wait("#a11.done");
    assert.equal(state.actions[0].status, "completed");
    await audit("undo notification");
    await click("#toast button");
    await wait("#a11:not(.done)");
    assert.equal(state.actions[0].status, "pending");
    if (mobile) await click("#toggle");
    await page.fill("#transcript input", "beta");
    assert.equal(await page.innerText("#hits"), "1/1");
    await page.fill("#transcript input", "");
    if (mobile) await click("#collapse");
    assert.equal(await page.locator(".exports").count(), 1);
    assert.equal(await page.locator("header .exports a[download]").count(), 5);
    assert.equal(await page.locator("header .exports #webhook").count(), 1);
    assert.equal(
      await page.getByRole("button", { name: "Export", exact: true }).count(),
      0,
    );
    for (const ext of ["md", "csv", "txt", "ics", "json"]) {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        click('.exports a[href$="=' + ext + '"]'),
      ]);
      assert.equal(download.suggestedFilename(), "resolve-1." + ext);
      assert.equal(await download.failure(), null);
      assert.equal(
        await page.innerText("#export-feedback"),
        "." + ext + " download requested",
      );
    }
    await click("#copy");
    await wait("#toast");
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      summary.summary_text,
    );
    await click("#webhook");
    await wait("#confirm");
    assert.ok(
      !("transcript" in JSON.parse(await page.innerText("dialog pre"))),
    );
    assert.equal(state.deliveries, 0);
    if (auditStates) {
      await page.focus("#close");
      await page.keyboard.press("Tab");
      assert.ok(await page.locator("dialog pre:focus-visible").count());
      await page.keyboard.press("PageDown");
      await page.waitForFunction(() => {
        const el = document.querySelector("dialog pre");
        return el.scrollHeight <= el.clientHeight || el.scrollTop > 0;
      });
    }
    await audit("delivery preview");
    await click("#confirm");
    await wait("#export-feedback:text('Report sent')");
    assert.deepEqual(errors, []);
    state.failHook = true;
    await click("#webhook");
    await click("#confirm");
    await wait('dialog .feedback:text("Delivery failed")');
    await audit("delivery failure");
    await page.waitForTimeout(150);
    state.failHook = false;
    await click("#confirm");
    await page.waitForSelector("dialog", { state: "hidden" });
    assert.equal(state.deliveries, 3);
    assert.ok(diagnostics.length <= 1);
    console.log(name, "injected 502 diagnostics", diagnostics);
    for (const theme of ["light", "dark"]) {
      if (theme === "dark") await click("#theme");
      await page.reload();
      await wait("#results .decision");
      await fonts();
      assert.equal(await page.getAttribute("html", "data-theme"), theme);
      await page.evaluate(() => scrollTo(0, 0));
      await snap(theme);
      const ratios = await page.evaluate(() => {
        function y(rgb) {
          const [r, g, b] = rgb
            .match(/[\d.]+/g)
            .map(Number)
            .map((x) => x / 255)
            .map((x) =>
              x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
            );
          return r * 0.2126 + g * 0.7152 + b * 0.0722;
        }
        return [
          "h1",
          ".details",
          ".owner",
          ".due",
          ".exports .download",
          "#webhook",
          ".summary",
          ".status",
        ].map((s) => {
          const el = document.querySelector(s);
          let bg = el;
          while (getComputedStyle(bg).backgroundColor === "rgba(0, 0, 0, 0)")
            bg = bg.parentElement;
          const a = y(getComputedStyle(el).color),
            b = y(getComputedStyle(bg).backgroundColor);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        });
      });
      assert.ok(
        ratios.every((r) => r >= 4.5),
        JSON.stringify(ratios),
      );
      const ledger = page.locator("#results");
      await ledger.evaluate((el) => {
        const box = el.getBoundingClientRect();
        window.scrollBy({
          top: box.top - (innerHeight - box.height) / 2,
          behavior: "instant",
        });
      });
      await page.waitForTimeout(120);
      const live = engine !== "webkit" && await ledger.screenshot();
      await click(".brand");
      await page.waitForURL(origin + "/");
      await wait("#after");
      assert.equal(await page.getAttribute("html", "data-theme"), theme);
      await click("#after");
      await wait("#stage:text('Sample complete')");
      await page.waitForTimeout(720);
      const demo = engine !== "webkit" && await page.locator(".spread").screenshot();
      await click('.mast a[href="/app"]');
      await wait("#tasks .task");
      if (live && demo) await pair(page, demo, live, "continuity-" + name + "-" + theme);
      await click(".stack a.feed");
      await wait("#results .decision");
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await click("#a11 input");
    await wait("#a11.done");
    await click("#a11 input");
    await wait("#a11:not(.done)");
    assert.equal(
      await page.evaluate(
        () =>
          document.getAnimations().filter((a) => a.playState === "running")
            .length,
      ),
      0,
    );
    if (!mobile) {
      for (const view of [
        "meetings/1",
        "dashboard",
        "upload",
        "analyze",
        "meetings",
        "settings",
      ]) {
        await page.goto(origin + "/app#/" + view);
        await wait("main h1");
        for (const width of [360, 375, 768, 1280, 1920]) {
          await page.setViewportSize({ width, height: 900 });
          await fits();
          if (view === "meetings/1") {
            const row = await page.locator(".exports").boundingBox();
            const head = await page.locator(".meeting-head").boundingBox();
            assert.ok(Math.abs(head.x + head.width - row.x - row.width) < 1);
            if (width < 768) assert.ok(Math.abs(head.width - row.width) < 1);
            assert.ok(
              await page
                .locator(".exports")
                .evaluate((el) => el.scrollWidth <= el.clientWidth),
            );
          }
        }
      }
      await page.setViewportSize(viewport);
    }
    state.online = false;
    for (const view of ["dashboard", "meetings", "settings"]) {
      await nav(view);
      await page.waitForSelector(
        'nav a[aria-current="page"][href="#/' + view + '"]',
      );
      tabs += await tabSweep(page);
    }
    await click("#refresh");
    await wait(".notice code");
    await audit("offline settings");
    assert.equal(await page.innerText(".notice code"), "ollama serve");
    await click(".copy-command");
    await page.waitForTimeout(150);
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      "ollama serve",
    );
    await page.keyboard.press("Control+k");
    await wait("#matches a");
    await audit("palette suggestions");
    await page.keyboard.press("Escape");
    await click("#theme");
    await nav("dashboard");
    await wait(".quick");
    await fits();
    assert.deepEqual(errors, []);
    console.log(
      name,
      "PASS, focus checks:",
      tabs,
      "unexpected errors:",
      errors,
    );
  } catch (err) {
    console.log(name, page.url(), errors);
    await snap("failure");
    throw err;
  } finally {
    await ctx.close();
  }
}
(async () => {
  const browser = await chromium.launch();
  try {
    for (const mobile of [false, true]) await verify(browser, mobile);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
