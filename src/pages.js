import { kv, json } from './lib.js';

async function videoOf(env, id) {
  return (await kv.get(env, 'v:' + id)) || (await kv.get(env, 'pend:' + id));
}

export async function servePoster(request, env, url) {
  const id = url.pathname.split('/')[2] || '';
  const v = await videoOf(env, id);
  if (!v || !v.posterUrl) return new Response('', { status: 404 });
  const r = await fetch(v.posterUrl, { cf: { cacheEverything: true, cacheTtl: 31536000 } });
  if (!r.ok) return new Response('', { status: 502 });
  return new Response(r.body, {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

export async function serveMedia(request, env, url) {
  const id = url.pathname.split('/')[2] || '';
  const v = await videoOf(env, id);
  if (!v || !v.file) return new Response('', { status: 404 });
  const range = request.headers.get('Range');
  const headers = { 'User-Agent': 'lahza-app' };
  if (range) headers['Range'] = range;
  const r = await fetch(v.file, { headers, redirect: 'follow' });
  if (!r.ok && r.status !== 206) return new Response('', { status: 502 });

  const out = new Headers();
  out.set('Content-Type', v.ctype || 'video/mp4');
  out.set('Accept-Ranges', 'bytes');
  out.set('Access-Control-Allow-Origin', '*');
  const len = r.headers.get('Content-Length');
  if (len) out.set('Content-Length', len);
  const cr = r.headers.get('Content-Range');
  if (cr) out.set('Content-Range', cr);
  out.set('Cache-Control', range ? 'no-store' : 'public, max-age=604800');
  if (request.method === 'HEAD') return new Response(null, { status: r.status, headers: out });
  return new Response(r.body, { status: r.status, headers: out });
}

const esc = (s) =>
  String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function serveSharePage(request, env, url) {
  const id = url.pathname.split('/')[2] || '';
  const v = await videoOf(env, id);
  const origin = url.origin;
  if (!v) {
    return new Response(
      `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>Plus</title>
       <body style="background:#07070B;color:#f2f2f7;font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0">
       <div style="text-align:center"><h1>الفيديو مش موجود</h1><a href="/" style="color:#FF0004">افتح Plus</a></div></body></html>`,
      { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
  const cap = v.cap || 'فيديو على Plus';
  const title = `${v.name || v.handle} على Plus`;
  const poster = v.posterUrl ? `${origin}/poster/${id}` : '';
  const html = `<!doctype html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta property="og:type" content="video.other">
<meta property="og:site_name" content="Plus">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(cap)}">
<meta property="og:video" content="${origin}/media/${id}">
<meta property="og:video:type" content="video/mp4">
${poster ? `<meta property="og:image" content="${esc(poster)}">` : `<meta property="og:image" content="${origin}/og.png">`}
<meta name="twitter:image" content="${poster ? esc(poster) : origin + '/og.png'}">
<meta name="twitter:card" content="player">
<meta name="theme-color" content="#07070B">
<style>
  :root{color-scheme:dark}
  *{box-sizing:border-box}
  body{margin:0;background:#07070B;color:#F2F2F7;font-family:Tajawal,system-ui,-apple-system,"Segoe UI",sans-serif;
       min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;gap:14px}
  .card{width:100%;max-width:420px;border-radius:22px;overflow:hidden;background:#101018;border:1px solid rgba(255,255,255,.08)}
  video{width:100%;display:block;background:#000;aspect-ratio:9/16;object-fit:contain}
  .body{padding:14px 16px 18px}
  .who{font-weight:700;font-size:16px;margin:0 0 6px}
  .cap{margin:0;color:#c9c9d6;font-size:15px;line-height:1.6;white-space:pre-wrap}
  .cta{display:block;text-align:center;margin-top:14px;background:linear-gradient(135deg,#FF0004,#FF3A00);color:#08080c;
       font-weight:800;text-decoration:none;padding:14px;border-radius:14px;font-size:16px}
  .brand{font-weight:800;letter-spacing:.5px;opacity:.7;font-size:14px}
</style></head>
<body>
  <div class="card">
    <video src="/media/${id}" poster="${esc(poster)}" controls playsinline preload="metadata"></video>
    <div class="body">
      <p class="who">${esc(v.name || v.handle)} <span style="opacity:.55;font-weight:500">@${esc(v.handle)}</span></p>
      <p class="cap">${esc(cap)}</p>
      <a class="cta" href="/">شوفه في Plus</a>
    </div>
  </div>
  <div class="brand">Plus · فيديو قصير</div>
</body></html>`;
  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
  });
}
