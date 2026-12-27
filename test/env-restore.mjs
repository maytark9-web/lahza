import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const GH = (await readFile('/home/sandbox/.vault/github-deploy-token-78c715/password', 'utf8')).trim();
const AI = (await readFile('/home/sandbox/.vault/ai-api-key-e6ab90/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';

const before = JSON.parse(await readFile('/tmp/pages-config-before.json', 'utf8')).result;
const dc = before.deployment_configs || {};
const prod = { ...(dc.production || {}) };
const prev = { ...(dc.preview || {}) };

const env = {
  ...(prod.env_vars || {}),
  GEMINI_KEY: { type: 'secret_text', value: AI },
  GH_TOKEN: { type: 'secret_text', value: GH },
  SESSION_SECRET: { type: 'secret_text', value: randomBytes(24).toString('base64url') },
};
prod.env_vars = env;
prod.kv_namespaces = prod.kv_namespaces || { KV: { namespace_id: '19b5c8f5bf54487d9d3351d99fccaa8f' } };
prod.d1_databases = { DB: { id: DB } };
prev.d1_databases = { DB: { id: DB } };

const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/pages/projects/lahza`, {
  method: 'PATCH',
  headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ deployment_configs: { production: prod, preview: prev } }),
});
const j = await r.json();
console.log('restore success:', j.success, JSON.stringify(j.errors || []).slice(0, 200));
if (j.success) {
  const p = j.result.deployment_configs.production;
  console.log('vars:', JSON.stringify(Object.fromEntries(Object.entries(p.env_vars).map(([k, v]) => [k, v.type + (v.value ? '+value' : '')]))));
  console.log('kv:', JSON.stringify(p.kv_namespaces), 'd1:', JSON.stringify(p.d1_databases));
}
