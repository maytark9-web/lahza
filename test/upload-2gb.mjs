// End-to-end chunked upload test. Needs KV writes available (after 00:00 UTC).
// usage: node test/upload-2gb.mjs [path-to-file]
import { open, stat } from 'node:fs/promises';

const B = 'https://lahza-20n.pages.dev';
const FILE = process.argv[2] || '/tmp/big.bin';

const login = await fetch(B + '/api/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ handle: 'sea2078', pass: 'test1234' }),
});
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const j = await login.json();
if (!login.ok) { console.log('login failed', j); process.exit(1); }
console.log('logged in as', j.user.handle);

const st = await stat(FILE);
const size = st.size;
console.log('file', FILE, (size / 1024 / 1024).toFixed(0) + ' MB');

const init = await fetch(B + '/api/video/init', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie },
  body: JSON.stringify({ size, d: 60, w: 1080, h: 1920 }),
});
const ij = await init.json();
if (!init.ok) { console.log('init failed', ij); process.exit(1); }
console.log('init ok', ij);
const { id, partSize } = ij;

const fh = await open(FILE, 'r');
const count = Math.ceil(size / partSize);
const t0 = Date.now();
for (let i = 0; i < count; i++) {
  const len = Math.min(partSize, size - i * partSize);
  const buf = Buffer.alloc(len);
  await fh.read(buf, 0, len, i * partSize);
  const r = await fetch(`${B}/api/video/${id}/part/${i}`, {
    method: 'PUT', headers: { 'Content-Type': 'video/mp4', Cookie: cookie }, body: buf,
  });
  const rj = await r.json();
  if (!r.ok) { console.log('part', i, 'failed', rj); process.exit(1); }
  if (i % 10 === 0 || i === count - 1) console.log(`part ${i + 1}/${count}`, (rj.got / 1024 / 1024).toFixed(0) + ' MB', ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
await fh.close();
const upSecs = (Date.now() - t0) / 1000;
console.log(`uploaded ${(size / 1024 / 1024).toFixed(0)} MB in ${upSecs.toFixed(0)}s (${(size / 1024 / 1024 / upSecs).toFixed(1)} MB/s)`);

const pub = await fetch(`${B}/api/video/${id}/publish`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie },
  body: JSON.stringify({ caption: 'اختبار رفع ٢ جيجا #test', labels: 'test' }),
});
const pj = await pub.json();
console.log('publish', pub.status, JSON.stringify(pj).slice(0, 300));

// range checks against the real bytes
const probes = [[0, 1023], [Math.floor(size / 2), Math.floor(size / 2) + 1023], [size - 1024, size - 1]];
const fh2 = await open(FILE, 'r');
for (const [a, b] of probes) {
  const r = await fetch(`${B}/media/${id}`, { headers: { Range: `bytes=${a}-${b}` } });
  const got = Buffer.from(await r.arrayBuffer());
  const want = Buffer.alloc(b - a + 1);
  await fh2.read(want, 0, want.length, a);
  console.log(`range ${a}-${b}:`, r.status, got.length, 'bytes', 'match=' + got.equals(want), r.headers.get('content-range'));
}
await fh2.close();
console.log('video id', id, '— delete it after the test to free storage');
