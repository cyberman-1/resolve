const {chromium}=require('playwright'),assert=require('node:assert/strict');
const root='http://127.0.0.1:8712';
(async()=>{
 const b=await chromium.launch();
 try{
   const p=await b.newPage({bypassCSP:true,reducedMotion:'reduce',viewport:{width:1280,height:900}});
   const a11y=async label=>{
     await p.waitForTimeout(300);
     if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
     const v=await p.evaluate(async()=> (await axe.run({runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']})).violations.map(x=>[x.id,x.nodes[0].target]));
     console.log('axe',label,JSON.stringify(v));
     if(v.length)process.exitCode=1;
   };
   await p.goto(root);
   await p.click('#phrase');
   await a11y('source');
   await p.click('#run');
   await a11y('sample');
   await p.keyboard.press('?');
   await a11y('landing-help');
   await p.keyboard.press('Escape');
   await p.goto(root+'/app#/upload');
   await p.click('#sample');
   await a11y('paste');
   await p.goto(root+'/app#/meetings/8');
   for(const [selector,label] of [['#d0 [data-edit]','decision'],['#tasks [data-edit]','action'],['#more','options']]){
     await p.locator(selector).first().click();
     await a11y(label);
     await p.keyboard.press('Escape');
   }
   await p.keyboard.press('?');
   await a11y('help');
   await p.keyboard.press('Escape');
   await p.emulateMedia({media:'print'});
   assert(await p.locator('#transcript').isHidden() && await p.locator('#results').isVisible());
   console.log('print brief pass');
   await p.emulateMedia({media:'screen',forcedColors:'active'});
   for(const route of ['/','/app','/app#/upload','/app#/meetings/8','/app#/settings']){
     await p.goto(root+route);
     await p.reload();
     await p.waitForSelector('h1');
     await p.waitForTimeout(300);
     await p.keyboard.press('Tab');
     console.log(route,'forced colors tab',await p.evaluate(()=>[document.activeElement.tagName,getComputedStyle(document.activeElement).outline]));
     await p.evaluate(()=>document.documentElement.style.zoom=2);
     const check=async mode=>{
       const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
       console.log(route,mode,overflow);
       if(overflow>1){
         console.log(await p.evaluate(()=>[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,12).map(el=>[el.tagName,el.id,el.className.toString(),el.getBoundingClientRect().right])));
         process.exitCode=1;
       }
     };
     await check('zoom');
     await p.evaluate(()=>{
       document.documentElement.style.zoom='';
       const sizes=[...document.querySelectorAll("body,body *")].filter(el=>el instanceof HTMLElement).map(el=>[el,parseFloat(getComputedStyle(el).fontSize)]);
       for(const [el,size] of sizes)el.style.fontSize=(2*size)+'px';
     });
     await check('double-text');
   }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
