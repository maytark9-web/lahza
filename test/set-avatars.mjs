// Sets the real profile photos for the partner accounts.
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const B = 'https://lahza-20n.pages.dev';
const jobs = [
  { h: 'islamroshdy3', pw: '/tmp/pw/islamroshdy3.txt', data: '.islam-avatar.txt' },
  { h: 'mr..bakr.fahmy', pw: '/tmp/pw/mr__bakr_fahmy.txt', data: '.bakr-avatar.txt' },
  { h: 'mohamed.ibrahim393', pw: '/tmp/pw/mohamed_ibrahim393.txt', data: '.ibrahim393-avatar.txt' },
];

// channel photo for saydkhairy
let saydData = null;
try {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', '/tmp/sayd.jpg', '-vf', 'scale=420:420:force_original_aspect_ratio=increase,crop=420:420', '-q:v', '6', '/tmp/sayd420.jpg']);
  const buf = await readFile('/tmp/sayd420.jpg');
  saydData = 'data:image/jpeg;base64,' + buf.toString('base64');
  console.log('saydkhairy photo bytes', buf.length, 'dataurl', saydData.length);
} catch (e) { console.log('channel photo failed', String(e).slice(0, 120)); }

const out = [];
for (const j of jobs) {
  const pass = (await readFile(j.pw, 'utf8')).trim();
  const lg = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: j.h, pass }) });
  if (!lg.ok) { out.push({ h: j.h, error: 'login ' + lg.status }); continue; }
  const cookie = (lg.headers.get('set-cookie') || '').split(';')[0];
  const data = (await readFile(j.data, 'utf8')).trim();
  const ar = await fetch(B + '/api/avatar', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ data }) });
  out.push({ h: j.h, avatar: ar.status, body: ar.ok ? '' : (await ar.text()).slice(0, 100) });
  console.log(j.h, 'avatar', ar.status);
}

if (saydData) {
  const pass = (await readFile('/tmp/pw/saydkhairy.txt', 'utf8')).trim();
  const lg = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: 'saydkhairy', pass }) });
  const cookie = (lg.headers.get('set-cookie') || '').split(';')[0];
  const ar = await fetch(B + '/api/avatar', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ data: saydData }) });
  console.log('saydkhairy avatar', ar.status, ar.ok ? '' : (await ar.text()).slice(0, 120));
  out.push({ h: 'saydkhairy', avatar: ar.status });
}
await writeFile('/tmp/avatar-result.json', JSON.stringify(out, null, 1));
