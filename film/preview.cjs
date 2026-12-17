const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    });
    page.on("pageerror", (e) => console.error(e.message));
    await page.goto("http://localhost:3185/" + process.argv[2]);
    await page.waitForTimeout(2400);
    console.log(
      await page.title(),
      (await page.locator("body").innerText()).slice(0, 220),
    );
    await page.screenshot({
      path: "review/logs/film/studio-" + process.argv[2] + ".jpg",
    });
  } finally {
    await browser.close();
  }
})();
