import puppeteer from 'puppeteer-core';
const B='https://lahza-20n.pages.dev';
const UA='Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const j=async r=>{const t=await r.text();try{return JSON.parse(t)}catch{return t}};
// صاحب فيديو موثّق: sea2078 (أزرق) — ندخل بحسابه ونعلّق على فيديو
const lg=await fetch(B+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:'sea2078',pass:'test1234'})});
const L=await j(lg); const ck=(lg.headers.get('set-cookie')||'').split(';')[0];
console.log('login sea2078:', lg.status, L.user?L.user.handle:JSON.stringify(L).slice(0,60));
const prof=await j(await fetch(B+'/api/profile?h=sea2078',{headers:{cookie:ck}}));
const vid=(prof.videos||[])[0];
console.log('sea2078 video:', vid&&vid.id, 'ab:', vid&&vid.ab);
if(vid){
  const c=await j(await fetch(B+'/api/comment',{method:'POST',headers:{cookie:ck,'Content-Type':'application/json'},body:JSON.stringify({id:vid.id,text:'درس جميل، شكرًا!'})}));
  console.log('comment as sea2078:', c.error||'ok');
}
// مشاهِد
const s=await fetch(B+'/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:'vw'+Math.floor(Math.random()*9000+1000),pass:'test1234',name:'زائر'})});
const sc=(s.headers.get('set-cookie')||'').split(';')[0];
const [n1,...r1]=sc.split('=');
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio']});
const page=await browser.newPage();
await page.setUserAgent(UA);
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await page.setCookie({name:n1,value:r1.join('='),domain:'lahza-20n.pages.dev',path:'/'});
await page.goto(B+'/v/'+vid.id,{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2000));
await page.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/سيبها دلوقتي/.test(x.textContent)); if(b) b.click(); });
await new Promise(r=>setTimeout(r,800));
const who=await page.evaluate(()=>{const w=document.querySelector('.who'); return w?{text:w.textContent.trim(), badge:w.querySelector('.vBadge')?.className||'', av:w.querySelector('.avBadge')?.className||''}:null;});
console.log('feed who:', JSON.stringify(who));
await page.screenshot({path:'/downloads/lz-93-feed-badge.png'});
// افتح التعليقات
await page.evaluate(()=>{ const b=document.querySelector('[data-act="cmt"],[aria-label*="تعليق"]'); if(b) b.click(); });
await new Promise(r=>setTimeout(r,2000));
const cm=await page.evaluate(()=>[...document.querySelectorAll('.cm')].slice(0,3).map(c=>({t:c.querySelector('.nm')?.textContent.trim(), badge:c.querySelector('.nm .vBadge')?.className||'', av:c.querySelector('.avBadge')?.className||''})));
console.log('comments:', JSON.stringify(cm));
await page.screenshot({path:'/downloads/lz-94-comments-badge.png'});
// شاشة البحث بدون شرائح
await page.goto(B,{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1200));
await page.evaluate(()=>{ const b=document.querySelector('#tabbar button[data-go="discover"]'); if(b) b.click(); });
await new Promise(r=>setTimeout(r,1200));
const chips=await page.evaluate(()=>document.querySelectorAll('#trendRow, .srChips, .srTrend').length);
await page.type('#q','قهوة',{delay:10});
await new Promise(r=>setTimeout(r,1800));
const above=await page.evaluate(()=>{const body=document.querySelector('#srBody'); const first=body?body.querySelector('*'):null; return {firstTag:first?first.className||first.tagName:null, chips:document.querySelectorAll('.srChip').length};});
await page.screenshot({path:'/downloads/lz-95-search-clean.png'});
console.log('chips elements:', chips, '| above results:', JSON.stringify(above));
await browser.close();
