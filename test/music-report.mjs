import puppeteer from 'puppeteer-core';
const B='https://lahza-20n.pages.dev';
const UA='Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const lg=await fetch(B+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:'sea2078',pass:'test1234'})});
const ck=(lg.headers.get('set-cookie')||'').split(';')[0]; const [n1,...r1]=ck.split('=');
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage();
await page.setUserAgent(UA);
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await page.setCookie({name:n1,value:r1.join('='),domain:'lahza-20n.pages.dev',path:'/'});
await page.goto(B,{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2200));
await page.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/سيبها دلوقتي/.test(x.textContent)); if(b) b.click(); });
await new Promise(r=>setTimeout(r,600));
// open the ... menu on the first video
const opened=await page.evaluate(()=>{
  const more=document.querySelector('[data-x="more"], #moreBtn, [data-act="more"]');
  if(more){more.click();return 'more';}
  const cands=[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='⋯'||b.textContent.trim()==='...');
  if(cands[0]){cands[0].click();return 'dots';}
  return 'none';
});
await new Promise(r=>setTimeout(r,800));
const rep=await page.evaluate(()=>{
  const r=document.querySelector('[data-x="report"]');
  if(!r) return 'no-report-el';
  r.click(); return 'clicked';
});
await new Promise(r=>setTimeout(r,700));
const sheet=await page.evaluate(()=>{ const s=document.querySelector('#repSheet'); return s?{visible:!!s.offsetParent, text:s.innerText.trim().slice(0,300), buttons:[...s.querySelectorAll('[data-why]')].map(b=>b.dataset.why)}:null; });
console.log(JSON.stringify({opened,rep,sheet},null,1));
await page.screenshot({path:'/downloads/lz-110-report-sheet.png'});
await browser.close();
