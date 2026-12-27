// Sets each account's password to the new random one the vault will hold.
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

const map = {
  instinct: 'instinct',
  i_number_1: 'i_number_1',
  islamroshdy3: 'islamroshdy3',
  'mr..bakr.fahmy': 'mr__bakr_fahmy',
  'mohamed.ibrahim393': 'mohamed_ibrahim393',
  saydkhairy: 'saydkhairy',
};

const results = [];
for (const [handle, file] of Object.entries(map)) {
  const pass = (await readFile(`/tmp/pw/${file}.txt`, 'utf8')).trim();
  const salt = b64(randomBytes(16));
  const hash = await hashPass(pass, salt);
  await d1('UPDATE users SET salt=?, pass=? WHERE handle=?', [salt, hash, handle]);
  const r = await fetch('https://lahza-20n.pages.dev/api/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ handle, pass }),
  });
  results.push({ handle, login: r.status });
  console.log(handle, 'login', r.status);
}
await writeFile('/tmp/rotate-result.json', JSON.stringify(results, null, 1));
