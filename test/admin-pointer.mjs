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
  return j.success ? j.result[0].results : { err: JSON.stringify(j.errors).slice(0, 120) };
};
const kvGet = async (key) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${NS}/values/${encodeURIComponent(key)}`, { headers: { Authorization: `Bearer ${TOK}` } });
  if (!r.ok) return null;
  return await r.text();
};
const raw = await d1('SELECT id,handle,name FROM users'); const users = Array.isArray(raw) ? raw : (console.log('d1 err', JSON.stringify(raw)), []);
console.log('users:', users.map((u) => u.handle + '(' + u.id + ')').join(', '));
const admin = await kvGet('admin');
console.log('KV admin pointer:', admin);
const adminD1 = (await d1("SELECT val FROM kvstore WHERE key='admin'")).results[0];
console.log('D1 admin pointer:', adminD1 ? adminD1.val : 'none');
const vl = (await d1("SELECT val FROM kvstore WHERE key='vl'")).results[0];
console.log('vl:', vl ? String(vl.val).slice(0, 80) : 'none');
