import puppeteer from 'puppeteer-core';
const B='https://lahza-20n.pages.dev';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required','--mute-audio']});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0; const check=(n,ok,x='')=>{console.log(`${ok?'PASS':'FAIL'}  ${n}${x?'  — '+x:''}`); if(!ok) fails++;};
const ctx=await b.createBrowserContext(); const p=await ctx.newPage();
p.on('dialog', d=>d.accept());
p.on('response', r=>{ if(r.status()>=400) console.log('HTTP', r.status(), r.url()); });
await p.setUserAgent('Mozilla/5.0 (Linux; Android 13) Chrome/131 Mobile Safari/537.36');
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(B,{waitUntil:'networkidle2'});
await p.waitForSelector('#auth:not([hidden])',{timeout:15000});
await p.click('#authSeg button[data-mode="up"]');
await p.type('#aHandle','law'+Math.floor(Math.random()*9000+1000));
await p.type('#aName','قانون');
await p.type('#aPass','test1234');
await p.click('#aGo'); await sleep(2200);
// upload notice
await p.evaluate(()=>document.querySelector('#tabbar .plus').click());
await sleep(600);
const notice=await p.$eval('#cNotice',e=>e.textContent).catch(()=>'');
check('سطر الأغاني ظاهر في صفحة الرفع', notice.includes('أغاني الذكاء')&&notice.includes('ممنوع'), notice.slice(0,80));
await p.screenshot({path:'/downloads/lz-26-upload-notice.png'});
await p.evaluate(()=>document.querySelector('#cTerms').click());
await sleep(900);
const terms=await p.evaluate(()=>({t:document.querySelector('#docTitle').textContent, b:document.querySelector('#docBody').textContent}));
check('صفحة الشروط بتفتح من الرفع', terms.t.includes('شروط')&&terms.b.includes('الذكاء الاصطناعي'), terms.t);
check('الشروط فيها قاعدة الأغاني', terms.b.includes('تقليد صوت مغني')&&terms.b.includes('أغنية معروفة'));
await p.screenshot({path:'/downloads/lz-27-terms.png'});
// footer from profile
await p.evaluate(()=>document.querySelector('#docBack').click()); await sleep(600);
await p.evaluate(()=>document.querySelector('#cClose').click()); await sleep(400);
await p.evaluate(()=>document.querySelector('#tabbar button[data-go="profile"]').click()); await sleep(1500);
const foot=await p.$$eval('.foot button',els=>els.map(e=>e.textContent));
check('الفوتر فيه اللينكات', foot.length===2, foot.join(' | '));
await p.evaluate(()=>document.querySelector('.foot button[data-doc="privacy"]').click()); await sleep(900);
const priv=await p.evaluate(()=>({t:document.querySelector('#docTitle').textContent,b:document.querySelector('#docBody').textContent}));
check('سياسة الخصوصية بتفتح من الفوتر', priv.t.includes('الخصوصية')&&priv.b.includes('الباسورد'), priv.t);
await p.screenshot({path:'/downloads/lz-28-privacy.png'});
// delete account
await p.evaluate(()=>document.querySelector('#docBack').click()); await sleep(800);
await p.evaluate(()=>{const x=[...document.querySelectorAll('#pActions button')].find(b2=>b2.textContent.includes('حذف')); if(x) x.click();});
await sleep(3000);
const after=await p.evaluate(()=>({auth:!document.querySelector('#auth').hidden, main:!document.querySelector('#main').hidden}));
check('حذف الحساب رجّع لشاشة الدخول', after.auth && !after.main, JSON.stringify(after));
console.log(fails?`\n${fails} فشل`:'\nكله نجح');
await b.close();
process.exit(fails?1:0);
