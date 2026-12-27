// Sets a fresh password for an account: writes it to a file (never printed), updates D1,
// and proves the login works. The file is then handed to the vault by the caller.
import { readFile, writeFile } from 'node:fs/promises';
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

const alpha = 'abcdefghijkmnopqrstuvwxyz';
const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const digits = '23456789';
const pick = (set) => set[crypto.randomInt(set.length)];
const makePass = () => {
  let s = pick(upper);
  for (let i = 0; i < 9; i++) s += pick(alpha + digits);
  s += pick(upper) + pick(digits) + pick(digits);
  return s; // 13 chars, letters + digits only, no symbols
};

const handle = process.argv[2];
if (!handle) throw new Error('handle required');
const row = (await q('SELECT id,handle,phone FROM users WHERE handle=?', [handle])).results[0];
if (!row) throw new Error('no such user');

const pass = makePass();
const salt = b64u(crypto.randomBytes(16));
const hash = hashPass(pass, salt);
await q('UPDATE users SET salt=?, pass=? WHERE id=?', [salt, hash, row.id]);
const path = '/downloads/pw-' + handle.replace(/[^a-z0-9._-]/gi, '_') + '.txt';
await writeFile(path, pass + '\n', { mode: 0o600 });

const B = 'https://lahza-20n.pages.dev';
const id = row.phone || handle;
const lr = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, pass }) });
const body = await lr.json().catch(() => ({}));
console.log(JSON.stringify({ handle, login_id: id, status: lr.status, user: body.user && body.user.handle, pw_file: path }));
