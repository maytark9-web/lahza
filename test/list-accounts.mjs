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
  if (!j.success) return { err: JSON.stringify(j.errors).slice(0, 200) };
  return j.result[0].results;
};
const users = await q("SELECT id,handle,name,phone,email,bm,dg,fc,teacher,center,created,banned FROM users ORDER BY created ASC");
const idents = await q('SELECT ident,kind,uid FROM identifiers');
const byUid = {};
for (const it of idents || []) (byUid[it.uid] = byUid[it.uid] || []).push(it.ident);
const rows = (users || []).map((u) => ({
  handle: u.handle,
  name: u.name,
  phone: u.phone || '',
  idents: (byUid[u.id] || []).join(' | '),
  badge: u.bm || (u.dg ? 'dg' : ''),
  kind: u.center ? 'center' : u.teacher ? 'teacher' : 'student',
  fc: u.fc,
  banned: u.banned,
  created: new Date(u.created || 0).toISOString().slice(0, 10),
}));
console.log(JSON.stringify(rows, null, 0).replace(/\},\{/g, '},\n{'));
console.log('TOTAL', rows.length);
