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
const B = 'https://lahza-20n.pages.dev';
const lr = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: '01140926549', pass: 'Eslam Roshdy' }) });
const ck = (lr.headers.get('set-cookie') || '').split(';')[0];
const feed = await (await fetch(B + '/api/candidates', { headers: { Cookie: ck } })).json();
const items = feed.items || [];

const users = await q('SELECT id,handle,name,phone,bm,teacher,center,banned,created FROM users ORDER BY created ASC');
const idents = await q('SELECT ident,uid FROM identifiers');
const byUid = {};
for (const it of idents || []) (byUid[it.uid] = byUid[it.uid] || []).push(it.ident);

const postsByHandle = {};
for (const v of items) postsByHandle[v.handle] = (postsByHandle[v.handle] || 0) + 1;

const accounts = (users || []).map((u) => ({
  handle: u.handle,
  name: u.name,
  phone: u.phone || (byUid[u.id] || []).join('/'),
  kind: u.center ? 'center' : u.teacher ? 'teacher' : 'student',
  badge: u.bm || '',
  posts: postsByHandle[u.handle] || 0,
  banned: u.banned ? 'BANNED' : '',
}));
console.log('=== ACCOUNTS (' + accounts.length + ') ===');
for (const a of accounts) console.log([a.handle, a.name, a.phone || '-', a.kind, a.badge || '-', a.posts, a.banned].join(' | '));

console.log('=== FEED POSTS (' + items.length + ') ===');
for (const v of items) {
  console.log([v.id, v.handle, v.type || 'video', (v.imgs ? v.imgs.length + ' imgs' : ''), (v.cap || '').slice(0, 40).replace(/\n/g, ' ')].join(' | '));
}
