import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// fresh account so nothing real is touched
const handle = 'pwtest' + Math.floor(Math.random() * 9000);
const su = await fetch(B + '/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'اختبار باسورد', handle, pass: 'first123' }) });
const cookie = (su.headers.get('set-cookie') || '').split(';')[0];
console.log('signup', su.status, handle);
await wait(2500);

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const [n1, ...r1] = cookie.split('=');
await page.setCookie({ name: n1, value: r1.join('='), domain: 'lahza-20n.pages.dev', path: '/' });
await page.goto(B, { waitUntil: 'networkidle2' });
await wait(2200);
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /سيبها دلوقتي/.test(x.textContent)); if (b) b.click(); });
await wait(600);
await page.evaluate(() => { const t = document.querySelector('#tabbar button[data-go="profile"]'); if (t) t.click(); });
await wait(1500);
await page.evaluate(() => document.querySelector('#openSettings').click());
await wait(1800);

// wrong current password first
await page.evaluate(() => {
  document.querySelector('#setPwCur').value = 'wrongpass';
  document.querySelector('#setPwNew').value = 'second123';
  document.querySelector('#setPwNew2').value = 'second123';
  document.querySelector('#setPwGo').click();
});
await wait(1500);
const wrongMsg = await page.evaluate(() => document.querySelector('#setPwMsg').textContent);

// correct change
await page.evaluate(() => {
  document.querySelector('#setPwCur').value = 'first123';
  document.querySelector('#setPwNew').value = 'second123';
  document.querySelector('#setPwNew2').value = 'second123';
  document.querySelector('#setPwGo').click();
});
await wait(1800);
const okMsg = await page.evaluate(() => document.querySelector('#setPwMsg').textContent);
const stillIn = await page.evaluate(async () => (await fetch('/api/settings', { credentials: 'same-origin' })).status);
await page.screenshot({ path: '/downloads/lz-123-password.png', fullPage: false });
await browser.close();

// old password must fail, new must work
const login = async (pass) => {
  const r = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: handle, pass }) });
  return r.status;
};
await wait(3000);
const oldPw = await login('first123');
await wait(3500);
const newPw = await login('second123');
console.log(JSON.stringify({ wrongMsg, okMsg, sessionStillValid: stillIn, oldPassword: oldPw, newPassword: newPw }, null, 1));
