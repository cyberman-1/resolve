const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const root = "http://127.0.0.1:8712";
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    assert.equal((await (await page.request.get(root + "/api/ai/status")).json()).database, "/tmp/resolve-v3.db");
    await page.goto(root + "/app");
    await page.waitForSelector("#tasks");
    const aborted = await page.evaluate(async () => {
      const requests = [];
      for (let i=0; i<60; i++) {
        const controller = new AbortController();
        requests.push(fetch("/assets/img/mark.svg", {signal:controller.signal})
          .then(r=>r.text()).then(()=>false,e=>e.name==="AbortError"));
        if (i%2===0) setTimeout(()=>controller.abort(),1);
        location.hash=["/meetings/8","/settings","/dashboard","/meetings","/upload"][i%5];
        await new Promise(resolve=>setTimeout(resolve,10));
      }
      location.hash="/meetings/8";
      return (await Promise.all(requests)).filter(Boolean).length;
    });
    await page.waitForSelector('[data-meeting="8"]');
    await page.waitForTimeout(500);
    assert(aborted>0);
    assert.deepEqual(errors,[]);
    console.log("60 navigations, aborted",aborted,"settled",page.url(),"errors",errors);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
