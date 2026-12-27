// فحص التعليقات: رد على تعليق + إعجاب بتعليق.
const B='https://lahza-20n.pages.dev';
let fail=0;
const ok=(n,c,d='')=>{console.log((c?'PASS  ':'FAIL  ')+n+(d?'  — '+d:'')); if(!c) fail++;};
async function login(h,p){const r=await fetch(B+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handle:h,pass:p})}); return (r.headers.get('set-cookie')||'').split(';')[0];}
const a=await login('hema','test1234'), b=await login('sara','test1234');
const feed=await (await fetch(B+'/api/candidates?n=20',{headers:{cookie:a}})).json();
const vid=(feed.items||[])[0].id;
const c1=await (await fetch(B+'/api/comment',{method:'POST',headers:{cookie:a,'Content-Type':'application/json'},body:JSON.stringify({id:vid,text:'تعليق أب'})})).json();
ok('تعليق اتحفظ', !!c1.comment && !!c1.comment.id, JSON.stringify(c1.comment));
const c2=await (await fetch(B+'/api/comment',{method:'POST',headers:{cookie:b,'Content-Type':'application/json'},body:JSON.stringify({id:vid,text:'رد على التعليق',to:c1.comment.id})})).json();
ok('الرد مرتبط بالتعليق الأصلي', c2.comment.p===c1.comment.id && c2.comment.ph==='hema', JSON.stringify(c2.comment));
const lk=await (await fetch(B+'/api/clike',{method:'POST',headers:{cookie:b,'Content-Type':'application/json'},body:JSON.stringify({id:vid,cid:c1.comment.id,on:true})})).json();
ok('الإعجاب بالتعليق اتحفظ', lk.liked===true && lk.likes===1, JSON.stringify(lk));
const list=await (await fetch(B+'/api/comments?id='+vid,{headers:{cookie:a}})).json();
const parent=list.items.find((x)=>x.id===c1.comment.id);
ok('القايمة بترجّع الرد والإعجاب', !!list.items.find((x)=>x.id===c2.comment.id) && (parent.lk||[]).length===1, JSON.stringify({n:list.items.length, lk:parent.lk}));
await fetch(B+'/api/clike',{method:'POST',headers:{cookie:b,'Content-Type':'application/json'},body:JSON.stringify({id:vid,cid:c1.comment.id,on:false})});
console.log(fail?`\n${fail} فشل`:'\nكله نجح');
process.exit(fail?1:0);
