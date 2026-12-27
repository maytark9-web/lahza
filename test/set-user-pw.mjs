import { readFile } from 'node:fs/promises';
import crypto from 'node:crypto';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const q = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 160));
  return j.result[0];
};
const b64u = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uDec = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const hashPass = (pass, salt) => b64u(crypto.pbkdf2Sync(pass, b64uDec(salt), 12000, 32, 'sha256'));

const handle = process.argv[2];
const pass = process.argv[3];
if (!handle || !pass) throw new Error('handle and password required');
const row = (await q('SELECT id,handle,phone FROM users WHERE handle=?', [handle])).results[0];
if (!row) throw new Error('no user');
const salt = b64u(crypto.randomBytes(16));
await q('UPDATE users SET salt=?, pass=? WHERE id=?', [salt, hashPass(pass, salt), row.id]);

const B = 'https://lahza-20n.pages.dev';
const id = row.phone || handle;
const lr = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, pass }) });
const body = await lr.json().catch(() => ({}));
const bad = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, pass: pass + 'x' }) });
console.log(JSON.stringify({ handle, login_id: id, status: lr.status, user: body.user && body.user.handle, wrong_pass_status: bad.status }));
