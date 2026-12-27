import puppeteer from 'puppeteer-core';
const B='https://lahza-20n.pages.dev';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for (const [lang,out] of [['ar','/downloads/lz-50-auth.png'],['en','/downloads/lz-53-auth-en.png']]){
  const c=await b.createBrowserContext(); const p=await c.newPage();
  await p.setUserAgent('Mozilla/5.0 (Linux; Android 13) Chrome/131 Mobile Safari/537.36');
  await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await p.setCacheEnabled(false); await p.goto(B,{waitUntil:'networkidle2'});
  await p.waitForSelector('#auth:not([hidden])',{timeout:15000});
  if(lang==='en'){ await p.click('#langBtn2'); await sleep(500); }
  await p.screenshot({path:out});
  console.log(lang, await p.evaluate(()=>({dir:document.documentElement.dir,title:document.title})));
}
await b.close();
