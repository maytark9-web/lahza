import puppeteer from 'puppeteer-core';
const B='https://lahza-20n.pages.dev';
const UA='Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const r=await fetch(B+'/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:'vw'+Math.floor(Math.random()*9000+1000),pass:'test1234',name:'زائر'})});
const cookie=(r.headers.get('set-cookie')||'').split(';')[0];
const [cn,...rest]=cookie.split('='); const cv=rest.join('=');
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio']});
const page=await browser.newPage();
await page.setUserAgent(UA);
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await page.setCookie({name:cn,value:cv,domain:'lahza-20n.pages.dev',path:'/'});
await page.goto(B,{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1500));
// اقفل شيت الاهتمامات لو ظهر
await page.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/سيبها دلوقتي/.test(x.textContent)); if(b) b.click(); });
await new Promise(r=>setTimeout(r,600));
for (const h of ['plus','sea2078','prb2632']){
  await page.evaluate(()=>{ const b=document.querySelector('#tabbar button[data-go="discover"]'); if(b) b.click(); });
  await new Promise(r=>setTimeout(r,700));
  await page.evaluate(()=>{ const q=document.querySelector('#q'); if(q){ q.value=''; q.focus(); } });
  await page.type('#q','@'+h,{delay:10});
  try{ await page.waitForFunction((h)=>{const b=document.querySelector('#srBody button[data-h]'); return b && b.dataset.h===h;},{timeout:9000},h); }catch(e){ console.log('wait fail',h); }
  await page.screenshot({path:`/downloads/lz-92-search-${h}.png`});
  await page.evaluate(()=>{ const b=document.querySelector('#srBody button[data-h]'); if(b) b.click(); });
  await new Promise(r=>setTimeout(r,2000));
  const info=await page.evaluate(()=>{const nb=document.querySelector('#pName .vBadge'), ab=document.querySelector('#pAvatar .avBadge'); const r=ab?ab.getBoundingClientRect():null; const a=document.querySelector('#pAvatar').getBoundingClientRect(); return {name:document.querySelector('#pName')?.textContent, badge:nb?nb.className:null, corner:r?{dx:Math.round(r.left-a.left),dy:Math.round(r.top-a.top)}:null, followers:document.querySelectorAll('#pStats b')[1]?.textContent};});
  await page.screenshot({path:`/downloads/lz-91-badge-${h}.png`});
  console.log(h,'|',JSON.stringify(info));
}
await browser.close();
