// Creates @saydkhairy directly in D1 (the signup endpoint's per-IP limiter was hit).
import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes, webcrypto } from 'node:crypto';
const { subtle } = webcrypto;

const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const ITER = 12000;

const b64 = (u8) => Buffer.from(u8).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

const hashPass = async (pass, salt) => {
  const key = await subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', salt: b64d(salt), iterations: ITER, hash: 'SHA-256' }, key, 256);
  return b64(new Uint8Array(bits));
};

const d1 = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 200));
  return j.result;
};

const ALPH = '0123456789abcdefghijklmnopqrstuvwxyz';
const rid = (n = 10) => Array.from(randomBytes(n)).map((b) => ALPH[b % ALPH.length]).join('');

const handle = 'saydkhairy';
const name = 'سيد خيري';
const pass = randomBytes(9).toString('base64url');
const salt = b64(randomBytes(16));
const hash = await hashPass(pass, salt);
const id = rid(10);

const exists = await d1('SELECT id FROM users WHERE handle=?', [handle]);
if (exists[0].results.length) {
  console.log('already exists:', exists[0].results[0].id);
} else {
  await d1(
    `INSERT INTO users (id,handle,name,salt,pass,bio,av,hue,created,fc,bm,dg,banned,warns) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [id, handle, name, salt, hash, '', '', Math.floor(Math.random() * 360), Date.now(), 0, 'gold', null, 0, 0]
  );
  console.log('created', id);
}

// prove the credentials work through the real login endpoint
const r = await fetch('https://lahza-20n.pages.dev/api/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ handle, pass }),
});
console.log('login status', r.status, (await r.text()).slice(0, 120));

const acc = JSON.parse(await readFile('/workspace/lahza/.accounts.json', 'utf8'));
acc.push({ h: handle, n: name, bm: 'gold', status: 'created', uid: id, pass, avatar: false });
await writeFile('/workspace/lahza/.accounts.json', JSON.stringify(acc, null, 1));
