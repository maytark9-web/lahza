import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const handles = ['instinct', 'i_number_1', 'islamroshdy3', 'mr..bakr.fahmy', 'mohamed.ibrahim393', 'saydkhairy'];
const lg = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: 'sea2078', pass: 'test1234' }) });
const ck = (lg.headers.get('set-cookie') || '').split(';')[0];
const [n1, ...r1] = ck.split('=');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] });
const rows = [];
for (const h of handles) {
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.setCookie({ name: n1, value: r1.join('='), domain: 'lahza-20n.pages.dev', path: '/' });
  await page.goto(B + '/?u=' + encodeURIComponent(h), { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 1800));
  const st = await page.evaluate(() => ({
    name: document.querySelector('#pName')?.textContent?.trim(),
    handle: document.querySelector('#pHandle')?.textContent?.trim(),
    badgeClass: document.querySelector('#pAvatar .avBadge')?.className || null,
    hasPhoto: !!document.querySelector('#pAvatar img'),
  }));
  rows.push({ h, ...st });
  await page.screenshot({ path: `/downloads/acc-${h.replace(/\./g, '_')}.png` });
  await page.close();
}
console.log(JSON.stringify(rows, null, 1));
await browser.close();
