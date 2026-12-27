// Creates the five partner accounts, sets avatar + manual badge, verifies the public profile.
// Run at/after 02:00 Cairo (KV daily write limit resets 00:00 UTC).
import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const B = 'https://lahza-20n.pages.dev';
const ACC = '1deda2e28b5b877db23da901316967cb';
const KVNS = '19b5c8f5bf54487d9d3351d99fccaa8f';
const CF = (await readFile('/home/sandbox/.vault/cloudflare-api-token-677521/password', 'utf8')).trim();

const ACCOUNTS = [
  { h: 'instinct', n: 'Instinct', bm: 'gold', av: '.instinct-avatar.txt' },
  { h: 'I_number_1', n: 'Ibrahim', bm: 'blue', av: '.inum1-avatar.txt' },
  { h: 'islamroshdy3', n: 'Islam Roshdy', bm: 'blue', av: '.islam-avatar.txt' },
  { h: 'mr..bakr.fahmy', n: 'Mr. Bakr fahmy', bm: 'blue', av: '.bakr-avatar.txt' },
  { h: 'mohamed.ibrahim393', n: 'العميد أ/ محمد ابراهيم', bm: 'blue', av: '.ibrahim393-avatar.txt' },
];

const kvPut = async (key, value) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${KVNS}/values/${encodeURIComponent(key)}`, {
    method: 'PUT', headers: { Authorization: `Bearer ${CF}`, 'Content-Type': 'text/plain' }, body: JSON.stringify(value),
  });
  const j = await r.json();
  if (!j.success) throw new Error('kv put ' + key + ': ' + JSON.stringify(j.errors));
};
const kvGet = async (key) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${KVNS}/values/${encodeURIComponent(key)}`, { headers: { Authorization: `Bearer ${CF}` } });
  if (!r.ok) return null;
  return r.json();
};

const out = [];
for (const a of ACCOUNTS) {
  const pass = randomBytes(9).toString('base64url');
  const s = await fetch(B + '/api/signup', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ handle: a.h, name: a.n, pass }),
  });
  const sj = await s.json();
  if (!s.ok) {
    if (/محجوز/.test(sj.error || '')) { out.push({ ...a, status: 'exists' }); continue; }
    out.push({ ...a, status: 'failed', error: sj.error });
    continue;
  }
  const cookie = (s.headers.get('set-cookie') || '').split(';')[0];
  const uid = sj.user.id;
  // avatar
  const av = (await readFile(a.av, 'utf8')).trim();
  const ar = await fetch(B + '/api/avatar', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ data: av }) });
  const aj = await ar.json();
  // badge (manual bm field, set straight in KV)
  const u = await kvGet('u:' + uid);
  if (u) { u.bm = a.bm; await kvPut('u:' + uid, u); }
  out.push({ ...a, status: 'created', uid, pass, avatar: ar.ok, avatarError: ar.ok ? undefined : aj.error });
}

await writeFile('/workspace/lahza/.accounts.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.map(({ pass, ...r }) => r)));

// verify public profiles + screenshots
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] });
for (const a of ACCOUNTS) {
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(B + '/?u=' + encodeURIComponent(a.h), { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 1800));
  const st = await page.evaluate(() => ({
    name: document.querySelector('#pName')?.textContent?.trim(),
    handle: document.querySelector('#pHandle')?.textContent?.trim(),
    badge: document.querySelector('#pBadge, .vBadge')?.className,
  }));
  console.log(a.h, JSON.stringify(st));
  await page.screenshot({ path: `/downloads/acc-${a.h.replace(/\./g, '_')}.png` });
  await page.close();
}
await browser.close();
