import { readFile } from 'node:fs/promises';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const NS = '19b5c8f5bf54487d9d3351d99fccaa8f';
const d1 = async (sql) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql }),
  });
  const j = await r.json();
  return j.success ? j.result[0].results : { err: JSON.stringify(j.errors).slice(0, 150) };
};
const kvGet = async (key) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${NS}/values/${encodeURIComponent(key)}`, { headers: { Authorization: `Bearer ${TOK}` } });
  if (!r.ok) return null;
  return await r.text();
};
console.log('kvstore v:nghrfj92jd ->', JSON.stringify(await d1("SELECT key FROM kvstore WHERE key='v:nghrfj92jd'")));
console.log('kvstore VINDEX ->', JSON.stringify(await d1("SELECT val FROM kvstore WHERE key='VINDEX'")));
console.log('kvstore keys sample ->', JSON.stringify(await d1("SELECT key FROM kvstore ORDER BY key LIMIT 20")));
const kvi = await kvGet('VINDEX');
console.log('KV VINDEX ->', kvi ? kvi.slice(0, 200) : 'null');
const kvv = await kvGet('v:nghrfj92jd');
console.log('KV v: doc ->', kvv ? kvv.slice(0, 120) : 'null');
console.log('KV uv:islam ->', (await kvGet('uv:t71ahxc4vw')) ? 'present' : 'null');
