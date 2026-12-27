import { readFile } from 'node:fs/promises';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const d1 = async (sql) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql }),
  });
  const j = await r.json();
  return j.success ? 'ok' : JSON.stringify(j.errors).slice(0, 120);
};
for (const q of [
  "ALTER TABLE users ADD COLUMN priv INTEGER DEFAULT 0",
  "ALTER TABLE users ADD COLUMN cmt_who TEXT DEFAULT 'all'",
  "ALTER TABLE users ADD COLUMN dm_who TEXT DEFAULT 'all'",
  'ALTER TABLE users ADD COLUMN prefs TEXT',
]) console.log(q.slice(0, 44), await d1(q));
