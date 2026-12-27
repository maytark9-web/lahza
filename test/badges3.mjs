import puppeteer from 'puppeteer-core';
const B='https://lahza-20n.pages.dev';
const UA='Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const s=await fetch(B+'/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:'vw'+Math.floor(Math.random()*9000+1000),pass:'test1234',name:'زائر'})});
const sc=(s.headers.get('set-cookie')||'').split(';')[0];
const [n1,...r1]=sc.split('=');
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio']});
const page=await browser.newPage();
await page.setUserAgent(UA);
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await page.setCookie({name:n1,value:r1.join('='),domain:'lahza-20n.pages.dev',path:'/'});
await page.goto(B,{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2000));
await page.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/سيبها دلوقتي/.test(x.textContent)); if(b) b.click(); });
await new Promise(r=>setTimeout(r,900));
let found=null;
for(let i=0;i<8;i++){
  found=await page.evaluate(()=>{const cards=[...document.querySelectorAll('[data-id]')].filter(c=>c.querySelector('.who')); const hit=cards.find(c=>/sea2078/.test(c.querySelector('.who').textContent)); return hit?{id:hit.dataset.id, who:hit.querySelector('.who').textContent.trim(), badge:hit.querySelector('.who .vBadge')?.className||'', av:hit.querySelector('.who .avBadge')?.className||''}:null;});
  if(found) break;
  await page.mouse.move(195,500); await page.mouse.wheel({deltaY:900});
  await new Promise(r=>setTimeout(r,1400));
}
console.log('feed card:', JSON.stringify(found));
await page.screenshot({path:'/downloads/lz-93-feed-badge.png'});
if(found){
  await page.evaluate((id)=>{const c=[...document.querySelectorAll('[data-id]')].find(x=>x.dataset.id===id); if(c) c.querySelector('[data-act="cmt"]').click();}, found.id);
  await new Promise(r=>setTimeout(r,2200));
  const cm=await page.evaluate(()=>[...document.querySelectorAll('.cm')].slice(0,3).map(c=>({t:c.querySelector('.nm')?.textContent.trim(), badge:c.querySelector('.nm .vBadge')?.className||'', av:c.querySelector('.avBadge')?.className||''})));
  console.log('comments:', JSON.stringify(cm));
  await page.screenshot({path:'/downloads/lz-94-comments-badge.png'});
}
await page.goto(B,{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1600));
await page.evaluate(()=>{ const b=document.querySelector('#tabbar button[data-go="discover"]'); if(b) b.click(); });
await new Promise(r=>setTimeout(r,1200));
const chips=await page.evaluate(()=>document.querySelectorAll('.srChip').length);
await page.type('#q','قهوة',{delay:14});
await new Promise(r=>setTimeout(r,2600));
const res=await page.evaluate(()=>({sections:[...document.querySelectorAll('#srBody .srHead, #srBody .srSection h4, #srBody [class*=srH]')].slice(0,4).map(x=>x.textContent.trim()), chips:document.querySelectorAll('.srChip').length, text:(document.querySelector('#srBody')?.textContent||'').slice(0,80)}));
await page.screenshot({path:'/downloads/lz-95-search-clean.png'});
console.log('chips before typing:', chips, '| results:', JSON.stringify(res));
await browser.close();
