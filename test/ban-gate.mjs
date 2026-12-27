import { readFile } from 'node:fs/promises';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const B = 'https://lahza-20n.pages.dev';
const d1 = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 160));
  return j.result;
};
const login = async (id, pass) => {
  const r = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, pass }) });
  return { status: r.status, msg: (await r.json().catch(() => ({}))).error || '' };
};

// throwaway account to prove the ban gate
const handle = 'bantest' + Math.floor(Math.random() * 9000);
const su = await fetch(B + '/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'اختبار حظر', handle, pass: 'test1234' }) });
const sj = await su.json();
console.log('created', su.status, sj.user && sj.user.handle);
await new Promise((r) => setTimeout(r, 2500));
console.log('login before ban', JSON.stringify(await login(handle, 'test1234')));
await d1('UPDATE users SET banned=1, warns=3 WHERE handle=?', [handle]);
await new Promise((r) => setTimeout(r, 1500));
console.log('login after ban', JSON.stringify(await login(handle, 'test1234')));
const row = await d1('SELECT handle, warns, banned FROM users WHERE handle=?', [handle]);
console.log('row', JSON.stringify(row[0].results));
