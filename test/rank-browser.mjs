import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const p = await b.newPage();
await p.setUserAgent('Mozilla/5.0 (Linux; Android 13) Chrome/131 Mobile Safari/537.36');
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await p.goto(B, { waitUntil: 'networkidle2' });
await p.click('#authSeg button[data-mode="up"]');
await p.type('#aHandle', 'rank' + Math.floor(Math.random() * 9000 + 1000));
await p.type('#aPass', 'test1234');
await p.click('#aGo');
await p.waitForSelector('#feed .item');
await sleep(1500);

const order = () => p.$$eval('#feed .item', (els) => els.map((e) => e.dataset.id));
const before = await order();
console.log('قبل:', before.join(' , '));

// اتفرج على الأول لآخره
const watched = await p.evaluate(async () => {
  const el = document.querySelector('#feed .item');
  const v = el.querySelector('video');
  const id = el.dataset.id;
  await new Promise((r) => { if (v.readyState > 1) r(); else v.addEventListener('loadeddata', r, { once: true }); });
  v.currentTime = Math.max(0, (v.duration || 6) - 0.4);
  await new Promise((r) => setTimeout(r, 1400));
  document.querySelector('#feed').scrollBy({ top: innerHeight, behavior: 'instant' });
  await new Promise((r) => setTimeout(r, 900));
  return { id, max: el.dataset.max, hist: JSON.parse(localStorage.getItem('lz:hist') || '[]').length };
});
console.log('اتفرجت على:', watched);

await sleep(1200);
await p.reload({ waitUntil: 'networkidle2' });
await p.waitForSelector('#feed .item');
await sleep(2000);
const after = await order();
console.log('بعد:', after.join(' , '));

const moved = before[0] !== after[0] && after.indexOf(watched.id) > 0;
console.log(moved ? 'PASS  الترتيب اتغيّر بعد المشاهدة' : 'FAIL  الترتيب ما اتغيرش');
console.log(after[0] !== watched.id ? 'PASS  اللي اتفرجت عليه مش الأول تاني' : 'FAIL  اللي اتفرجت عليه لسه الأول');
await b.close();
process.exit(moved ? 0 : 1);
