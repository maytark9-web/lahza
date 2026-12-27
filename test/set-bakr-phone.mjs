import { readFile } from 'node:fs/promises';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const d1 = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 200));
  return j.result;
};
const phoneKey = (v) => {
  let d = String(v || '').replace(/[^0-9]/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('20') && d.length === 12) d = '0' + d.slice(2);
  return d;
};
const raw = '+20 11 51790924';
const key = phoneKey(raw);
const taken = await d1('SELECT handle FROM users WHERE phone=?', [key]);
console.log('normalised', key, 'taken by', JSON.stringify(taken[0].results));
if (!taken[0].results.length) {
  await d1('UPDATE users SET phone=? WHERE handle=?', [key, 'mr..bakr.fahmy']);
}
const row = await d1('SELECT handle, phone, bm FROM users WHERE handle=?', ['mr..bakr.fahmy']);
console.log(JSON.stringify(row[0].results));
