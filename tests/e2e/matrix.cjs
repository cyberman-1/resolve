// Run only against the seeded development server. No user archive.
const pw=require('playwright'),assert=require('node:assert/strict');
const root='http://127.0.0.1:8712';
async function exercise(browser,engine,width,colorScheme){
 const context=await browser.newContext({viewport:{width,height:900},colorScheme,reducedMotion:'reduce'});
 const p=await context.newPage(), errors=[];
 p.setDefaultTimeout(7000);
 p.on('pageerror',e=>errors.push(e.message));
 const check=async(label)=>{
   await p.evaluate(()=>document.fonts.ready);
   await p.waitForTimeout(80);
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert(overflow<=1,label+' overflow '+overflow);
 };
 try{
   assert.equal((await (await context.request.get(root+'/api/ai/status')).json()).database,'/tmp/resolve-v3.db');
   await p.goto(root);
   await p.waitForSelector('#reveal');
   await check('home');
   await p.focus('#reveal');
   await p.keyboard.press('End');
   assert(+await p.inputValue('#reveal')>0);
   await p.keyboard.press('Home');
   assert.equal(+await p.inputValue('#reveal'),0);
   await p.keyboard.press('?');
   await p.waitForSelector('dialog[open]');
   await p.keyboard.press('Escape');
   await p.click('#run');
   await p.waitForSelector('#progress:text("Tracker complete")');
   assert.equal(await p.locator('#entries .entry').count(),4);
   await p.goto(root+'/app');
   await p.waitForSelector('h1');
   await check('dashboard');
   await p.keyboard.press('Meta+k');
   await p.fill('dialog input','Launch');
   await p.waitForSelector('#matches a mark:text-is("Launch")');
   await p.keyboard.press('Escape');
   for(const route of ['upload','meetings','settings','analyze','meetings/8']){
     await p.goto(root+'/app#/'+route);
     await p.waitForTimeout(200);
     await p.waitForSelector('h1');
     await check(route);
   }
   await p.click('#d0 [data-line]');
   await p.waitForSelector('#line-3.evidence');
   if(width<=980)await p.click('#toggle');
   await p.click('#d0 [data-edit]');
   await p.waitForSelector('#review');
   await p.keyboard.press('Escape');
   assert.deepEqual(errors,[]);
   console.log('PASS',engine,width,colorScheme);
 }finally{await context.close()}
}
(async()=>{
 for(const engine of process.argv.slice(2).length?process.argv.slice(2):['chromium','firefox','webkit']){
   const b=await pw[engine].launch();
   try{
     for(const width of [360,768,1280,1920])for(const theme of ['light','dark']){
       try{await exercise(b,engine,width,theme)}
       catch(e){console.error('FAIL',engine,width,theme,e.message.slice(0,500));process.exitCode=1}
     }
   }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
