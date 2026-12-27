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
  return j.success ? 'ok' : JSON.stringify(j.errors).slice(0, 140);
};
console.log(await d1(`CREATE TABLE IF NOT EXISTS ads (
  id TEXT PRIMARY KEY, title TEXT, body TEXT, cta TEXT, url TEXT, img TEXT,
  color TEXT DEFAULT '#FF0004', every_n INTEGER DEFAULT 5, active INTEGER DEFAULT 1,
  imps INTEGER DEFAULT 0, clicks INTEGER DEFAULT 0, created INTEGER
)`));
console.log(await d1('CREATE INDEX IF NOT EXISTS idx_ads_active ON ads(active, created DESC)'));
const rows = await d1('SELECT count(*) AS n FROM ads');
console.log(JSON.stringify(rows));
