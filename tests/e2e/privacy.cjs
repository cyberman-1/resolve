const {chromium} = require('playwright'), assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch();
  try {
    const p=await b.newPage(), origin='http://127.0.0.1:8712';
    const unexpected=[];
    p.on('request',r=>{if(new URL(r.url()).origin!==origin)unexpected.push(r.url())});
    for (const route of ['/','/app#/meetings/8']) {
      const res=await p.goto(origin+route);
      await p.waitForSelector('h1');
      if(route==='/'){
        // Sample the stamp transition itself. A settled screenshot missed
        // a muted intermediate label that axe caught on a slower run.
        const opacity=await p.locator('.imprint').evaluate(el=>{
          const animation=el.getAnimations().find(a=>a.animationName==='impression');
          if(!animation) return null;
          const {delay,duration}=animation.effect.getTiming();
          animation.pause();
          animation.currentTime=delay+duration*.12;
          return getComputedStyle(el).opacity;
        });
        assert.equal(opacity,'1');
        console.log('stamp opacity',opacity);
      }
      console.log(route,res.headers()['content-security-policy']);
      const blocked=await p.evaluate(async()=>{
        const events=[];
        document.addEventListener('securitypolicyviolation',e=>events.push(e.effectiveDirective));
        const script=document.createElement('script');
        script.textContent='window.untrusted=true';
        document.head.append(script);
        await new Promise(r=>setTimeout(r,150));
        return !window.untrusted && events.includes('script-src-elem');
      });
      assert(blocked);
      console.log('inline blocked',blocked);
    }
    console.log('unexpected',unexpected);
    assert.deepEqual(unexpected,[]);
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
