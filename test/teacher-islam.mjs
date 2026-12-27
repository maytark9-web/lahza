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
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 200));
  return j.result[0];
};

const PHONE = '01140926549';
const NAME = 'مستر إسلام رشدي';
const PASS = 'Eslam Roshdy';

// PBKDF2 12000 / SHA-256 / 256-bit, same as lib.js hashPass
const b64u = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uDec = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const hashPass = (pass, salt) => b64u(crypto.pbkdf2Sync(pass, b64uDec(salt), 12000, 32, 'sha256'));
const newSalt = () => b64u(crypto.randomBytes(16));

console.log('-- existing --');
console.log(JSON.stringify((await q("SELECT id,handle,name,bm,phone,teacher,av FROM users WHERE handle='islamroshdy3'")).results));
console.log('-- phone clashes --');
console.log(JSON.stringify((await q('SELECT id,handle,phone FROM users WHERE phone=?', [PHONE])).results));
console.log(JSON.stringify((await q('SELECT ident,uid FROM identifiers WHERE ident=?', [PHONE])).results));

const row = (await q("SELECT id,handle,name,salt,pass,av FROM users WHERE handle='islamroshdy3'")).results[0];
if (!row) throw new Error('no islamroshdy3');
const salt = newSalt();
const pass = hashPass(PASS, salt);

await q("UPDATE users SET name=?, bm='gold', teacher=1, phone=?, salt=?, pass=? WHERE id=?", [NAME, PHONE, salt, pass, row.id]);
await q('INSERT OR REPLACE INTO identifiers (ident,kind,uid,created) VALUES (?,?,?,?)', [PHONE, 'phone', row.id, Date.now()]);

console.log('-- after --');
console.log(JSON.stringify((await q('SELECT id,handle,name,bm,phone,teacher,av FROM users WHERE id=?', [row.id])).results));
console.log(JSON.stringify((await q('SELECT ident,kind,uid FROM identifiers WHERE uid=?', [row.id])).results));
console.log('passhash', pass, 'salt', salt);
