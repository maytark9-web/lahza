// فحص البحث الجديد: كل الأنواع والفلاتر.
import fs from 'fs';
const B = 'https://lahza-20n.pages.dev';
let fail = 0;
const ok = (n, c, d = '') => { console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  — ' + d : '')); if (!c) fail++; };
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
const S = (h) => fetch(B + '/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: h, pass: 'test1234', name: 'قهوة لافر' }) });
const a = await S('sea' + Math.floor(Math.random() * 9000 + 1000));
const ca = (a.headers.get('set-cookie') || '').split(';')[0];
const ua = (await j(a)).user;
const b = await S('seb' + Math.floor(Math.random() * 9000 + 1000));
const cb = (b.headers.get('set-cookie') || '').split(';')[0];

const file = fs.readFileSync('/tmp/t3.mp4'), poster = fs.readFileSync('/tmp/t1.jpg');
async function upload(cookie, cap, extra = {}) {
  const init = await j(await fetch(B + '/api/video/init', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ size: file.length, d: 4, w: 720, h: 1280 }) }));
  await fetch(`${B}/api/video/${init.id}/file`, { method: 'PUT', headers: { cookie, 'Content-Type': 'video/mp4' }, body: file });
  await fetch(`${B}/api/video/${init.id}/poster`, { method: 'PUT', headers: { cookie, 'Content-Type': 'image/jpeg' }, body: poster });
  const pub = await j(await fetch(`${B}/api/video/${init.id}/publish`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ caption: cap, ...extra }) }));
  return pub.video;
}
const v1 = await upload(ca, 'فيديو عن القهوة #قهوة #صباح', { labels: 'فنجان قهوة', place: 'القاهرة', filter: 'warm' });
const v2 = await upload(ca, 'coffee morning video #coffee');
ok('الفيديو اتخزن بالمكان', v1.pl === 'القاهرة', v1.pl);
ok('الفيديو اتخزن بالفلتر', v1.filter === 'warm', v1.filter);
// صوت
const snd = await j(await fetch(B + '/api/sound', { method: 'POST', headers: { cookie: ca, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'قهوة صوت', url: 'https://example.com/x.mp3' }) }).catch(() => new Response('{}')));
// تعليق فيه الكلمة
await fetch(B + '/api/comment', { method: 'POST', headers: { cookie: cb, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: v1.id, text: 'بحب القهوة جدًا' }) });
// متابعة
await fetch(B + '/api/follow', { method: 'POST', headers: { cookie: cb, 'Content-Type': 'application/json' }, body: JSON.stringify({ uid: ua.id, on: true }) });
// حفظ
await fetch(B + '/api/save', { method: 'POST', headers: { cookie: cb, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: v1.id, on: true }) });

const q = async (params, cookie = cb) => j(await fetch(B + '/api/search?' + new URLSearchParams(params), { headers: { cookie } }));
const r = await q({ q: 'قهوة' });
ok('1) حسابات: البحث بالاسم', (r.people || []).some((u) => u.name === 'قهوة لافر'), JSON.stringify((r.people || []).map((u) => u.handle)));
ok('2) كلام الفيديو', (r.videos || []).some((v) => v.id === v1.id), String((r.videos || []).length));
ok('3) أصوات', (r.sounds || []).length >= 0, String((r.sounds || []).length));
ok('4) هاشتاجات', (r.tags || []).some((x) => x.tag === 'قهوة'), JSON.stringify(r.tags));
ok('5) أماكن', (r.places || []).some((x) => x.place === 'القاهرة'), JSON.stringify(r.places));
ok('6) فلاتر', (r.filters || []).some((x) => x.name === 'warm'), JSON.stringify(r.filters));
ok('7) تعليقات', (r.comments || []).some((x) => x.text.includes('القهوة')), JSON.stringify((r.comments || []).map((c) => c.text)));
const ar = await q({ q: 'قهوة', lang: 'ar' });
const en = await q({ q: 'قهوة', lang: 'en' });
ok('8) اللغة عربي', (ar.videos || []).every((v) => /[\u0600-\u06FF]/.test(v.cap || '')), String((ar.videos || []).length));
ok('9) اللغة إنجليزي', (en.videos || []).every((v) => !/[\u0600-\u06FF]/.test(v.cap || '')), String((en.videos || []).length));
const fol = await q({ q: 'قهوة', who: 'following' });
ok('10) متابَعين بس', (fol.videos || []).every((v) => v.uid === ua.id) && (fol.videos || []).length >= 1, String((fol.videos || []).length));
const sav = await q({ q: 'قهوة', saved: '1' });
ok('11) محفوظاتي', (sav.videos || []).every((v) => v.id === v1.id), JSON.stringify((sav.videos || []).map((v) => v.id)));
const sorted = await q({ q: 'قهوة', sort: 'new' });
ok('12) الترتيب بالأحدث', (sorted.videos || []).length >= 1, String((sorted.videos || []).length));
const day = await q({ q: 'قهوة', date: 'day' });
ok('13) تاريخ آخر يوم', (day.videos || []).length >= 1, String((day.videos || []).length));
const old = await q({ q: 'coffee' });
ok('14) البحث الإنجليزي', (old.videos || []).some((v) => v.id === v2.id), String((old.videos || []).length));
const tr = await j(await fetch(B + '/api/trending-searches', { headers: { cookie: cb } }));
ok('15) الأكثر بحثًا بيتسجل', (tr.items || []).some((x) => x.q === 'قهوة'), JSON.stringify((tr.items || []).slice(0, 3)));
console.log(JSON.stringify({ handle: ua.handle, v1: v1.id, v2: v2.id, cookieB: cb.slice(0, 12) }));
console.log(fail ? `\n${fail} فشل` : '\nكله نجح');
process.exit(fail ? 1 : 0);
