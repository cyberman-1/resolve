const { chromium } = require('playwright'), assert=require('node:assert/strict');
(async()=>{
 const root='http://127.0.0.1:8712', b=await chromium.launch();
 try {
   const c=await b.newContext({reducedMotion:'reduce'}), r=c.request, api=root+'/api/meetings/';
   assert.equal((await (await r.get(root+'/api/ai/status')).json()).database,'/tmp/resolve-v3.db');
   const m=await (await r.post(api+'sample')).json();
   try {
     const [a,d]=await Promise.all([c.newPage(),c.newPage()]);
     for(const p of [a,d]) {
       p.setDefaultTimeout(8000);
       await p.goto(root+'/app#/meetings/'+m.id);
       await p.click('#d0 [data-edit]');
       await p.fill('#review input[name=title]',p===a?'First tab':'Second tab');
     }
     await a.click('#review .primary');
     await a.waitForSelector('#review',{state:'hidden'});
     await d.click('#review .primary');
     await d.waitForSelector('#review [role=alert]:text("Reload")');
     assert.equal((await (await r.get(api+m.id)).json()).summary.key_decisions[0],'First tab');
     console.log('Conflict visible, first edit preserved');
   } finally { await r.delete(api+m.id) }
 } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
