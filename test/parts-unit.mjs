import { serveParts } from '../src/pages.js';
const PARTS = [40, 40, 25];
const bytes = Array.from({ length: PARTS.reduce((a, b) => a + b, 0) }, (_, i) => i % 251);
const offs = []; let acc = 0;
for (const p of PARTS) { offs.push(acc); acc += p; }
const urls = PARTS.map((p, i) => 'https://fake/part' + i + '#' + offs[i] + '-' + (offs[i] + p));
globalThis.fetch = async (url, opts) => {
  const [, hash] = url.split('#');
  const [s, e] = hash.split('-').map(Number);
  const m = /bytes=(\d+)-(\d+)/.exec(opts.headers.Range);
  const a = s + Number(m[1]);
  const b = Math.min(s + Number(m[2]), e - 1);
  return new Response(Uint8Array.from(bytes.slice(a, b + 1)), { status: 206 });
};
const v = { ctype: 'video/mp4', parts: PARTS.map((size, i) => ({ size, url: urls[i] })) };
const total = bytes.length;
let fails = 0;
const get = async (rangeHeader) => {
  const req = new Request('https://x/media/abc', { headers: rangeHeader ? { Range: rangeHeader } : {} });
  const res = await serveParts(req, {}, v);
  const body = new Uint8Array(await res.arrayBuffer());
  return { status: res.status, body, cr: res.headers.get('Content-Range') };
};
let pos = 0;
while (pos < total) {
  const want = Math.min(6, total - pos);
  const r = await get(`bytes=${pos}-${pos + want - 1}`);
  const ok = r.status === 206 && r.body.length === want && r.cr === `bytes ${pos}-${pos + want - 1}/${total}` && r.body.every((b, i) => b === bytes[pos + i]);
  if (!ok) { fails++; console.log('FAIL at', pos, r.status, r.cr, r.body.length); }
  pos += want;
}
const cross = await get('bytes=38-44');
const crossOk = cross.status === 206 && cross.cr === `bytes 38-44/${total}` && cross.body.length === 7 && cross.body.every((b, i) => b === bytes[38 + i]);
if (!crossOk) { fails++; console.log('FAIL cross', cross.cr, cross.body.length); }
const bad = await get(`bytes=${total + 5}-`);
if (bad.status !== 416) { fails++; console.log('FAIL 416', bad.status); }
console.log(fails === 0 ? `PASS: ${Math.ceil(total / 6)} windows exact, cross-boundary clamp, 416` : `FAILS: ${fails}`);
