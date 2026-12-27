import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const lg = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'sea2078', pass: 'test1234' }) });
const ck = (lg.headers.get('set-cookie') || '').split(';')[0];
const [n1, ...r1] = ck.split('=');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.setCookie({ name: n1, value: r1.join('='), domain: 'lahza-20n.pages.dev', path: '/' });
await page.goto(B, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2200));
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /سيبها دلوقتي/.test(x.textContent)); if (b) b.click(); });
await new Promise((r) => setTimeout(r, 700));
await page.evaluate(() => { const t = document.querySelector('#tabbar button[data-go="profile"]'); if (t) t.click(); });
await new Promise((r) => setTimeout(r, 1500));
await page.evaluate(() => { const b = document.querySelector('#openSettings'); if (b) b.click(); });
await new Promise((r) => setTimeout(r, 1800));
const open = await page.evaluate(() => ({ view: !document.querySelector('#vSettings').hidden, sections: [...document.querySelectorAll('#setBody .setH')].map((h) => h.textContent.trim()) }));
await page.screenshot({ path: '/downloads/lz-120-settings.png', fullPage: true });

// change a setting: private account ON + blocked word
await page.evaluate(() => { const c = document.querySelector('#setPriv'); if (!c.checked) c.click(); });
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => { const k = document.querySelector('#setKw'); k.value = 'كلمة ممنوعة'; k.dispatchEvent(new Event('change')); });
await new Promise((r) => setTimeout(r, 1500));

// reload the page and read the values back from the server
const check = await page.evaluate(async () => {
  const r = await fetch('/api/settings', { credentials: 'same-origin' });
  return await r.json();
});
console.log(JSON.stringify({ open, after: { priv: check.priv, keywords: check.prefs && check.prefs.keywords } }, null, 1));
await page.evaluate(() => { const b = document.querySelector('#setBack'); if (b) b.click(); });
await new Promise((r) => setTimeout(r, 900));
await page.evaluate(() => { const b = document.querySelector('#openSettings'); if (b) b.click(); });
await new Promise((r) => setTimeout(r, 1500));
const persistedUi = await page.evaluate(() => ({ privChecked: document.querySelector('#setPriv').checked, kw: document.querySelector('#setKw').value }));
console.log('ui after reopen:', JSON.stringify(persistedUi));
await page.screenshot({ path: '/downloads/lz-121-settings-persisted.png', fullPage: true });
await browser.close();
