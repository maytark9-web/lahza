import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const lg = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: 'sea2078', pass: 'test1234' }) });
const ck = (lg.headers.get('set-cookie') || '').split(';')[0];
const [n1, ...r1] = ck.split('=');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 4, isMobile: true, hasTouch: true });
await page.setCookie({ name: n1, value: r1.join('='), domain: 'lahza-20n.pages.dev', path: '/' });
await page.goto(B, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2500));
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /سيبها دلوقتي/.test(x.textContent)); if (b) b.click(); });
await new Promise((r) => setTimeout(r, 1200));

// what the DOM actually resolves for the avatar
const info = await page.evaluate(() => {
  const img = document.querySelector('.dFace');
  if (!img) return null;
  const r = img.getBoundingClientRect();
  return { src: img.currentSrc || img.src, natural: img.naturalWidth + 'x' + img.naturalHeight, box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] };
});
console.log('avatar element:', JSON.stringify(info));
if (info) {
  const [x, y, w, h] = info.box;
  await page.screenshot({ path: '/downloads/lz-115-avatar-crop.png', clip: { x: Math.max(0, x - 6), y: Math.max(0, y - 6), width: w + 12, height: h + 12 } });
}

// the served asset, rendered large, for comparison
const p2 = await browser.newPage();
await p2.setViewport({ width: 420, height: 420, deviceScaleFactor: 2 });
await p2.setContent('<body style="margin:0;background:#111;display:grid;place-items:center;height:100vh"><img src="' + B + '/av-n.jpg" style="width:360px;height:360px;object-fit:cover"></body>');
await new Promise((r) => setTimeout(r, 900));
await p2.screenshot({ path: '/downloads/lz-116-served-neutral.png' });
await browser.close();
