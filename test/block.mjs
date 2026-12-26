const B='https://lahza-20n.pages.dev';
import { readFileSync } from 'node:fs';
const file=readFileSync('/tmp/t3.mp4'), poster=readFileSync('/tmp/t1.jpg');
const j=async(r)=>{const t=await r.text(); try{return JSON.parse(t);}catch{return t;}};
async function signup(h,n){
  const r=await fetch(B+'/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:h,pass:'test1234',name:n})});
  return (r.headers.get('set-cookie')||'').split(';')[0];
}
const post=(c,p,b)=>fetch(B+p,{method:'POST',headers:{'Content-Type':'application/json',cookie:c},body:JSON.stringify(b)}).then(j);
const A='a'+Math.floor(Math.random()*90000+10000), C='c'+Math.floor(Math.random()*90000+10000);
const ca=await signup(A,'أ'), cc=await signup(C,'ج');
const init=await post(ca,'/api/video/init',{size:file.length,d:6,w:720,h:1280});
await fetch(`${B}/api/video/${init.id}/file`,{method:'PUT',headers:{cookie:ca,'Content-Type':'video/mp4'},body:file});
await fetch(`${B}/api/video/${init.id}/poster`,{method:'PUT',headers:{cookie:ca,'Content-Type':'image/jpeg'},body:poster});
const pub=await post(ca,`/api/video/${init.id}/publish`,{caption:'فيديو للحظر #حظر'});
const vid=pub.video.id;
const uidA=(await (await fetch(B+'/api/profile?h='+A,{headers:{cookie:ca}})).json()).user.id;
let f1=await (await fetch(B+'/api/candidates?n=50',{headers:{cookie:cc}})).json();
console.log('before block, sees it:', f1.items.some(v=>v.id===vid));
await post(cc,'/api/block',{uid:uidA,on:true});
let f2=await (await fetch(B+'/api/candidates?n=50',{headers:{cookie:cc}})).json();
console.log('after block, sees it:', f2.items.some(v=>v.id===vid));
await post(cc,'/api/block',{uid:uidA,on:false});
let f3=await (await fetch(B+'/api/candidates?n=50',{headers:{cookie:cc}})).json();
console.log('after unblock, sees it:', f3.items.some(v=>v.id===vid));
const dm=await post(cc,'/api/dm/'+uidA,{text:'hi'});
console.log('dm ok:', !!dm.message);
