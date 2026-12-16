// Local disposable seed only. Run with RESOLVE_LIVE=1 for a real cancellation.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { browser, engine } = require("./engine.cjs");
const origin = "http://127.0.0.1:8712";
const directory = "review/logs/4b";
const output = (label, width) => directory + "/" + engine + "-" + label + "-" + width + ".png";

async function inspect(page, width) {
  const marker = "<img src=x onerror=alert(1)>";
  let cancelled = false;
  const job = {
    meeting_id: 8, state: "running", stage: "Analyst", progress: "2 of 4",
    completed: 5, total: 12,
    previews: [
      {stage: "Reader", number: 4, text: "Nina, Sam and Leo discussed the invitation list."},
      {stage: "Analyst", number: 1, text: "The team plans a small beta. Sam will send the invitations."},
    ],
  };
  await page.route("**/api/ai/jobs", route => route.fulfill({json:[job]}));
  await page.route("**/api/ai/jobs/8", route => {
    assert.equal(route.request().method(), "DELETE");
    cancelled = true;
    Object.assign(job, {state:"failed", error:"Analysis cancelled. Retry when ready.", previews:[]});
    return route.fulfill({status:202, json:{message:job.error}});
  });
  await page.goto(origin + "/app#/analyze/8");
  await page.waitForSelector('#draft progress[value="5"][max="12"]');
  assert.equal(await page.locator("#excerpts li").count(), 2);
  await page.screenshot({path:output("draft",width),fullPage:true});
  job.completed++;
  job.progress = "3 of 4";
  job.previews.push({stage:"Analyst", number:2, text:marker});
  await page.waitForSelector('#draft progress[value="6"]');
  assert.match(await page.innerText("#excerpts li:first-child"), /Part 2/);
  assert.equal(await page.locator("#draft img").count(), 0);
  assert.ok((await page.innerText("#draft")).includes(marker));
  await page.reload();
  await page.waitForSelector('#draft progress[value="6"]');
  await page.locator("#cancel-analysis").press("Enter");
  await page.waitForSelector('#analysis-note [role=status]:has-text("Analysis cancelled")');
  assert.ok(cancelled);
  assert.ok(await page.locator("#draft").isHidden());
  assert.ok(await page.locator("#run").isEnabled());
  assert.equal(await page.locator("#excerpts li").count(), 0);

  const data = await (await page.request.get(origin + "/api/meetings/8")).json();
  const refs = data.notes.refs;
  const action = data.action_items[0];
  refs.d0 = {line:3, quote:data.transcript.split("\n")[2], verified:false, reasons:[]};
  refs["a" + action.id] = {line:4, quote:data.transcript.split("\n")[3], verified:false, reasons:["Conflicting speaker"]};
  data.notes.unsupported = [{kind:"action", title:"Increase the limit to 500", reasons:["No matching commitment"]}];
  await page.route("**/api/meetings/8", route => route.fulfill({json:data}));
  await page.goto(origin + "/app#/meetings/8");
  await page.waitForSelector("#unsupported");
  assert.equal(await page.locator("#d0 .flag,#d0 .proof-mark").count(), 0);
  assert.ok(await page.isVisible("#d0 [data-line]"));
  assert.match(await page.innerText("#a" + action.id + " .flag"), /Conflicting speaker/);
  assert.doesNotMatch(await page.innerText("#tasks"), /500/);
  assert.match(await page.innerText("#unsupported"), /Increase the limit/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({path:output("unsupported",width),fullPage:true});
  data.notes.unsupported[0].title = marker;
  await page.reload();
  await page.waitForSelector("#unsupported");
  assert.equal(await page.locator("#unsupported img").count(), 0);
  assert.ok((await page.innerText("#unsupported")).includes(marker));
  console.log(engine, width, "draft, progress, reload, keyboard cancel, review reasons, unsupported and escaping passed");
}

async function live(page) {
  const api = origin + "/api/";
  const sample = await (await page.request.post(api + "meetings/sample")).json();
  const id = sample.id;
  try {
    await page.goto(origin + "/app#/analyze/" + id);
    await page.click("#run");
    await page.waitForSelector("#excerpts li", {timeout:180000});
    console.log("live partial", await page.innerText("#completed"), await page.innerText("#excerpts"));
    const start = Date.now();
    await page.click("#cancel-analysis");
    await page.waitForSelector('#analysis-note [role=status]:has-text("Analysis cancelled")', {timeout:190000});
    console.log("live cancellation observed ms", Date.now()-start);
    assert.deepEqual(await (await page.request.get(api+"meetings/"+id)).json(), sample);
    console.log("saved report unchanged");
  } finally {
    const response = await page.request.delete(api + "meetings/" + id);
    assert.ok(response.ok());
  }
}

(async () => {
  fs.mkdirSync(directory, {recursive:true});
  const b = await browser.launch();
  try {
    for (const width of [390,1280]) {
      const page=await b.newPage({viewport:{width, height:900}, colorScheme:width===390?"dark":"light", reducedMotion:"reduce"});
      assert.equal((await (await page.request.get(origin+"/api/ai/status")).json()).database, "/tmp/resolve-v3.db");
      const errors=[];
      page.on("pageerror",err=>errors.push(err.message));
      if (process.env.RESOLVE_LIVE) {
        await live(page);
        assert.deepEqual(errors,[]);
        break;
      }
      await inspect(page,width);
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally {
    await b.close();
  }
})().catch(err=>{console.error(err);process.exitCode=1});
