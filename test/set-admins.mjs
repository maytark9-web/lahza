import { readFile } from 'node:fs/promises';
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
  return j.result[0].results;
};
const users = await q('SELECT id,handle FROM users');
const idOf = (h) => (users.find((u) => u.handle === h) || {}).id;
const admins = [idOf('i_number_1'), idOf('instinct')].filter(Boolean);
const val = JSON.stringify(admins);
await q("INSERT INTO kvstore (key,val,updated) VALUES ('admins',?,?) ON CONFLICT(key) DO UPDATE SET val=excluded.val, updated=excluded.updated", [val, Date.now()]);
await q("INSERT INTO kvstore (key,val,updated) VALUES ('admin',?,?) ON CONFLICT(key) DO UPDATE SET val=excluded.val, updated=excluded.updated", [JSON.stringify(idOf('i_number_1')), Date.now()]);
console.log('admins set:', val, 'users:', users.map((u) => u.handle).join(','));
