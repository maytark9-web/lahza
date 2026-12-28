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
const rows = await q("SELECT key,val FROM kvstore WHERE key LIKE 'v:%'");
let fixed = 0;
for (const row of rows) {
  let d;
  try { d = JSON.parse(row.val); } catch (e) { continue; }
  if (!d || d.src !== 'telegram') continue;
  if (!d.overlay || d.overlay.pos === 'mid') continue;
  d.overlay.pos = 'mid';
  await q("INSERT INTO kvstore (key,val,updated) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET val=excluded.val, updated=excluded.updated", [row.key, JSON.stringify(d), Date.now()]);
  fixed++;
}
console.log('overlay position fixed on', fixed, 'imported posts');
