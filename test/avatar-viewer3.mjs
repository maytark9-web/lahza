import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(B + '/?u=plus', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2000));

// a real avatar element carrying a photo, like the ones the feed and comments render
const clicked = await page.evaluate(() => {
  const host = document.querySelector('#pAvatar') || document.body;
  const i = document.createElement('i');
  i.className = 'av avWrap';
  i.id = 'testAv';
  i.innerHTML = '<img class="cmFace" src="/logo.png" alt="">';
  host.appendChild(i);
  i.click();
  return true;
});
await new Promise((r) => setTimeout(r, 700));
const open = await page.evaluate(() => {
  const v = document.querySelector('.avViewer');
  if (!v) return null;
  const r = v.querySelector('img').getBoundingClientRect();
  const bg = getComputedStyle(v).backgroundColor;
  return { w: Math.round(r.width), h: Math.round(r.height), bg };
});
await page.screenshot({ path: '/downloads/lz-112-avatar-viewer.png' });
await page.mouse.click(195, 700);
await new Promise((r) => setTimeout(r, 500));
const closed = await page.evaluate(() => !document.querySelector('.avViewer'));
console.log(JSON.stringify({ clicked, open, closed }));
await browser.close();
