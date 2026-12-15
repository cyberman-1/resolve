const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1250, height: 830 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://localhost:3000/ResolveV2");
    await p.waitForTimeout(3000);
    await p.screenshot({ path: "review/film-4/studio.jpg" });
    console.log("Studio", await p.title(), errors);
  } finally {
    await b.close();
  }
})();
