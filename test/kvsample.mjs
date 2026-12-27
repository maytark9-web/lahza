import { readFile } from 'node:fs/promises';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const NS = '19b5c8f5bf54487d9d3351d99fccaa8f';
const keys = (await readFile('/tmp/keys.txt', 'utf8')).trim().split('\n');
const want = ['u:', 'v:', 'cm:', 'fg:', 'fr:', 'nt:', 'L:', 'S:', 'C:', 'uv:', 'V:', 'sq:', 'vl', 'reps', 'admin'];
const pick = want.map((p) => keys.find((k) => k.startsWith(p))).filter(Boolean);
for (const k of pick) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${NS}/values/${encodeURIComponent(k)}`, { headers: { Authorization: `Bearer ${TOK}` } });
  const t = await r.text();
  console.log('==', k, '->', t.slice(0, 320));
}
