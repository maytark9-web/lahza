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
  return j.success ? j.result[0].results : { err: JSON.stringify(j.errors).slice(0, 140) };
};
console.log('add column:', JSON.stringify(await q('ALTER TABLE users ADD COLUMN rank TEXT')).slice(0, 90));
await q("UPDATE users SET rank='senior', teacher=1 WHERE handle IN ('islamroshdy3','mr..bakr.fahmy')");
console.log(JSON.stringify(await q('SELECT handle,teacher,center,rank,bm FROM users ORDER BY handle')));
