// فحص متطلبات التعليقات الخمسة: التاريخ، لايك ودسلايك، الاسم والصورة، شارة صاحب الفيديو، والفيديو ظاهر فوق.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const B='https://lahza-20n.pages.dev';
const AVA=fs.readFileSync('/tmp/ava.txt','utf8');
let fail=0;
const ok=(n,c,d='')=>{console.log((c?'PASS  ':'FAIL  ')+n+(d?'  — '+d:'')); if(!c) fail++;};
const j=async(r)=>{const t=await r.text(); try{return JSON.parse(t);}catch{return t;}};
async function signup(h){const r=await fetch(B+'/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:h,pass:'test1234',name:h})}); const ck=(r.headers.get('set-cookie')||'').split(';')[0]; return {ck, body: await j(r)};}
const a=await signup('cmt'+Math.floor(Math.random()*9000+1000));
const b=await signup('cmu'+Math.floor(Math.random()*9000+1000));
// صور شخصية
for(const u of [a,b]) await fetch(B+'/api/avatar',{method:'POST',headers:{cookie:u.ck,'Content-Type':'application/json'},body:JSON.stringify({data:AVA})});
// صاحب الفيديو: a بيرفع فيديو
const file=fs.readFileSync('/tmp/t3.mp4'), poster=fs.readFileSync('/tmp/t1.jpg');
const init=await j(await fetch(B+'/api/video/init',{method:'POST',headers:{cookie:a.ck,'Content-Type':'application/json'},body:JSON.stringify({size:file.length,d:6,w:720,h:1280})}));
await fetch(`${B}/api/video/${init.id}/file`,{method:'PUT',headers:{cookie:a.ck,'Content-Type':'video/mp4'},body:file});
await fetch(`${B}/api/video/${init.id}/poster`,{method:'PUT',headers:{cookie:a.ck,'Content-Type':'image/jpeg'},body:poster});
const pub=await j(await fetch(`${B}/api/video/${init.id}/publish`,{method:'POST',headers:{cookie:a.ck,'Content-Type':'application/json'},body:JSON.stringify({caption:'فيديو فحص التعليقات #فحص'})}));
const vid=pub.video.id;
const c1=await j(await fetch(B+'/api/comment',{method:'POST',headers:{cookie:b.ck,'Content-Type':'application/json'},body:JSON.stringify({id:vid,text:'تعليق للفحص'})}));
const cid=c1.comment.id;
// صاحب الفيديو بيعمل لايك على التعليق
const ownerLike=await j(await fetch(B+'/api/clike',{method:'POST',headers:{cookie:a.ck,'Content-Type':'application/json'},body:JSON.stringify({id:vid,cid,on:true,kind:'like'})}));
ok('صاحب الفيديو يقدر يعمل لايك على تعليق', ownerLike.liked===true, JSON.stringify(ownerLike));
// تعليق تاني ودسلايك عليه
const c2=await j(await fetch(B+'/api/comment',{method:'POST',headers:{cookie:b.ck,'Content-Type':'application/json'},body:JSON.stringify({id:vid,text:'تعليق تاني'})}));
const dis=await j(await fetch(B+'/api/clike',{method:'POST',headers:{cookie:a.ck,'Content-Type':'application/json'},body:JSON.stringify({id:vid,cid:c2.comment.id,on:true,kind:'dislike'})}));
ok('الدسلايك بيتحفظ', dis.dislikes===1 && dis.kind==='dl', JSON.stringify(dis));
const list=await j(await fetch(B+'/api/comments?id='+vid,{headers:{cookie:b.ck}}));
const first=list.items.find(x=>x.id===cid);
ok('التعليق بيرجّع صورة الكاتب', !!first.av && first.av.startsWith('data:image/'), (first.av||'').slice(0,22));
ok('التعليق بيرجّع وقت', typeof first.c==='number' && first.c>0, String(first.c));
ok('اللايك فيه uid صاحب الفيديو', (first.lk||[]).includes(a.body.user.id), JSON.stringify(first.lk));

// ---- المتصفح ----
const br=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--mute-audio']});
const ctx=await br.createBrowserContext(); const p=await ctx.newPage();
await p.setUserAgent('Mozilla/5.0 (Linux; Android 13) Chrome/131 Mobile Safari/537.36');
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setCacheEnabled(false);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await p.goto(B,{waitUntil:'networkidle2'});
await p.waitForSelector('#auth:not([hidden])',{timeout:15000});
await p.type('#aHandle',b.body.user.handle); await p.type('#aPass','test1234');
await p.click('#aGo'); await sleep(3200);
await p.evaluate(()=>{const s2=document.querySelector('#intSheet'); if(s2) s2.querySelector('#intSkip').click();});
await sleep(900);
await p.evaluate((id)=>{const el=[...document.querySelectorAll('.item')].find(x=>x.dataset.id===id); el.querySelector('[data-act="cmt"]').click();}, vid);
await sleep(1600);
const ui=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('#cmList .cm')];
  const r=rows.find(x=>x.querySelector('.cmBadge'))||rows[0];
  const sheet=document.querySelector('#comments .sheet').getBoundingClientRect();
  const item=document.querySelector('.item video').getBoundingClientRect();
  return {
    rows:rows.length,
    when:rows[0]?.querySelector('.when')?.textContent||'',
    hasDislike:!!rows[0]?.querySelector('[data-cdis]'),
    hasLike:!!rows[0]?.querySelector('[data-clike]'),
    hasPhoto:!!rows[0]?.querySelector('img.cmFace'),
    badge:!!rows.find(x=>x.querySelector('.cmBadge')),
    sheetTop:Math.round(sheet.top), itemBottom:Math.round(item.bottom), vh:innerHeight,
  };
});
ok('التاريخ ظاهر تحت التعليق', ui.when.length>0, ui.when);
ok('لايك ودسلايك موجودين', ui.hasLike&&ui.hasDislike);
ok('صورة الكاتب ظاهرة', ui.hasPhoto);
ok('شارة صاحب الفيديو ظاهرة', ui.badge);
ok('الفيديو ظاهر فوق الشيت', ui.sheetTop>120 && ui.itemBottom>=ui.vh-2, JSON.stringify({top:ui.sheetTop,vh:ui.vh}));
await p.screenshot({path:'/downloads/lz-70-comments5.png'});
// الفيديو بيتوقف باللمس فوق الشيت
await p.evaluate((id)=>document.querySelector('.item[data-id="'+id+'"]').scrollIntoView({block:'start'}), vid);
await sleep(900);
console.log('at point:', await p.evaluate(()=>{const e=document.elementFromPoint(195,300); const it=e&&e.closest('.item'); return {tag:e&&e.tagName, item:it&&it.dataset.id};}));
const wasPaused=await p.evaluate((id)=>document.querySelector('.item[data-id="'+id+'"] video').paused, vid);
await p.mouse.click(195,300);
await sleep(600);
const nowPaused=await p.evaluate((id)=>document.querySelector('.item[data-id="'+id+'"] video').paused, vid);
ok('لمسة على الفيديو وهو مفتوح بتوقفه/تشغله', nowPaused!==wasPaused, JSON.stringify({wasPaused,nowPaused}));
await p.screenshot({path:'/downloads/lz-71-comments-paused.png'});
await br.close();
console.log(JSON.stringify({vid, owner:a.body.user.handle, commenter:b.body.user.handle}));
console.log(fail?`\n${fail} فشل`:'\nكله نجح');
process.exit(fail?1:0);
