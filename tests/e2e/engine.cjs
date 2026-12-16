// Chromium supports clipboard permissions. Other engines exercise the same
// copy handlers against an isolated in-memory clipboard in these tests.
const engine=process.env.RESOLVE_BROWSER || "chromium";
if (!['chromium','webkit','firefox'].includes(engine)) throw Error('Unsupported browser');
const browser=require('playwright')[engine];
async function clipboard(context){
 if(engine==='chromium')return context.grantPermissions(['clipboard-read','clipboard-write']);
 await context.addInitScript(()=>{
   let value="";
   Object.defineProperty(navigator,"clipboard",{value:{
     writeText:async text=>{value=text},
     readText:async()=>value
   }});
 });
}
module.exports={browser,engine,clipboard};
