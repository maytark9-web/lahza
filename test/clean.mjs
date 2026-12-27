import puppeteer from 'puppeteer-core';
const B='https://lahza-20n.pages.dev';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--mute-audio']});
const p=await b.newPage();
await p.setUserAgent('Mozilla/5.0 (Linux; Android 13) Chrome/131 Mobile Safari/537.36');
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const t0=Date.now();
await p.goto(B,{waitUntil:'networkidle2'});
console.log('load ms', Date.now()-t0);
await p.screenshot({path:'/downloads/lz-12-auth-final.png'});
await p.click('#authSeg button[data-mode="up"]');
await p.type('#aHandle','demo'+Math.floor(Math.random()*900+100));
await p.type('#aName','تجربة');
await p.type('#aPass','test1234');
await p.click('#aGo');
await p.waitForSelector('#feedMsg:not([hidden])',{timeout:15000}).catch(()=>{});
const msg = await p.$eval('#feedMsg', e=>e.textContent).catch(()=>'');
console.log('empty state:', msg.replace(/\s+/g,' ').trim());
await p.screenshot({path:'/downloads/lz-13-empty-feed.png'});
const perf = await p.evaluate(()=>{
  const n=performance.getEntriesByType('navigation')[0]||{};
  const r=performance.getEntriesByType('resource').filter(x=>x.name.startsWith(location.origin));
  return {dom:Math.round(n.domContentLoadedEventEnd||0), total:Math.round(n.loadEventEnd||0), files:r.length,
    kb:Math.round(r.reduce((s,x)=>s+(x.transferSize||0),0)/1024)};
});
console.log('perf', JSON.stringify(perf));
await b.close();
