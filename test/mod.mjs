const B='https://lahza-20n.pages.dev';
import { readFileSync } from 'node:fs';
const file=readFileSync('/tmp/t3.mp4'), poster=readFileSync('/tmp/t1.jpg');
const j=async(r)=>{const t=await r.text(); try{return JSON.parse(t);}catch{return t;}};
async function signup(h,n){
  const r=await fetch(B+'/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:h,pass:'test1234',name:n})});
  return (r.headers.get('set-cookie')||'').split(';')[0];
}
const post=(c,p,b)=>fetch(B+p,{method:'POST',headers:{'Content-Type':'application/json',cookie:c},body:JSON.stringify(b)}).then(j);
const H='m'+Math.floor(Math.random()*90000+10000);
const ca=await signup(H,'مراجع');
const me=await (await fetch(B+'/api/me',{headers:{cookie:ca}})).json();
console.log('admin flag:', me.admin);
async function upload(cap){
  const init=await post(ca,'/api/video/init',{size:file.length,d:6,w:720,h:1280});
  await fetch(`${B}/api/video/${init.id}/file`,{method:'PUT',headers:{cookie:ca,'Content-Type':'video/mp4'},body:file});
  await fetch(`${B}/api/video/${init.id}/poster`,{method:'PUT',headers:{cookie:ca,'Content-Type':'image/jpeg'},body:poster});
  const t0=Date.now();
  const r=await post(ca,`/api/video/${init.id}/publish`,{caption:cap});
  return {id:init.id, review:r.review, ms:Date.now()-t0};
}
const ok1=await upload('فيديو عادي عن الطبخ #طبخ');
console.log('normal video ->', ok1.review, ok1.ms+'ms');
const bad=await upload('انتحال شخصية وتقليد صوت محمد رمضان وأغنية معروفة #مشهور');
console.log('suspicious video ->', bad.review);
const q=await (await fetch(B+'/api/admin/queue',{headers:{cookie:ca}})).json();
console.log('queue items:', q.items ? q.items.length : q.error);
if(q.items && q.items.length) console.log('first:', q.items[0].verdict, '|', q.items[0].reason, '|', q.items[0].aiReason||'');
const cb=await signup('n'+Math.floor(Math.random()*90000+10000),'عادي');
const q2=await (await fetch(B+'/api/admin/queue',{headers:{cookie:cb}})).json();
console.log('non-admin blocked:', q2.error || 'NO');
