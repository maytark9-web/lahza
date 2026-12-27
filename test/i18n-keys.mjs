// فحص مفاتيح الترجمة: العربي والإنجليزي لازم يكونوا نفس المفاتيح، ومن غير تكرار.
import {L} from '../public/i18n.js';
import fs from 'fs';
let fail=0;
const a=Object.keys(L.ar), e=Object.keys(L.en);
const missEn=a.filter(k=>!e.includes(k)), missAr=e.filter(k=>!a.includes(k));
const ok=(n,c,d='')=>{ console.log((c?'PASS  ':'FAIL  ')+n+(d?'  — '+d:'')); if(!c) fail++; };
ok('كل مفتاح عربي له إنجليزي', missEn.length===0, missEn.join(','));
ok('كل مفتاح إنجليزي له عربي', missAr.length===0, missAr.join(','));
const src=fs.readFileSync(new URL('../public/i18n.js',import.meta.url),'utf8');
const arS=src.slice(src.indexOf('ar: {'), src.indexOf('en: {'));
const enS=src.slice(src.indexOf('en: {'), src.indexOf('};', src.indexOf('en: {')));
for(const [n,blk] of [['ar',arS],['en',enS]]){
  const ks=[...blk.matchAll(/'([a-zA-Z0-9_.]+)':/g)].map(m=>m[1]);
  const dup=[...new Set(ks.filter((k,i)=>ks.indexOf(k)!==i))];
  ok('مفيش مفتاح مكرر في '+n, dup.length===0, dup.join(','));
}
console.log(fail?`\n${fail} فشل`:'\nكله نجح');
process.exit(fail?1:0);
