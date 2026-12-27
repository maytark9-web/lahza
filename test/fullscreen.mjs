// فحص: زرار الشاشة الكاملة بيظهر على الفيديو الأفقي بس، ومش بيظهر على الطولي.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const B = 'https://lahza-20n.pages.dev';
let fail = 0;
const ok = (n, c, d = '') => { console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  — ' + d : '')); if (!c) fail++; };
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };

const h = 'fx' + Math.floor(Math.random() * 9000 + 1000);
const s = await fetch(B + '/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: h, pass: 'test1234', name: 'شاشة' }) });
const cookie = (s.headers.get('set-cookie') || '').split(';')[0];
const poster = fs.readFileSync('/tmp/t1.jpg');
const land = fs.readFileSync('/tmp/land.mp4');
const port = fs.readFileSync('/tmp/t3.mp4');

async function upload(file, w, hh, cap) {
  const init = await j(await fetch(B + '/api/video/init', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ size: file.length, d: 4, w, h: hh }) }));
  await fetch(`${B}/api/video/${init.id}/file`, { method: 'PUT', headers: { cookie, 'Content-Type': 'video/mp4' }, body: file });
  await fetch(`${B}/api/video/${init.id}/poster`, { method: 'PUT', headers: { cookie, 'Content-Type': 'image/jpeg' }, body: poster });
  const pub = await j(await fetch(`${B}/api/video/${init.id}/publish`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ caption: cap }) }));
  return pub.video;
}
const wide = await upload(land, 1280, 720, 'فيديو أفقي #فحص');
const tall = await upload(port, 720, 1280, 'فيديو طولي #فحص');
ok('الأفقي مسجّل 1280×720', wide.w === 1280 && wide.h === 720, JSON.stringify([wide.w, wide.h]));
ok('الطولي مسجّل 720×1280', tall.w === 720 && tall.h === 1280, JSON.stringify([tall.w, tall.h]));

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

const state = async (id) => p.evaluate((vid) => {
  const el = document.querySelector(`.item[data-id="${vid}"]`);
  if (!el) return { missing: true };
  return { fs: !!el.querySelector('[data-act="fs"]'), wide: el.classList.contains('wide') };
}, id);

await p.evaluate((id) => document.querySelector(`.item[data-id="${id}"]`).scrollIntoView({ block: 'start' }), wide.id);
await sleep(1000);
const wideState = await state(wide.id);
ok('الفيديو الأفقي عليه زرار شاشة كاملة', wideState.fs === true, JSON.stringify(wideState));
await p.screenshot({ path: '/downloads/lz-75-fs-landscape.png' });

await p.evaluate((id) => document.querySelector(`.item[data-id="${id}"]`).scrollIntoView({ block: 'start' }), tall.id);
await sleep(1200);
const tallState = await state(tall.id);
ok('الفيديو الطولي مفيهوش زرار شاشة كاملة', tallState.fs === false, JSON.stringify(tallState));
ok('الطولي مش متعامل كأفقي', tallState.wide === false, JSON.stringify(tallState));
await p.screenshot({ path: '/downloads/lz-76-fs-portrait.png' });

// الزرار لسه شغال على الأفقي
await p.evaluate((id) => document.querySelector(`.item[data-id="${id}"]`).scrollIntoView({ block: 'start' }), wide.id);
await sleep(900);
await p.evaluate((id) => document.querySelector(`.item[data-id="${id}"] [data-act="fs"]`).click(), wide.id);
await sleep(1200);
const fsState = await p.evaluate(() => ({ tag: document.fullscreenElement ? document.fullscreenElement.tagName : null, cls: document.fullscreenElement ? document.fullscreenElement.className : '' }));
ok('الشاشة الكاملة بتشتغل من الزرار', fsState.tag === 'ARTICLE' && /isFs/.test(fsState.cls), JSON.stringify(fsState));
await p.evaluate(() => document.exitFullscreen && document.fullscreenElement && document.exitFullscreen());
await sleep(600);
await br.close();
console.log(JSON.stringify({ wide: wide.id, tall: tall.id, handle: h }));
console.log(fail ? `\n${fail} فشل` : '\nكله نجح');
process.exit(fail ? 1 : 0);
