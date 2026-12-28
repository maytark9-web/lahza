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
  return j.success ? j.result[0].results : { err: JSON.stringify(j.errors).slice(0, 140) };
};
const row = (await q('SELECT id,handle FROM users WHERE handle=?', ['plus']))[0];
if (!row) { console.log('no test account'); process.exit(0); }
const id = row.id;
for (const k of ['u:', 'h:', 'uv:', 'fg:', 'fr:', 'lk:', 'sv:', 'blk:']) {
  await q('DELETE FROM kvstore WHERE key=?', [k + (k === 'h:' ? 'plus' : id)]);
}
for (const t of ['users', 'identifiers', 'follows', 'notifications', 'warnings', 'comments', 'likes', 'saves', 'reports', 'videos']) {
  const col = t === 'identifiers' ? 'uid' : t === 'follows' ? 'uid' : t === 'notifications' ? 'uid' : t === 'users' ? 'id' : 'uid';
  await q(`DELETE FROM ${t} WHERE ${col}=?`, [id]);
}
await q('DELETE FROM follows WHERE target=?', [id]);
console.log('deleted test account', JSON.stringify(await q('SELECT handle,warns,banned FROM users ORDER BY handle')));
