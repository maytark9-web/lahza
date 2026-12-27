import puppeteer from 'puppeteer-core';
const B='https://lahza-20n.pages.dev';
const UA='Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const s=await fetch(B+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:'sea2078',pass:'test1234'})});
const sc=(s.headers.get('set-cookie')||'').split(';')[0]; const [n1,...r1]=sc.split('=');
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
const page=await browser.newPage();
await page.setUserAgent(UA);
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await page.setCookie({name:n1,value:r1.join('='),domain:'lahza-20n.pages.dev',path:'/'});
await page.goto(B,{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2200));
const who=await page.evaluate(()=>{const w=document.querySelector('.who'); return w?w.textContent.trim():null;});
console.log('feed who text:', who, '| signup ok:', !!sc);
if(who){ await page.screenshot({path:'/downloads/lz-105-feed-handle.png'}); }
await browser.close();
