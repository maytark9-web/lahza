// فحص البيتا: شارة Beta واسم المدرّس، وقايمة المسح الجماعي مع «سيب المعلّم».
import fs from 'fs';
import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const CT = fs.readFileSync('/home/sandbox/.vault/cloudflare-api-token-677521/password', 'utf8').trim();
const ACC = '1deda2e28b5b877db23da901316967cb', NS = '19b5c8f5bf54487d9d3351d99fccaa8f';
const KB = `https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${NS}`;
const KH = { Authorization: 'Bearer ' + CT };
const getK = async (k) => { const r = await fetch(`${KB}/values/${encodeURIComponent(k)}`, { headers: KH }); return r.ok ? await r.text() : null; };
const putK = (k, v) => fetch(`${KB}/values/${encodeURIComponent(k)}`, { method: 'PUT', headers: KH, body: v });

let fail = 0;
const ok = (n, c, d = '') => { console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  — ' + d : '')); if (!c) fail++; };
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };

const adminBefore = await getK('admin');
console.log('admin before:', adminBefore);

// حساب مؤقت بيبقى أدمن للفحص
const h = 'bt' + Math.floor(Math.random() * 9000 + 1000);
const s = await fetch(B + '/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: h, pass: 'test1234', name: 'بيتا' }) });
const cookie = (s.headers.get('set-cookie') || '').split(';')[0];
const me = (await j(s)).user;
await putK('admin', me.id);
console.log('waiting for KV consistency…');
await new Promise((r) => setTimeout(r, 20000));

const file = fs.readFileSync('/tmp/t3.mp4'), poster = fs.readFileSync('/tmp/t1.jpg');
async function upload(cap, extra) {
  const init = await j(await fetch(B + '/api/video/init', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ size: file.length, d: 6, w: 720, h: 1280 }) }));
  await fetch(`${B}/api/video/${init.id}/file`, { method: 'PUT', headers: { cookie, 'Content-Type': 'video/mp4' }, body: file });
  await fetch(`${B}/api/video/${init.id}/poster`, { method: 'PUT', headers: { cookie, 'Content-Type': 'image/jpeg' }, body: poster });
  return j(await fetch(`${B}/api/video/${init.id}/publish`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ caption: cap, ...extra }) }));
}
const p1 = await upload('درس رياضيات #تعليم', { beta: true, teacher: 'أ. محمد سعيد' });
const p2 = await upload('درس علوم #تعليم', { beta: true, teacher: 'أ. سارة علي' });
ok('الفيديو اتحفظ بعلامة Beta', p1.video && p1.video.beta === true, JSON.stringify({ beta: p1.video && p1.video.beta }));
ok('اسم المدرّس اتحفظ', p1.video && p1.video.tn === 'أ. محمد سعيد', p1.video && p1.video.tn);

const list = await j(await fetch(B + '/api/admin/beta', { headers: { cookie } }));
ok('قايمة البيتا فيها الفيديو', (list.items || []).some((x) => x.id === p1.video.id), String((list.items || []).length));

// لقطة: الشارة والاسم على الفيديو
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const ctx = await br.createBrowserContext(); const p = await ctx.newPage();
await p.setUserAgent('Mozilla/5.0 (Linux; Android 13) Chrome/131 Mobile Safari/537.36');
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setCacheEnabled(false);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto(B, { waitUntil: 'networkidle2' });
await p.waitForSelector('#auth:not([hidden])', { timeout: 15000 });
await p.type('#aHandle', h); await p.type('#aPass', 'test1234');
await p.click('#aGo'); await sleep(3000);
await p.evaluate(() => { const s2 = document.querySelector('#intSheet'); if (s2) s2.querySelector('#intSkip').click(); });
await sleep(500);
await p.evaluate((id) => document.querySelector(`.item[data-id="${id}"]`).scrollIntoView({ block: 'start' }), p1.video.id);
await sleep(1200);
const ui = await p.evaluate((id) => {
  const el = document.querySelector(`.item[data-id="${id}"]`);
  return { beta: !!el.querySelector('.betaTag'), teach: el.querySelector('.teachTag')?.textContent || '' };
}, p1.video.id);
ok('شارة Beta ظاهرة على الفيديو', ui.beta, String(ui.beta));
ok('اسم المدرّس ظاهر تحت الفيديو', ui. teach.includes('محمد'), ui.teach);
await p.screenshot({ path: '/downloads/lz-83-beta-badge.png' });

// لوحة المراجعة: قسم البيتا
await p.evaluate(() => document.querySelector('[data-go="profile"]').click());
await sleep(1200);
const hasAdmin = await p.evaluate(() => !!document.querySelector('#pAdmin, #admGo, [id="pAdmin"]'));
await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('لوحة المراجعة')); if (b2) b2.click(); });
await sleep(1800);
const adm = await p.evaluate(() => ({ betaRows: document.querySelectorAll('#betaList input[type=checkbox]').length, purge: !!document.querySelector('#betaPurge') }));
ok('قسم البيتا في لوحة المراجعة', adm.betaRows >= 2 && adm.purge, JSON.stringify(adm));
await p.screenshot({ path: '/downloads/lz-84-beta-panel.png' });

// امسح ما عدا الأول
const purge = await j(await fetch(B + '/api/admin/beta/purge', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ keep: [p1.video.id] }) }));
ok('المسح شال الباقي', purge.removed >= 1, JSON.stringify(purge));
const after = await j(await fetch(B + '/api/admin/beta', { headers: { cookie } }));
ok('المعلّم عليه فضل', (after.items || []).some((x) => x.id === p1.video.id), JSON.stringify((after.items || []).map((x) => x.id)));
ok('التاني اتمسح', !(after.items || []).some((x) => x.id === p2.video.id));

// نظافة: امسح الفيديو المعلّم عليه والحساب المؤقت، ورجّع الأدمن
await fetch(B + '/api/video/' + p1.video.id, { method: 'DELETE', headers: { cookie } });
await fetch(B + '/api/account', { method: 'DELETE', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true }) });
await putK('admin', adminBefore);
console.log('admin restored:', await getK('admin'));
await br.close();
console.log(fail ? `\n${fail} فشل` : '\nكله نجح');
process.exit(fail ? 1 : 0);
