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
  if (!j.success) return { err: JSON.stringify(j.errors).slice(0, 160) };
  return j.result[0];
};
const POST = 'nghrfj92jd';
const ISLAM = 't71ahxc4vw';

console.log('v doc', JSON.stringify(await q('DELETE FROM kvstore WHERE key=?', ['v:' + POST])));
console.log('uv list', JSON.stringify(await q("INSERT INTO kvstore (key,val,updated) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET val=excluded.val, updated=excluded.updated", ['uv:' + ISLAM, '[]', Date.now()])));
console.log('videos row', JSON.stringify(await q('DELETE FROM videos WHERE id=?', [POST])));
for (const t of ['comments', 'likes', 'saves', 'views', 'reports', 'sweeps']) {
  await q(`DELETE FROM ${t} WHERE vid=?`, [POST]);
}
// leftover keys of deleted accounts/posts
const users = (await q('SELECT id FROM users')).results.map((x) => x.id);
const keep = new Set(users);
const all = (await q('SELECT key FROM kvstore')).results.map((r) => r.key);
const junk = all.filter((k) => {
  const i = k.indexOf(':');
  const p = k.slice(0, i + 1);
  const rest = k.slice(i + 1);
  if (p === 'V:') return true; // per-post counters we no longer serve
  if (['u:', 'uv:', 'fg:', 'fr:', 'lk:', 'sv:', 'blk:', 'nt:'].includes(p)) return !keep.has(rest);
  return false;
});
console.log('junk keys', junk.length, junk.join(','));
for (const k of junk) await q('DELETE FROM kvstore WHERE key=?', [k]);
const left = (await q('SELECT key FROM kvstore')).results.map((r) => r.key);
console.log('kvstore left', left.length, left.join(','));
console.log('users', (await q('SELECT count(*) n FROM users')).results[0].n, 'videos', (await q('SELECT count(*) n FROM videos')).results[0].n);
