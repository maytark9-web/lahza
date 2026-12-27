import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const lg = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'sea2078', pass: 'test1234' }) });
const ck = (lg.headers.get('set-cookie') || '').split(';')[0];
const [n1, ...r1] = ck.split('=');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] });
const page = await browser.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => errs.push('pageerror: ' + String(e).slice(0, 160)));
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.setCookie({ name: n1, value: r1.join('='), domain: 'lahza-20n.pages.dev', path: '/' });
await page.goto(B, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2200));
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /سيبها دلوقتي/.test(x.textContent)); if (b) b.click(); });
await new Promise((r) => setTimeout(r, 800));
await page.evaluate(() => { const t = document.querySelector('#tabbar button[data-go="profile"]'); if (t) t.click(); });
await new Promise((r) => setTimeout(r, 1600));
const hasBtn = await page.evaluate(() => !!document.querySelector('#openSettings'));
const clicked = await page.evaluate(() => { const b = document.querySelector('#openSettings'); if (!b) return false; b.click(); return true; });
await new Promise((r) => setTimeout(r, 2000));
const state = await page.evaluate(() => ({
  settingsHidden: document.querySelector('#vSettings') ? document.querySelector('#vSettings').hidden : 'missing',
  bodyText: (document.querySelector('#setBody') || {}).textContent?.slice(0, 120),
  hasPriv: !!document.querySelector('#setPriv'),
}));
console.log(JSON.stringify({ hasBtn, clicked, state, errs: errs.slice(0, 4) }, null, 1));
await page.screenshot({ path: '/downloads/lz-120-settings.png', fullPage: true });
await browser.close();
