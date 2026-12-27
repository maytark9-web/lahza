import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(B + '/?u=plus', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2200));
const prof = await page.evaluate(() => {
  const a = document.querySelector('#pAvatar');
  if (!a || !a.querySelector('img')) return 'no-photo';
  a.click();
  return 'clicked';
});
await new Promise((r) => setTimeout(r, 700));
const open = await page.evaluate(() => {
  const v = document.querySelector('.avViewer');
  if (!v) return null;
  const r = v.querySelector('img').getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height) };
});
await page.screenshot({ path: '/downloads/lz-113-avatar-profile.png' });
await page.evaluate(() => { const v = document.querySelector('.avViewer'); if (v) v.click(); });
await new Promise((r) => setTimeout(r, 400));
const closed = await page.evaluate(() => !document.querySelector('.avViewer'));
console.log(JSON.stringify({ prof, open, closed }));
await browser.close();
