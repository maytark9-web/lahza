import { readFile } from 'node:fs/promises';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const before = JSON.parse(await readFile('/tmp/pages-config-before.json', 'utf8')).result;
const dc = before.deployment_configs || {};

const build = (cfg) => {
  const out = { ...(cfg || {}) };
  out.d1_databases = { ...(out.d1_databases || {}), DB: { id: DB } };
  return out;
};

const body = {
  deployment_configs: {
    production: build(dc.production),
    preview: build(dc.preview),
  },
};

const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/pages/projects/lahza`, {
  method: 'PATCH',
  headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const j = await r.json();
console.log('patch success:', j.success, JSON.stringify(j.errors || []).slice(0, 200));
if (j.success) {
  const p = j.result.deployment_configs;
  console.log('prod d1:', JSON.stringify(p.production.d1_databases));
  console.log('prod kv:', JSON.stringify(p.production.kv_namespaces));
  console.log('prod vars:', JSON.stringify(Object.fromEntries(Object.entries(p.production.env_vars || {}).map(([k, v]) => [k, v.type]))));
}
