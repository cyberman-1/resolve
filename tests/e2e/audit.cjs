const { chromium } = require("playwright"),
  fs = require("fs");
const dir = "review/" + process.argv[2],
  root = "http://127.0.0.1:8712";
const assert = require("node:assert/strict");
assert.match(process.argv[2], /^[a-z0-9-]+$/);
fs.mkdirSync(dir, { recursive: true });
async function shots() {
  const b = await chromium.launch();
  try {
    const guard = await b.newContext();
    const settings = await (
      await guard.request.get(root + "/api/ai/status")
    ).json();
    assert.equal(settings.database, "/tmp/resolve-v3.db");
    await guard.close();
    for (let width of [1280, 360, 768, 2560])
      for (let colorScheme of ["light", "dark"]) {
        const context = await b.newContext({
          viewport: { width, height: 900 },
          colorScheme,
          bypassCSP: true,
        });
        const p = await context.newPage();
        p.setDefaultTimeout(5000);
        p.on("pageerror", (e) => {
          console.error(e.message);
          process.exitCode = 1;
        });
        for (let view of [
          "site",
          "design",
          "dashboard",
          "upload",
          "analyze",
          "meetings",
          "settings",
          "meetings/8",
          "search",
          "empty",
          "meetings/99999",
        ]) {
          const name = width + colorScheme + "-" + view.replace("/", "-");
          if (view === "search") {
            await p.keyboard.press("Control+k");
            await p.locator("dialog input").fill("project");
          } else {
            if (view === "empty")
              await p.route(
                /api\/(dashboard\/actions|meetings\/history)/,
                (r) => r.fulfill({ json: [] }),
              );
            await p.goto(
              root +
                (view === "site"
                  ? "/"
                  : view === "design"
                    ? "/design"
                    : "/app#/" + (view === "empty" ? "dashboard" : view)),
            );
            await p.waitForSelector(view === "empty" ? "#example" : "h1");
          }
          await p.evaluate(() => document.fonts.ready);
          await p.waitForTimeout(240);
          await p.screenshot({
            path: dir + "/" + name + ".jpg",
            fullPage: view !== "search",
            quality: 83,
          });
          if (view === "meetings/8")
            for (let a of await p.locator("a[download]").all()) {
              let res = await p.request.get(await a.evaluate((el) => el.href));
              assert.equal(res.status(), 200, name);
            }
          assert.equal(
            await p.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            ),
            0,
            name,
          );
          if (width === 1280 || width === 360) {
            if (!(await p.evaluate(() => Boolean(window.axe))))
              await p.addScriptTag({
                path: require.resolve("axe-core/axe.min.js"),
              });
            const result = await p.evaluate(async () => ({
              landmarks: document.querySelectorAll("nav,main,footer,header")
                .length,
              overflow: document.documentElement.scrollWidth - innerWidth,
              axe: (
                await axe.run({
                  runOnly: [
                    "wcag2a",
                    "wcag2aa",
                    "wcag21a",
                    "wcag21aa",
                    "best-practice",
                  ],
                })
              ).violations.map((v) => [
                v.id,
                v.nodes[0].target,
                v.nodes[0].failureSummary,
              ]),
            }));
            console.log(name, JSON.stringify(result));
            if (result.overflow || result.axe.length) process.exitCode = 1;
          }
          if (["site", "dashboard"].includes(view)) {
            await p.emulateMedia({ reducedMotion: "reduce" });
            await p.reload();
            await p.waitForSelector(view === "empty" ? "#example" : "h1");
            await p.waitForTimeout(350);
            await p.screenshot({
              path: dir + "/" + name + "-reduced.jpg",
              quality: 85,
            });
            await p.keyboard.press("Tab");
            console.log(
              name,
              "reduce",
              await p.evaluate(() => [
                document
                  .getAnimations()
                  .filter((a) => a.playState === "running").length,
                document.activeElement.outerHTML.slice(0, 55),
                getComputedStyle(document.activeElement).outline,
              ]),
            );
            await p.emulateMedia({ reducedMotion: "no-preference" });
          }
        }
        await context.close();
      }
  } finally {
    await b.close();
  }
}
shots().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
