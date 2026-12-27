import puppeteer from 'puppeteer-core';
const B='https://lahza-20n.pages.dev';
const UA='Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const lg=await fetch(B+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:'sea2078',pass:'test1234'})});
const ck=(lg.headers.get('set-cookie')||'').split(';')[0]; const [n1,...r1]=ck.split('=');
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio']});
const page=await browser.newPage();
await page.setUserAgent(UA);
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await page.setCookie({name:n1,value:r1.join('='),domain:'lahza-20n.pages.dev',path:'/'});
await page.goto(B,{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2000));
await page.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/سيبها دلوقتي/.test(x.textContent)); if(b) b.click(); });
await new Promise(r=>setTimeout(r,800));
await page.evaluate(()=>{ const b=document.querySelector('#tabbar button[data-go="profile"]'); if(b) b.click(); });
await new Promise(r=>setTimeout(r,2000));
const stats=await page.evaluate(()=>[...document.querySelectorAll('#pStats > div')].map(d=>d.textContent.trim()));
console.log('profile stats:', JSON.stringify(stats));
// افتح متابعون
await page.evaluate(()=>{ const el=[...document.querySelectorAll('#pStats [data-cn]')].find(x=>x.dataset.cn==='followers'); if(el) el.click(); });
await new Promise(r=>setTimeout(r,2200));
const read=async()=>page.evaluate(()=>({title:document.querySelector('#cnTitle')?.textContent, tabs:[...document.querySelectorAll('#cnTabs button')].map(b=>b.textContent.trim()), rows:[...document.querySelectorAll('#cnList .cnRow')].map(r=>({n:r.querySelector('.t1')?.textContent.trim(), h:r.querySelector('.t2')?.textContent.trim(), btn:r.querySelector('.cnBtn')?.textContent.trim()||''}))}));
console.log('followers:', JSON.stringify(await read()));
await page.screenshot({path:'/downloads/lz-97-conns-followers.png'});
for (const [tab,shot] of [['following','lz-98-conns-following'],['friends','lz-99-conns-friends'],['suggested','lz-100-conns-suggested']]) {
  await page.evaluate((tab)=>{ const b=[...document.querySelectorAll('#cnTabs button')].find(x=>x.dataset.t===tab); if(b) b.click(); }, tab);
  await new Promise(r=>setTimeout(r,2200));
  console.log(tab+':', JSON.stringify(await read()));
  await page.screenshot({path:`/downloads/${shot}.png`});
}
// فلتر البحث + فتح بروفايل من صف
await page.evaluate(()=>{ const b=[...document.querySelectorAll('#cnTabs button')].find(x=>x.dataset.t==='followers'); if(b) b.click(); });
await new Promise(r=>setTimeout(r,1800));
await page.type('#cnQ','قهوة',{delay:15});
await new Promise(r=>setTimeout(r,700));
const filtered=await page.evaluate(()=>[...document.querySelectorAll('#cnList .cnRow')].length);
await page.evaluate(()=>{ const row=document.querySelector('#cnList .cnRow'); if(row) row.click(); });
await new Promise(r=>setTimeout(r,2000));
const opened=await page.evaluate(()=>({name:document.querySelector('#pName')?.textContent, handle:document.querySelector('#pHandle')?.textContent, view:'profile'}));
console.log('filter "قهوة" rows:', filtered, '| row tap opened:', JSON.stringify(opened));
await page.screenshot({path:'/downloads/lz-101-conns-open-profile.png'});
await browser.close();
