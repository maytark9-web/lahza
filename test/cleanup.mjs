import { readFile, writeFile } from 'node:fs/promises';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const NS = '19b5c8f5bf54487d9d3351d99fccaa8f';
const APPLY = process.argv.includes('--apply');

const d1 = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 200));
  return j.result[0];
};

// ---- KV helpers (REST) ----
const kvList = async () => {
  const keys = [];
  let cursor = '';
  for (let i = 0; i < 40; i++) {
    const u = `https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${NS}/keys?limit=1000${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`;
    const r = await fetch(u, { headers: { Authorization: `Bearer ${TOK}` } });
    const j = await r.json();
    if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 160));
    keys.push(...j.result.map((k) => k.name));
    if (!j.result_info || !j.result_info.cursor) break;
    cursor = j.result_info.cursor;
  }
  return keys;
};
const kvGet = async (key) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${NS}/values/${encodeURIComponent(key)}`, { headers: { Authorization: `Bearer ${TOK}` } });
  if (!r.ok) return null;
  const t = await r.text();
  try { return JSON.parse(t); } catch { return t; }
};
const kvDel = async (keys) => {
  for (let i = 0; i < keys.length; i += 100) {
    const batch = keys.slice(i, i + 100);
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${NS}/bulk/delete`, {
      method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(batch),
    });
    const j = await r.json();
    if (!j.success) console.log('kv delete batch failed', JSON.stringify(j.errors).slice(0, 160));
  }
};

const KEEP = ['saydkhairy', 'islamroshdy3', 'mr..bakr.fahmy', 'mohamed.ibrahim393', 'instinct', 'i_number_1'];
const users = (await d1('SELECT id,handle,name FROM users')).results;
const del = users.filter((u) => !KEEP.includes(u.handle));
const delIds = new Set(del.map((u) => u.id));
console.log('accounts to delete:', del.length, 'keeping:', users.length - del.length);

// videos owned by them: D1 kvstore docs + KV v: docs
const kvKeys = await kvList();
const vKeys = kvKeys.filter((k) => k.startsWith('v:'));
const d1v = (await d1("SELECT key,val FROM kvstore WHERE key LIKE 'v:%'")).results || [];
const vids = new Set();
for (const row of d1v) {
  try { const d = JSON.parse(row.val); if (delIds.has(d.uid)) vids.add(d.id); } catch (e) {}
}
for (const k of vKeys) {
  const d = await kvGet(k);
  if (d && delIds.has(d.uid)) vids.add(d.id);
}
console.log('posts to delete:', vids.size, [...vids].join(','));

// the test photo post on a kept account is also test content: explicit list
const EXTRA_POSTS = ['nghrfj92jd'];
for (const p of EXTRA_POSTS) vids.add(p);
console.log('posts total to delete:', vids.size);

if (!APPLY) {
  console.log('DRY RUN. sample accounts:', del.slice(0, 8).map((u) => u.handle).join(', '));
  console.log('kv keys total:', kvKeys.length);
  process.exit(0);
}

// ---- delete posts ----
const perPost = ['L:', 'C:', 'V:', 'S:', 'cm:'];
const postKeys = [];
for (const id of vids) {
  postKeys.push('v:' + id);
  for (const p of perPost) postKeys.push(p + id);
}
await d1('DELETE FROM kvstore WHERE key IN (' + postKeys.map(() => '?').join(',') + ')', postKeys).catch(() => {});
for (const id of vids) {
  await d1('DELETE FROM videos WHERE id=?', [id]).catch(() => {});
  await d1('DELETE FROM comments WHERE vid=?', [id]).catch(() => {});
  await d1('DELETE FROM likes WHERE vid=?', [id]).catch(() => {});
  await d1('DELETE FROM saves WHERE vid=?', [id]).catch(() => {});
  await d1('DELETE FROM views WHERE vid=?', [id]).catch(() => {});
  await d1('DELETE FROM reports WHERE vid=?', [id]).catch(() => {});
  await d1('DELETE FROM sweeps WHERE vid=?', [id]).catch(() => {});
}
const kvDelPost = kvKeys.filter((k) => {
  const [p, id] = [k.slice(0, k.indexOf(':') + 1), k.slice(k.indexOf(':') + 1)];
  return ['v:', 'L:', 'C:', 'V:', 'S:', 'cm:', 'pend:'].includes(p) && vids.has(id);
});
await kvDel(kvDelPost);
console.log('deleted post keys kv:', kvDelPost.length);

// ---- delete accounts ----
const accKeys = [];
for (const id of delIds) {
  accKeys.push('u:' + id, 'uv:' + id, 'fg:' + id, 'fr:' + id, 'lk:' + id, 'sv:' + id, 'blk:' + id, 'pend:' + id);
}
await d1('DELETE FROM kvstore WHERE key IN (' + accKeys.map(() => '?').join(',') + ')', accKeys).catch(() => {});
for (const u of del) {
  await d1('DELETE FROM users WHERE id=?', [u.id]).catch(() => {});
  await d1('DELETE FROM identifiers WHERE uid=?', [u.id]).catch(() => {});
  await d1('DELETE FROM follows WHERE uid=? OR target=?', [u.id, u.id]).catch(() => {});
  await d1('DELETE FROM notifications WHERE uid=? OR from_uid=?', [u.id, u.id]).catch(() => {});
  await d1('DELETE FROM warnings WHERE uid=?', [u.id]).catch(() => {});
  await d1('DELETE FROM comments WHERE uid=?', [u.id]).catch(() => {});
  await d1('DELETE FROM likes WHERE uid=?', [u.id]).catch(() => {});
  await d1('DELETE FROM saves WHERE uid=?', [u.id]).catch(() => {});
  await d1('DELETE FROM reports WHERE uid=?', [u.id]).catch(() => {});
  await d1('DELETE FROM videos WHERE uid=?', [u.id]).catch(() => {});
}
const kvDelAcc = kvKeys.filter((k) => {
  const i = k.indexOf(':');
  const p = k.slice(0, i + 1);
  const id = k.slice(i + 1);
  if (['u:', 'uv:', 'fg:', 'fr:', 'lk:', 'sv:', 'blk:'].includes(p) && delIds.has(id)) return true;
  if (p === 'h:') return del.some((u) => u.handle === id);
  return false;
});
await kvDel(kvDelAcc);
console.log('deleted account keys kv:', kvDelAcc.length);

// ---- rewrite the video index ----
const cur = (await d1("SELECT val FROM kvstore WHERE key='VINDEX'")).results[0];
let idx = cur ? JSON.parse(cur.val) : [];
const before = idx.length;
idx = idx.filter((x) => !vids.has(x));
await d1("INSERT INTO kvstore (key,val,updated) VALUES ('VINDEX',?,?) ON CONFLICT(key) DO UPDATE SET val=excluded.val, updated=excluded.updated", [JSON.stringify(idx), Date.now()]);
const kvIdx = await kvGet('VINDEX');
if (Array.isArray(kvIdx)) await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${NS}/values/VINDEX`, { method: 'PUT', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' }, body: JSON.stringify(kvIdx.filter((x) => !vids.has(x))) });
console.log('VINDEX', before, '->', idx.length);

const left = (await d1('SELECT count(*) n FROM users')).results[0].n;
console.log('users left:', left);
await writeFile('/tmp/cleanup-done.txt', JSON.stringify({ deletedAccounts: del.length, deletedPosts: [...vids], usersLeft: left }, null, 1));
