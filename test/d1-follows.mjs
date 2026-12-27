import { readFile } from 'node:fs/promises';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const q = async (sql) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql }),
  });
  const j = await r.json();
  return j.success ? j.result[0].results : { err: JSON.stringify(j.errors).slice(0, 140) };
};
console.log('follows rows', JSON.stringify(await q('SELECT uid,target FROM follows LIMIT 10')));
console.log('kv fg keys', JSON.stringify(await q("SELECT key FROM kvstore WHERE key LIKE 'fg:%' OR key LIKE 'fr:%' LIMIT 10")));
