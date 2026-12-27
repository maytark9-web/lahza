// فحص: شرائح البحث على الفيديو + زرار الشاشة الكاملة.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const B = 'https://lahza-20n.pages.dev';
let fail = 0;
const ok = (n, c, d = '') => { console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  — ' + d : '')); if (!c) fail++; };
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };

// ---------- API: رفع فيديو أفقي بكلمات بحث ----------
const h = 'fs' + Math.floor(Math.random() * 9000 + 1000);
const s = await fetch(B + '/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: h, pass: 'test1234', name: 'أفقي' }) });
const cookie = (s.headers.get('set-cookie') || '').split(';')[0];
const file = fs.readFileSync('/tmp/land.mp4');
const poster = fs.readFileSync('/tmp/t1.jpg');
const init = await j(await fetch(B + '/api/video/init', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ size: file.length, d: 4, w: 1280, h: 720 }) }));
await fetch(`${B}/api/video/${init.id}/file`, { method: 'PUT', headers: { cookie, 'Content-Type': 'video/mp4' }, body: file });
await fetch(`${B}/api/video/${init.id}/poster`, { method: 'PUT', headers: { cookie, 'Content-Type': 'image/jpeg' }, body: poster });
const pub = await j(await fetch(`${B}/api/video/${init.id}/publish`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ caption: 'تيشيرت جرافيك #موضة #ستايل', labels: 'قبعة سوداء, تيشيرت جرافيك' }) }));
const vid = pub.video.id;
ok('الفيديو اتنشر بكلمات بحث', (pub.video.sl || []).length === 2, JSON.stringify(pub.video.sl));
// فيديو تاني من غير كلمات: الشرائح تيجي من الهاشتاجات
const init2 = await j(await fetch(B + '/api/video/init', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ size: file.length, d: 4, w: 720, h: 1280 }) }));
await fetch(`${B}/api/video/${init2.id}/file`, { method: 'PUT', headers: { cookie, 'Content-Type': 'video/mp4' }, body: file });
const pub2 = await j(await fetch(`${B}/api/video/${init2.id}/publish`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ caption: 'فيديو من غير كلمات #قهوة #كتب' }) }));
ok('من غير كلمات البحث الشرائح فاضية في السيرفر', (pub2.video.sl || []).length === 0, JSON.stringify(pub2.video.sl));
ok('الهاشتاجات موجودة للفيديو التاني', (pub2.video.tags || []).length === 2, JSON.stringify(pub2.video.tags));

// ---------- المتصفح ----------
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const ctx = await br.createBrowserContext(); const p = await ctx.newPage();
await p.setUserAgent('Mozilla/5.0 (Linux; Android 13) Chrome/131 Mobile Safari/537.36');
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setCacheEnabled(false);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto(B, { waitUntil: 'networkidle2' });
await p.waitForSelector('#auth:not([hidden])', { timeout: 15000 });
await p.type('#aHandle', h); await p.type('#aPass', 'test1234');
await p.click('#aGo'); await sleep(3200);
await p.evaluate(() => { const s2 = document.querySelector('#intSheet'); if (s2) s2.querySelector('#intSkip').click(); });
await sleep(700);
await p.evaluate((id) => { const el = [...document.querySelectorAll('.item')].find((x) => x.dataset.id === id); el.scrollIntoView({ block: 'start' }); }, vid);
await sleep(1200);
const ui = await p.evaluate((id) => {
  const el = document.querySelector(`.item[data-id="${id}"]`);
  return {
    chips: [...el.querySelectorAll('.chipSearch')].map((c) => c.textContent.trim()),
    fs: !!el.querySelector('[data-act="fs"]'),
    wide: el.classList.contains('wide'),
  };
}, vid);
ok('شرائح البحث ظاهرة على الفيديو', ui.chips.length === 2 && ui.chips[0].includes('قبعة سوداء'), JSON.stringify(ui.chips));
ok('زرار الشاشة الكاملة موجود', ui.fs);
ok('الفيديو الأفقي متعرف عليه', ui.wide, String(ui.wide));
await p.screenshot({ path: '/downloads/lz-72-chips.png' });
// الضغط على شريحة بيفتح البحث
await p.evaluate((id) => { document.querySelector(`.item[data-id="${id}"] .chipSearch`).click(); }, vid);
await sleep(1800);
const search = await p.evaluate(() => ({
  view: !document.querySelector('#vDiscover').hidden,
  q: document.querySelector('#q').value,
  out: !document.querySelector('#searchOut').hidden,
  videos: document.querySelectorAll('#srVideos .cell').length,
}));
ok('الشريحة بتفتح البحث بالكلمة', search.view && search.q === 'قبعة سوداء' && search.out, JSON.stringify(search));
await p.screenshot({ path: '/downloads/lz-73-chip-search.png' });
// الرجوع للفيديو وفحص الشاشة الكاملة
await p.evaluate(() => document.querySelector('[data-go="feed"]').click());
await sleep(1200);
await p.evaluate((id) => { const el = document.querySelector(`.item[data-id="${id}"]`); el.querySelector('[data-act="fs"]').click(); }, vid);
await sleep(1200);
const fsState = await p.evaluate(() => ({ fsEl: document.fullscreenElement ? document.fullscreenElement.tagName : null, cls: document.fullscreenElement ? document.fullscreenElement.className : '' }));
ok('زرار الشاشة الكاملة بيفتح فول سكرين', fsState.fsEl === 'ARTICLE' && /isFs/.test(fsState.cls), JSON.stringify(fsState));
await p.screenshot({ path: '/downloads/lz-74-fullscreen.png' });
await br.close();
console.log(JSON.stringify({ vid, handle: h }));
console.log(fail ? `\n${fail} فشل` : '\nكله نجح');
process.exit(fail ? 1 : 0);
