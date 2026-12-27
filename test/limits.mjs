// فحص حدود الرفع: ٦٠ دقيقة، وحجم كبير.
import fs from 'fs';
const B = 'https://lahza-20n.pages.dev';
let fail = 0;
const ok = (n, c, d = '') => { console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  — ' + d : '')); if (!c) fail++; };
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };

const h = 'up' + Math.floor(Math.random() * 9000 + 1000);
const s = await fetch(B + '/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: h, pass: 'test1234', name: 'رفع' }) });
const cookie = (s.headers.get('set-cookie') || '').split(';')[0];
const poster = fs.readFileSync('/tmp/t1.jpg');
const small = fs.readFileSync('/tmp/t3.mp4');

// ١) فيديو ٥٠ دقيقة (ملف صغير، المدة من الـinit)
const init1 = await j(await fetch(B + '/api/video/init', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ size: small.length, d: 3000, w: 720, h: 1280 }) }));
ok('السيرفر قبل مدة ٥٠ دقيقة', !!init1.id, JSON.stringify(init1).slice(0, 80));
await fetch(`${B}/api/video/${init1.id}/file`, { method: 'PUT', headers: { cookie, 'Content-Type': 'video/mp4' }, body: small });
await fetch(`${B}/api/video/${init1.id}/poster`, { method: 'PUT', headers: { cookie, 'Content-Type': 'image/jpeg' }, body: poster });
const pub1 = await j(await fetch(`${B}/api/video/${init1.id}/publish`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ caption: 'فيديو ٥٠ دقيقة #طويل' }) }));
ok('فيديو ٥٠ دقيقة اتنشر', !!pub1.video && pub1.video.d >= 2900, JSON.stringify({ d: pub1.video && pub1.video.d }));

// ٢) حجم ١٢٠ ميجا
const big = fs.readFileSync('/tmp/big.bin');
const init2 = await j(await fetch(B + '/api/video/init', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ size: big.length, d: 60, w: 720, h: 1280 }) }));
ok('السيرفر قبل طلب ١٢٠ ميجا', !!init2.id, JSON.stringify(init2).slice(0, 80));
let putStatus = 0, putText = '';
try {
  const r = await fetch(`${B}/api/video/${init2.id}/file`, { method: 'PUT', headers: { cookie, 'Content-Type': 'video/mp4' }, body: big });
  putStatus = r.status;
  putText = (await r.text()).slice(0, 200);
} catch (e) { putText = 'fetch failed: ' + String(e).slice(0, 120); }
console.log('رفع ١٢٠ ميجا →', putStatus, putText.replace(/\s+/g, ' ').slice(0, 120));
ok('رفع ١٢٠ ميجا عدّى', putStatus === 200, String(putStatus));
console.log(JSON.stringify({ handle: h, big: big.length }));
console.log(fail ? `\n${fail} فشل` : '\nكله نجح');
process.exit(fail ? 1 : 0);
