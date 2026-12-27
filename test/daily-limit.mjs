import puppeteer from 'puppeteer-core';
const B = 'https://lahza-20n.pages.dev';
const lg = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: 'sea2078', pass: 'test1234' }) });
const ck = (lg.headers.get('set-cookie') || '').split(';')[0];
const [n1, ...r1] = ck.split('=');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.setCookie({ name: n1, value: r1.join('='), domain: 'lahza-20n.pages.dev', path: '/' });
await page.goto(B, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2200));
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /سيبها دلوقتي/.test(x.textContent)); if (b) b.click(); });
await new Promise((r) => setTimeout(r, 700));
await page.evaluate(() => document.querySelector('#tabbar button[data-go="upload"]').click());
await new Promise((r) => setTimeout(r, 800));
const inp = await page.$('#cFile');
await inp.uploadFile('/downloads/mg-test.mp4');
await new Promise((r) => setTimeout(r, 3500));
await page.evaluate(() => { document.querySelector('#cCap').value = 'اختبار رسالة الحد اليومي'; document.querySelector('#cMusic').click(); });
await new Promise((r) => setTimeout(r, 400));
await page.evaluate(() => document.querySelector('#cGo').click());
await new Promise((r) => setTimeout(r, 4000));

const state = await page.evaluate(() => {
  const n = document.querySelector('#cDaily');
  const toastEl = document.querySelector('#toast');
  return {
    note: n && !n.hidden ? n.textContent.trim() : null,
    noteStyled: n ? getComputedStyle(n).borderColor : null,
    toast: toastEl && !toastEl.hidden ? toastEl.textContent.trim() : null,
    captionKept: document.querySelector('#cCap').value,
    composerOpen: !document.querySelector('#composer').hidden,
    editVisible: !document.querySelector('#cEdit').hidden,
    publishEnabled: !document.querySelector('#cGo').disabled,
    bodyHasRaw: /KV put|limit exceeded|Cloudflare/i.test(document.body.innerText),
  };
});
console.log(JSON.stringify(state, null, 1));
await page.screenshot({ path: '/downloads/lz-117-daily-limit.png' });

// a like should also come back in Arabic, never raw
const like = await page.evaluate(async () => {
  try {
    const r = await fetch('/api/video/2kj85brdf8/like', { method: 'POST' });
    return { status: r.status, body: await r.text() };
  } catch (e) { return { err: String(e) }; }
});
console.log('like ->', JSON.stringify(like));
await browser.close();
