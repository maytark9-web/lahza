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
  return j.success ? j.result[0] : { err: JSON.stringify(j.errors).slice(0, 160) };
};
const ddl = [
  'CREATE TABLE IF NOT EXISTS kvstore (key TEXT PRIMARY KEY, val TEXT, updated INTEGER)',
  'CREATE INDEX IF NOT EXISTS kvstore_updated ON kvstore(updated)',
  'ALTER TABLE videos ADD COLUMN type TEXT',
  'ALTER TABLE videos ADD COLUMN imgs TEXT',
];
for (const s of ddl) {
  const r = await q(s);
  console.log(s.slice(0, 46), '->', r.err || 'ok');
}
console.log(JSON.stringify((await q("SELECT name FROM sqlite_master WHERE type='table' AND name='kvstore'")).results));
