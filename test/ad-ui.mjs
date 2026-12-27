import { readFile } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const d1 = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 160));
  return j.result;
};

// one test ad, every 2 videos so it shows up fast in the test
await d1('DELETE FROM ads WHERE id=?', ['adtest01']);
await d1('INSERT INTO ads (id,title,body,cta,url,img,color,every_n,active,imps,clicks,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
  ['adtest01', 'منصة بلس للدروس', 'أول إعلان على بلس — شكله من القالب اللي هيحدده صاحب المنصة.', 'اعرف أكتر', '', '', '#FF0004', 2, 1, 0, 0, Date.now()]);

const B = 'https://lahza-20n.pages.dev';
const lg = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'sea2078', pass: 'test1234' }) });
const ck = (lg.headers.get('set-cookie') || '').split(';')[0];
const [n1, ...r1] = ck.split('=');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.setCookie({ name: n1, value: r1.join('='), domain: 'lahza-20n.pages.dev', path: '/' });
await page.goto(B, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2400));
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /سيبها دلوقتي/.test(x.textContent)); if (b) b.click(); });
await new Promise((r) => setTimeout(r, 2500));
const info = await page.evaluate(() => {
  const ads = [...document.querySelectorAll('.adItem')];
  if (!ads.length) return { count: 0 };
  ads[0].scrollIntoView({ block: 'center' });
  return { count: ads.length, tag: ads[0].querySelector('.adTag')?.textContent, title: ads[0].querySelector('h3')?.textContent };
});
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: '/downloads/lz-122-ad-slide.png' });
const counts = await d1('SELECT id, imps, clicks FROM ads WHERE id=?', ['adtest01']);
console.log(JSON.stringify({ info, db: counts[0].results, errs }, null, 1));
await browser.close();
