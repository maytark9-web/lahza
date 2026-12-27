// Creates the partner accounts now that the user write path is on D1.
import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

const B = 'https://lahza-20n.pages.dev';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';

const ACCOUNTS = [
  { h: 'instinct', n: 'Instinct', bm: 'gold', av: '.instinct-avatar.txt' },
  { h: 'i_number_1', n: 'Ibrahim', bm: 'blue', av: '.inum1-avatar.txt' },
  { h: 'islamroshdy3', n: 'Islam Roshdy', bm: 'blue', av: null },
  { h: 'mr..bakr.fahmy', n: 'Mr. Bakr fahmy', bm: 'blue', av: null },
  { h: 'mohamed.ibrahim393', n: 'العميد أ/ محمد ابراهيم', bm: 'blue', av: null },
  { h: 'saydkhairy', n: 'سيد خيري', bm: 'gold', av: null },
];

const d1 = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 200));
  return j.result;
};

const out = [];
for (const a of ACCOUNTS) {
  const pass = randomBytes(9).toString('base64url');
  const s = await fetch(B + '/api/signup', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ handle: a.h, name: a.n, pass }),
  });
  const sj = await s.json();
  if (!s.ok) { out.push({ ...a, status: 'failed', error: sj.error }); console.log(a.h, 'FAILED', sj.error); continue; }
  const cookie = (s.headers.get('set-cookie') || '').split(';')[0];
  const uid = sj.user.id;
  let avatar = false;
  if (a.av) {
    const data = (await readFile(a.av, 'utf8')).trim();
    const ar = await fetch(B + '/api/avatar', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ data }) });
    avatar = ar.ok;
    if (!ar.ok) console.log(a.h, 'avatar failed', (await ar.text()).slice(0, 120));
  }
  await d1('UPDATE users SET bm=? WHERE id=?', [a.bm, uid]);
  out.push({ ...a, status: 'created', uid, pass, avatar });
  console.log(a.h, 'created', uid, 'avatar=' + avatar, 'badge=' + a.bm);
}

await writeFile('/workspace/lahza/.accounts.json', JSON.stringify(out, null, 1));
console.log('saved credentials to .accounts.json');
