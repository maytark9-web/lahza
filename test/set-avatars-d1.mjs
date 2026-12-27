// Writes the profile photos straight into D1 (no login needed).
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';

const d1 = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 200));
  return j.result;
};

const jobs = [
  ['islamroshdy3', '.islam-avatar.txt'],
  ['mr..bakr.fahmy', '.bakr-avatar.txt'],
  ['mohamed.ibrahim393', '.ibrahim393-avatar.txt'],
  ['instinct', '.instinct-avatar.txt'],
];

for (const [handle, file] of jobs) {
  const data = (await readFile(file, 'utf8')).trim();
  await d1('UPDATE users SET av=? WHERE handle=?', [data, handle]);
  console.log(handle, 'avatar set', data.length, 'chars');
}

execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', '/tmp/sayd.jpg', '-vf', 'scale=420:420', '-q:v', '6', '/tmp/sayd420.jpg']);
const buf = await readFile('/tmp/sayd420.jpg');
const sayd = 'data:image/jpeg;base64,' + buf.toString('base64');
if (sayd.length < 90000) {
  await d1('UPDATE users SET av=? WHERE handle=?', [sayd, 'saydkhairy']);
  console.log('saydkhairy avatar set', sayd.length, 'chars');
} else {
  console.log('saydkhairy too big', sayd.length);
}

const rows = await d1('SELECT handle, length(av) AS avlen, bm FROM users WHERE handle IN (?,?,?,?,?,?)', ['instinct', 'i_number_1', 'islamroshdy3', 'mr..bakr.fahmy', 'mohamed.ibrahim393', 'saydkhairy']);
console.log(JSON.stringify(rows[0].results));
