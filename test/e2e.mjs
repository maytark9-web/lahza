import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';

const B = process.env.BASE || 'https://lahza-20n.pages.dev';
const SHOTS = '/downloads';
const UA = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const log = (...a) => console.log(...a);
const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok });
  log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
}

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
const page = await browser.newPage();
await page.setUserAgent(UA);
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on('pageerror', (e) => log('PAGE ERROR:', e.message));
page.on('console', (m) => { if (m.type() === 'error') log('CONSOLE:', m.text()); });
page.on('response', (r) => { if (r.status() >= 400) log('HTTP', r.status(), r.url()); });

const shot = async (n) => { await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await page.goto(B, { waitUntil: 'networkidle2' });
await sleep(600);
const authVisible = await page.$eval('#auth', (e) => !e.hidden);
check('شاشة الدخول ظاهرة', authVisible);
await shot('lz-01-auth');

// signup
const handle = 'mona' + Math.floor(Math.random() * 900 + 100);
await page.click('#authSeg button[data-mode="up"]');
await page.type('#aHandle', handle);
await page.type('#aName', 'منى');
await page.type('#aPass', 'test1234');
await shot('lz-02-signup');
await page.click('#aGo');
await page.waitForSelector('#feed .item', { timeout: 20000 });
const n = await page.$$eval('#feed .item', (els) => els.length);
check('الفيد ظهر بعد التسجيل', n > 0, `${n} فيديو`);

// playback
await sleep(2500);
const play = await page.evaluate(() => {
  const v = document.querySelector('#feed .item video');
  return v ? { t: v.currentTime, paused: v.paused, rs: v.readyState, w: v.videoWidth } : null;
});
check('الفيديو بيشتغل لوحده', !!play && play.t > 0.3 && !play.paused, JSON.stringify(play));
await shot('lz-03-feed');

// like
const likeBefore = await page.$eval('#feed .item .like span', (e) => e.textContent);
await page.click('#feed .item .like');
await sleep(700);
const likeAfter = await page.$eval('#feed .item .like span', (e) => e.textContent);
const liked = await page.$eval('#feed .item .like', (e) => e.classList.contains('liked'));
check('الإعجاب اشتغل', liked && likeBefore !== likeAfter, `${likeBefore} → ${likeAfter}`);

// comment
await page.click('#feed .item [data-act="cmt"]');
await page.waitForSelector('#comments:not([hidden])');
await page.type('#cmInput', 'الله ينور يا هندسة');
await page.click('#cmSend');
await sleep(900);
const cmText = await page.$eval('#cmList .cm .bd', (e) => e.textContent).catch(() => '');
check('التعليق اتنشر', cmText.includes('الله ينور'), cmText);
await shot('lz-04-comments');
await page.click('#comments', { offset: { x: 10, y: 10 } }).catch(() => {});
await page.evaluate(() => (document.querySelector('#comments').hidden = true));

// swipe
const firstId = await page.$eval('#feed .item', (e) => e.dataset.id);
await page.evaluate(() => document.querySelector('#feed').scrollBy({ top: innerHeight, behavior: 'instant' }));
await sleep(2200);
const active = await page.evaluate(() => {
  const items = [...document.querySelectorAll('#feed .item')];
  const mid = innerHeight / 2;
  const el = items.find((i) => { const r = i.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
  const v = el && el.querySelector('video');
  return { id: el && el.dataset.id, playing: v ? !v.paused && v.currentTime > 0.2 : false };
});
check('السحب لفيديو تاني بيشتغل', active.id && active.id !== firstId && active.playing, JSON.stringify(active));
await shot('lz-05-swiped');

// follow another creator (from the feed's follow chip if present)
const hasChip = await page.$('#feed .followChip');
if (hasChip) {
  await hasChip.click();
  await sleep(800);
  check('زرار المتابعة موجود واشتغل', true);
} else {
  check('زرار المتابعة موجود واشتغل', false, 'مفيش فيديو لصانع تاني');
}

// following tab
await page.click('#feedSeg button[data-tab="following"]');
await sleep(1200);
const followingCount = await page.$$eval('#feed .item', (els) => els.length);
check('فيد المتابَعين بيشتغل', followingCount > 0, `${followingCount} فيديو`);
await shot('lz-06-following');
await page.click('#feedSeg button[data-tab="foryou"]');
await sleep(800);

// discover
await page.click('#tabbar button[data-go="discover"]');
await sleep(1500);
const tags = await page.$$eval('#tagList .tagChip', (els) => els.length);
const cells = await page.$$eval('#gridDiscover .cell', (els) => els.length);
check('صفحة اكتشف فيها هاشتاجات وشبكة', tags > 0 && cells > 0, `${tags} هاشتاج · ${cells} فيديو`);
await shot('lz-07-discover');

// profile
await page.click('#tabbar button[data-go="profile"]');
await sleep(1500);
const prof = await page.evaluate(() => ({
  name: document.querySelector('#pName').textContent,
  stats: document.querySelectorAll('#pStats div').length,
  cells: document.querySelectorAll('#pGrid .cell').length,
}));
check('البروفايل بيفتح', prof.name.length > 0 && prof.stats === 4, JSON.stringify(prof));
await shot('lz-08-profile');

// upload
await page.click('#tabbar button[data-go="upload"]');
await page.waitForSelector('#composer:not([hidden])');
const input = await page.$('#cFile');
await input.uploadFile(process.env.VIDEO || '/tmp/t3.mp4');
await page.waitForSelector('#cEdit:not([hidden])', { timeout: 25000 });
await shot('lz-09-upload-preview');
await page.type('#cCap', 'فيديو من الموبايل #لحظة #تجربة');
await page.click('#cGo');
await page.waitForFunction(() => document.querySelector('#composer').hidden === true, { timeout: 60000 });
await sleep(2500);
const prof2 = await page.evaluate(() => ({
  cells: document.querySelectorAll('#pGrid .cell').length,
  view: !document.querySelector('#vProfile').hidden,
}));
check('الرفع من الموبايل اشتغل', prof2.cells > prof.cells, `الفيديوهات: ${prof.cells} → ${prof2.cells}`);
await shot('lz-10-after-upload');

// share page renders
const myFirst = await page.evaluate(() => document.querySelector('#pGrid .cell')?.dataset.id);
const shareRes = await page.goto(B + '/v/' + myFirst, { waitUntil: 'networkidle2' });
const og = await page.$eval('meta[property="og:video"]', (e) => e.content).catch(() => '');
check('صفحة المشاركة فيها OG للفيديو', og.includes('/media/'), og);
await shot('lz-11-share');

log('\n' + results.filter((r) => r.ok).length + '/' + results.length + ' نجحوا');
writeFileSync('/tmp/e2e-results.json', JSON.stringify(results, null, 2));
await browser.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
