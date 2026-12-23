const { browser, engine, clipboard } = require("./engine.cjs");
const assert = require("node:assert/strict");
const origin = new URL(process.argv[2] || "http://127.0.0.1:8080").origin;
const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(
  new URL(origin).hostname,
);
const staticServer = loopback && new URL(origin).port === "8080";
const repository = "https://github.com/cyberman-1/resolve";
const docker = `git clone ${repository}\ncd resolve\ndocker compose up -d --build`;

function audit(page, site) {
  const issues = [],
    origins = new Map();
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text());
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    origins.set(url.origin, 1 + (origins.get(url.origin) || 0));
    if (url.origin !== site || url.pathname.startsWith("/api/"))
      issues.push(url.href);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push([r.status(), r.url()]);
  });
  page.on("requestfailed", (r) =>
    issues.push([r.url(), r.failure().errorText]),
  );
  return () => {
    console.log("Requests by origin", Object.fromEntries(origins));
    assert.deepEqual(issues, []);
  };
}

async function checkSetup(p, isPublic) {
  const entry = p.locator(".actions .entry-link");
  assert.equal(await entry.getAttribute("href"), isPublic ? "#setup" : "/app");
  assert.equal(
    (await entry.innerText()).trim().replace(/\s+/g, " "),
    isPublic ? "Run locally ↓" : "Open Resolve ↗",
  );
  assert.equal(
    await p.getAttribute(".enter", "href"),
    isPublic ? "#setup" : "/app",
  );
  if (isPublic) {
    assert.equal(await p.getAttribute(".secondary-link", "href"), repository);
    const badLinks = await p.locator("a[href]").evaluateAll((links) =>
      links
        .map((a) => new URL(a.href))
        .filter((url) =>
          url.origin === location.origin
            ? url.pathname !== "/" ||
              (url.hash && !document.getElementById(url.hash.slice(1)))
            : url.hostname !== "github.com",
        )
        .map(String),
    );
    assert.deepEqual(badLinks, []);
    await entry.click();
    await p.waitForFunction(
      () =>
        Math.abs(
          document.querySelector("#setup").getBoundingClientRect().top - 88,
        ) < 2,
    );
  }
  assert.equal(await p.locator("#faq details").count(), 8);
  const splitLabels = await p.locator("#comparison th:first-child").evaluateAll(
    (cells) => cells.filter((cell) => {
      const range = document.createRange();
      range.selectNodeContents(cell);
      return range.getClientRects().length > 1;
    }).map((cell) => cell.textContent),
  );
  assert.deepEqual(splitLabels, []);
  for (const file of ["LICENSE", "SECURITY.md", "THIRD_PARTY.md", "CHANGELOG.md"]) {
    const href = !isPublic && file === "CHANGELOG.md"
      ? "/changelog"
      : repository + "/blob/v3-art-direction/" + file;
    assert.equal(
      await p.locator('footer a[href="' + href + '"]').count(),
      1,
    );
  }
  for (const [label, href] of [
    ["View Markdown", "#markdown"],
    ["View CSV", "#csv"],
    ["View webhook JSON", "#webhook"],
  ]) {
    const link = p.locator(".outputs a").filter({ hasText: label });
    assert.equal(await link.getAttribute("href"), href);
    assert.equal(await p.locator(href + " .copy").count(), 1);
  }
  assert.ok(await p.isHidden("#waitlist"));
  assert.equal(await p.getAttribute("#docker-tab", "aria-selected"), "true");
  assert.equal(await p.textContent("#docker code"), docker);
  await p.click("#setup .command");
  await p.waitForSelector('.command:text("Copied")');
  if (await p.evaluate(() => !!navigator.clipboard))
    assert.equal(
      await p.evaluate(() => navigator.clipboard.readText()),
      docker,
    );
  const height = (await p.locator("#setup").boundingBox()).height;
  await p.focus("#docker-tab");
  await p.keyboard.press("ArrowRight");
  assert.equal(
    await p.getAttribute("#python-tab:focus", "aria-selected"),
    "true",
  );
  assert.ok(await p.isHidden("#docker"));
  assert.equal((await p.locator("#setup").boundingBox()).height, height);
  const python = await p.textContent("#python code");
  assert.match(python, /python3 -m venv .venv\nsource .venv\/bin\/activate/);
  assert.match(python, /uvicorn backend.main:app --no-access-log$/);
  if (engine === "chromium")
    await p.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", { value: undefined }),
    );
  await p.click(".command");
  await p.waitForSelector('.command:text("Copied")');
  await p.focus("#python-tab");
  await p.keyboard.press("ArrowLeft");
  assert.equal(
    await p.getAttribute("#docker-tab:focus", "aria-selected"),
    "true",
  );
  assert.ok(await p.isHidden("#python"));
}

async function wheel(p) {
  await p.goto(new URL("/", p.url()).href, { waitUntil: "networkidle" });
  // V1 pins the frames on desktop and stacks them on smaller screens.
  const pipeline = p.locator("#pipeline");
  const frames = pipeline.locator(".frame");
  const stages = [];
  await p.mouse.move(5, 400);
  for (let i = 0; i < 3; i++) {
    const target = await frames.nth(i).evaluate((frame, i) => {
      const root = frame.closest("#pipeline");
      return getComputedStyle(root.querySelector(".stage")).position ===
        "sticky"
        ? root.getBoundingClientRect().top +
            ((root.offsetHeight - innerHeight) * (i + 0.5)) / 3
        : frame.getBoundingClientRect().top;
    }, i);
    const y = await p.evaluate(() => scrollY);
    await p.mouse.wheel(0, Math.round(target));
    await p.waitForFunction((goal) => Math.abs(scrollY - goal) < 3, y + target);
    await p.waitForSelector('#pipeline[data-stage="' + i + '"]');
    const current = pipeline.locator('[aria-current="step"]');
    assert.equal(await current.count(), 1);
    stages.push(await current.textContent());
    await frames.nth(i).locator("h2").waitFor();
  }
  assert.deepEqual(stages, ["Reader", "Analyst", "Tracker"]);
}

async function offlineDemo(p, context) {
  const spread = p.locator(".spread");
  const offset = () =>
    spread.evaluate((e) => e.scrollLeft / (e.scrollWidth - e.clientWidth));
  assert.equal(await offset(), 0);
  assert.equal(await spread.locator("section").count(), 2);
  assert.equal(
    await spread.evaluate((e) => e.firstElementChild.clientWidth),
    await spread.evaluate((e) => e.clientWidth),
  );
  await p.click("#source");
  assert.equal(await p.getAttribute("#source", "aria-pressed"), "true");
  await p.locator("#top").evaluate(() => window.scrollTo(0, 0));
  await p.click("#theme");
  const theme = await p.getAttribute("html", "data-theme");
  await p.reload({ waitUntil: "networkidle" });
  assert.equal(await p.getAttribute("html", "data-theme"), theme);
  await context.setOffline(true);
  await p.waitForSelector('#network:text("Network off")');
  for (const label of ["Product sync", "Client kickoff", "Board review"]) {
    await p.selectOption("#sample", { label });
    await p.click("#run");
    await p.waitForSelector('#progress:text("Tracker complete")');
    const entry = p.locator("#decisions button").first();
    const source = await entry.getAttribute("data-link");
    await entry.click();
    assert.ok(await p.isVisible("#" + source + ":focus"));
    await p.check("#tasks input");
    assert.ok(await p.isChecked("#tasks input"));
  }
  await p.click("#after");
  await p.waitForSelector('#stage:text("Sample complete")');
  assert.ok((await offset()) > 0.99);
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
  await p.click(".sample-note a");
  await p.waitForSelector("#checks[open] p");
  assert.match(await p.innerText("#checks"), /39.39% \(n=33\)/);
  await p.keyboard.press("?");
  await p.waitForSelector("dialog[open]");
  await p.keyboard.press("Escape");
}

(async () => {
  const sites = [origin];
  const args = [];
  if (staticServer && engine === "chromium") {
    sites.push("http://resolve.test:8080");
    args.push(
      "--host-resolver-rules=MAP resolve.test 127.0.0.1",
      "--no-proxy-server",
    );
  }
  const b = await browser.launch({ args });
  let count = 0;
  try {
    for (const site of sites) {
      const isPublic = !loopback || site !== origin;
      for (const width of isPublic
        ? [320, 390, 1280]
        : [360, 768, 1280, 1920]) {
        const context = await b.newContext({
          viewport: { width, height: 900 },
          reducedMotion: isPublic ? "no-preference" : "reduce",
        });
        await clipboard(context);
        const p = await context.newPage();
        p.setDefaultTimeout(8000);
        const verify = audit(p, site);
        const response = await p.goto(site, { waitUntil: "networkidle" });
        assert.equal(response.status(), 200);
        await p.evaluate(async () => {
          await document.fonts.ready;
          for (const el of document.querySelectorAll(
            'link[rel$="icon"],meta[property="og:image"]',
          )) {
            const image = await fetch(el.href || el.content);
            if (!image.ok || !(await image.arrayBuffer()).byteLength)
              throw new Error("Missing image");
          }
        });
        await checkSetup(p, isPublic);
        if (!isPublic) await offlineDemo(p, context);
        else if (width >= 360) await wheel(p);
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        verify();
        await context.close();
        count++;
        console.log(
          engine,
          site,
          width,
          isPublic
            ? width >= 360
              ? "public setup and wheel PASS"
              : "public setup PASS"
            : "local setup and offline demo PASS",
        );
      }
    }
    console.log(count, "landing cases passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
