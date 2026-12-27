import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(B, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1500));
const login = await page.evaluate(() => ({
  label: document.querySelector('label.fld span')?.textContent?.trim(),
  ph: document.querySelector('#aHandle')?.placeholder,
}));
await page.screenshot({ path: '/downloads/lz-118-login-field.png' });
await page.evaluate(() => document.querySelector('#authSeg button[data-mode="up"]').click());
await new Promise((r) => setTimeout(r, 600));
const up = await page.evaluate(() => ({
  label: document.querySelector('label.fld span')?.textContent?.trim(),
  nameVisible: !document.querySelector('#fldName').hidden,
}));
await page.screenshot({ path: '/downloads/lz-119-signup-field.png' });
console.log(JSON.stringify({ login, up }));
await browser.close();
