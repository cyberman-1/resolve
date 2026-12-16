const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch();
 try {
  const p=await b.newPage({reducedMotion:'reduce'});
  await p.addInitScript(()=>{
   window.slow=[];
   new PerformanceObserver(list=>slow.push(...list.getEntries().map(e=>Math.round(e.duration)))).observe({type:'longtask'});
  });
  let t=Date.now();
  await p.goto('http://127.0.0.1:8889/app#/meetings/1');
  await p.waitForSelector('#transcript input');
  console.log('open ms',Date.now()-t);
  t=Date.now();
  await p.fill('#transcript input','markerunique');
  await p.waitForSelector('#line-10000 mark.current');
  console.log('search ms',Date.now()-t);
  await p.waitForTimeout(300);
  assert(await p.locator('article p').count()<500);
  await p.fill('#transcript input','Note ');
  await p.press('#transcript input','Shift+Enter');
  await p.waitForSelector('#line-9998 mark.current');
  await p.press('#transcript input','Enter');
  await p.waitForSelector('#line-1 mark.current');
  console.log('wrapped 9998 matches');
  const cdp=await p.context().newCDPSession(p);
  console.log('heap',await cdp.send('Runtime.getHeapUsage'));
  console.log(await p.evaluate(()=>({heap:performance.memory.usedJSHeapSize,slow,lines:document.querySelectorAll('article p').length})));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
