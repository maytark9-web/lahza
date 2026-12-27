import { readFile } from 'node:fs/promises';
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
const phoneKey = (v) => {
  let d = String(v || '').replace(/[^0-9]/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('20') && d.length === 12) d = '0' + d.slice(2);
  return d;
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

await d1('CREATE TABLE IF NOT EXISTS identifiers (ident TEXT PRIMARY KEY, kind TEXT, uid TEXT, created INTEGER)');
await d1('CREATE INDEX IF NOT EXISTS idx_identifiers_uid ON identifiers(uid)');

// backfill from the single phone/email columns
await d1("INSERT OR IGNORE INTO identifiers (ident,kind,uid,created) SELECT phone,'phone',id,created FROM users WHERE phone IS NOT NULL AND phone<>''");
await d1("INSERT OR IGNORE INTO identifiers (ident,kind,uid,created) SELECT lower(email),'email',id,created FROM users WHERE email IS NOT NULL AND email<>''");
const count = await d1('SELECT count(*) AS n FROM identifiers');
console.log('identifiers rows', JSON.stringify(count[0].results));

// the centre account
const acc = await d1('SELECT id, handle, bm FROM users WHERE handle=?', ['saydkhairy']);
const uid = acc[0].results[0].id;
const salt = b64(randomBytes(16));
const pass = process.env.CENTER_PASS;
const hash = await hashPass(pass, salt);
await d1('UPDATE users SET name=?, salt=?, pass=?, bm=? WHERE id=?', ['سنتر الانشا عشرين', salt, hash, 'gold', uid]);

const numbers = ['01150211397', '01151578777', '01151588990', '01146223650'];
for (const n of numbers) {
  const key = phoneKey(n);
  const other = await d1('SELECT uid FROM identifiers WHERE ident=?', [key]);
  if (other[0].results.length && other[0].results[0].uid !== uid) {
    console.log('WARNING already used by another account:', key, other[0].results[0].uid);
    continue;
  }
  await d1('INSERT OR REPLACE INTO identifiers (ident,kind,uid,created) VALUES (?,?,?,?)', [key, 'phone', uid, Date.now()]);
}
const rows = await d1('SELECT ident, uid FROM identifiers WHERE uid=?', [uid]);
console.log('account', uid, 'identifiers:', JSON.stringify(rows[0].results));
