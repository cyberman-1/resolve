const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch(),root='http://127.0.0.1:8889';
 try {
   const p=await b.newPage({reducedMotion:'reduce'});
   p.setDefaultTimeout(8000);
   const api=p.request;
   assert((await (await api.get(root+'/api/ai/status')).json()).database.endsWith('/scale.db'));
   p.on('pageerror',e=>{console.error(e);process.exitCode=1});
   await p.goto(root+'/app#/settings');
   await p.click('#fire');
   await p.waitForSelector('#toast:text("Test delivered")');
   await p.waitForSelector('li:text("HTTP 204")');
   console.log('test fire',await p.locator('main ol').last().innerText());
   const attack='<img src=x onerror=alert(1)>';
   const m=await (await api.post(root+'/api/meetings/sample')).json();
   const url=root+'/api/meetings/'+m.id;
   await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.recap=s}}));
   await p.route('**/api/meetings/'+m.id,async route=>{
     const bad=attack+'\r\nBcc: injected';
     m.title=m.participants=m.transcript=m.summary.summary_text=m.summary.key_decisions[0]=bad;
     m.action_items[0].title=m.action_items[0].assignee=bad;
     m.notes.risks=m.notes.questions=[bad];
     await route.fulfill({json:m});
   });
   try{
     await p.goto(root+'/app#/meetings/'+m.id);
     await p.reload();
     await p.waitForSelector('#d0');
     const safe=async()=>assert.equal(await p.locator('img[src="x"],[onerror]').count(),0);
     await safe();
     await p.emulateMedia({media:'print'});
     await safe();
     await p.emulateMedia({media:'screen'});
     await p.click('#more');
     await p.click('#recap');
     assert(!/\nBcc:/.test(await p.evaluate(()=>window.recap)));
     await p.evaluate(async text=>(await import('/js/api.js')).toast(text),attack);
     await safe();
     await p.keyboard.press('Meta+k');
     await p.fill('dialog input',attack);
     await p.waitForTimeout(350);
     await safe();
     console.log('hostile fields, print, recap, toast and palette query inert');
   }finally{await api.delete(url)}
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
