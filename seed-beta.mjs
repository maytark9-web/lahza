// بذور بيتا: فيديوهات حقيقية مرخّصة من ويكيميديا كومنز، مع نسبة المصدر والترخيص.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const B = 'https://lahza-20n.pages.dev';
const UA = 'PlusBetaSeeder/1.0 (https://lahza-20n.pages.dev; contact: owner@lahza.pages.dev) curl/8';
const WANT = 40;
const TERMS = ['coffee', 'street dance', 'city night', 'cat playing', 'cooking food', 'football match', 'sea waves', 'sunset timelapse', 'fashion model', 'car driving', 'video game', 'guitar music', 'basketball', 'bicycle city', 'rain window', 'desert', 'train station', 'market vegetables', 'dog running', 'skateboard', 'calligraphy', 'pottery', 'birds', 'mountains', 'neon signs'];

const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28, ...opts });

// 1) حساب النشر (حساب البيتا)
const handle = 'plusbeta2';
let cookie = '';
{
  const pass = 'BetaSeed2026';
  let r = await fetch(B + '/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle, pass, name: 'Plus Beta' }) });
  if (r.ok) cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  if (!cookie) {
    r = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle, pass }) });
    if (r.ok) cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  }
  if (!cookie) { console.log('login failed', r.status); process.exit(1); }
}

const picked = [];
const seen = new Set();
for (const term of TERMS) {
  if (picked.length >= WANT) break;
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=' +
    encodeURIComponent('filetype:video ' + term) + '&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|size|mime|extmetadata';
  let data;
  try { data = JSON.parse(sh('curl', ['-s', '-A', UA, url]).toString()); } catch { continue; }
  const pages = Object.values((data.query || {}).pages || {});
  for (const p of pages) {
    if (picked.length >= WANT) break;
    const ii = (p.imageinfo || [])[0];
    if (!ii) continue;
    if (!/^video\/(webm|mp4|ogg)$/.test(ii.mime || '')) continue;
    if (ii.size > 26e6) continue;
    if (seen.has(p.title)) continue;
    const meta = ii.extmetadata || {};
    const lic = (meta.LicenseShortName || {}).value || '';
    const artist = ((meta.Artist || {}).value || '').replace(/<[^>]+>/g, '').trim();
    if (!/^(CC0|Public domain|CC BY|CC BY-SA)/i.test(lic)) continue;
    seen.add(p.title);
    picked.push({ title: p.title.replace(/^File:/, '').replace(/\.(webm|mp4|ogg)$/i, ''), url: ii.url, lic, artist: artist || 'Wikimedia Commons contributor', page: ii.descriptionurl });
  }
}
console.log('picked', picked.length);

let done = 0;
for (const item of picked) {
  const tmp = '/tmp/seed-' + Math.random().toString(36).slice(2);
  try {
    sh('curl', ['-s', '-L', '-A', UA, '-o', tmp + '.src', item.url], { timeout: 120000 });
    if (!fs.existsSync(tmp + '.src') || fs.statSync(tmp + '.src').size < 1000) { console.log('download empty', item.title.slice(0, 30)); continue; }
    const head = fs.readFileSync(tmp + '.src').slice(0, 4).toString('binary');
    if (head.startsWith('<!DO') || head.startsWith('<htm')) { console.log('blocked', item.title.slice(0, 30)); await new Promise((r) => setTimeout(r, 20000)); continue; }
    await new Promise((r) => setTimeout(r, 5000));
    // مقطع طولي ٧٢٠×١٢٨٠، ٨ ثواني، خفيف
    sh('ffmpeg', ['-y', '-t', '8', '-i', tmp + '.src', '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp + '.mp4'], { timeout: 120000 });
    sh('ffmpeg', ['-y', '-ss', '1', '-i', tmp + '.mp4', '-frames:v', '1', '-vf', 'scale=720:-1', tmp + '.jpg'], { timeout: 60000 });
    const file = fs.readFileSync(tmp + '.mp4');
    const poster = fs.readFileSync(tmp + '.jpg');
    if (file.length < 20000) continue;
    const init = await j(await fetch(B + '/api/video/init', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ size: file.length, d: 8, w: 720, h: 1280 }) }));
    if (!init.id) { console.log('init failed', JSON.stringify(init).slice(0, 80)); break; }
    await fetch(`${B}/api/video/${init.id}/file`, { method: 'PUT', headers: { cookie, 'Content-Type': 'video/mp4' }, body: file });
    await fetch(`${B}/api/video/${init.id}/poster`, { method: 'PUT', headers: { cookie, 'Content-Type': 'image/jpeg' }, body: poster });
    const cap = `${item.title.slice(0, 70)} — تصوير: ${item.artist.slice(0, 40)} · ${item.lic} · ويكيميديا كومنز #بيتا`;
    const pub = await j(await fetch(`${B}/api/video/${init.id}/publish`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ caption: cap, beta: true, labels: item.title.slice(0, 30) }) }));
    if (pub.video) { done++; console.log(done + ')', item.title.slice(0, 40), '|', item.lic, '|', Math.round(file.length / 1024) + 'KB'); }
    else console.log('publish failed', JSON.stringify(pub).slice(0, 100));
  } catch (e) {
    console.log('skip', item.title.slice(0, 30), String(e).slice(0, 80));
  } finally {
    for (const s of ['.src', '.mp4', '.jpg']) { try { fs.unlinkSync(tmp + s); } catch {} }
  }
}
console.log('seeded', done);
