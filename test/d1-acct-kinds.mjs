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
  if (!j.success) return { err: JSON.stringify(j.errors).slice(0, 120) };
  return j.result[0];
};
console.log('center col:', JSON.stringify(await q('ALTER TABLE users ADD COLUMN center INTEGER DEFAULT 0')).slice(0, 120));
await q("UPDATE users SET teacher=1 WHERE handle IN ('mr..bakr.fahmy','mohamed.ibrahim393','islamroshdy3')");
await q("UPDATE users SET center=1, teacher=0 WHERE handle='saydkhairy'");
console.log(JSON.stringify((await q("SELECT handle,name,bm,teacher,center FROM users WHERE handle IN ('mr..bakr.fahmy','mohamed.ibrahim393','islamroshdy3','saydkhairy')")).results, null, 1));
