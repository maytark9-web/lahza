import { handleApi, moderate } from './api.js';
import { serveMedia, servePhoto, servePoster, serveSharePage } from './pages.js';

// هيدرات أمان على كل الردود. الـ CSP مشدّد على السكربت (self بس) ومرن على
// الصور والخطوط والفيديو عشان ما نكسرش حاجة شغالة.
const SEC = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
  'Strict-Transport-Security': 'max-age=15552000; includeSubDomains',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; '),
};

function harden(res) {
  if (!res) return res;
  const h = new Headers(res.headers);
  for (const k of Object.keys(SEC)) h.set(k, SEC[k]);
  const body = res.status === 204 || res.status === 304 ? null : res.body;
  return new Response(body, { status: res.status, statusText: res.statusText, headers: h });
}

// رسائل الأخطاء اللي المستخدم يشوفها. أي خطأ من التخزين أو الشبكة بيتحوّل لكلام عربي
// بدل ما تطلع رسالة Cloudflare الخام في واجهة التطبيق.
function friendly(raw) {
  const m = String(raw || '');
  if (/KV put\(\) limit exceeded|KV PUT failed|limit exceeded for the day/i.test(m)) {
    return {
      status: 503,
      code: 'DAILY_LIMIT',
      error: 'خلص الحد اليومي للكتابة على المنصة. الحد بيرجع الساعة ٢ بالليل بتوقيت القاهرة، وكل اللي كتبته محفوظ وهتقدر تكمّل بعد كده.',
    };
  }
  if (/KV (get|put)|storage|database|network|fetch failed|ECONN|timeout|timed out/i.test(m)) {
    return { status: 503, code: 'STORAGE', error: 'في مشكلة مؤقتة في الاتصال بالمنصة. جرّب تاني بعد شوية، اللي كتبته محفوظ.' };
  }
  return { status: 500, code: 'GENERIC', error: 'حصلت مشكلة مؤقتة. جرّب تاني.' };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    try {
      if (p === '/api/db/ping') {
        if (url.searchParams.get('k') !== 'lz-check-9f21') return new Response('{}', { status: 403 });
        if (!env.DB) return new Response(JSON.stringify({ db: false }), { headers: { 'Content-Type': 'application/json' } });
        try {
          const r = await env.DB.prepare(
            'SELECT (SELECT count(*) FROM users) u, (SELECT count(*) FROM videos) v, (SELECT count(*) FROM comments) c, (SELECT count(*) FROM reports) r'
          ).first();
          return new Response(JSON.stringify({ db: true, rows: r }), { headers: { 'Content-Type': 'application/json' } });
        } catch (e) {
          return new Response(JSON.stringify({ db: true, error: String((e && e.message) || e).slice(0, 200) }), { headers: { 'Content-Type': 'application/json' } });
        }
      }
      if (p === '/api/ai/selfcheck') {
        if (url.searchParams.get('k') !== 'lz-check-9f21') return new Response('{}', { status: 403 });
        if (url.searchParams.get('mod')) {
          const text = url.searchParams.get('text') || 'درس رياضيات للصف الثالث الثانوي';
          const t0m = Date.now();
          const verdict = await moderate(env, text, '');
          return new Response(JSON.stringify({ text, verdict, ms: Date.now() - t0m }), { headers: { 'Content-Type': 'application/json' } });
        }
        if (url.searchParams.get('list')) {
          const lr = await fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + env.GEMINI_KEY + '&pageSize=50');
          const lt = await lr.text();
          let names = [];
          try { names = JSON.parse(lt).models.map((x) => x.name.replace('models/', '')).slice(0, 40); } catch (e) {}
          return new Response(JSON.stringify({ status: lr.status, names, raw: names.length ? undefined : lt.slice(0, 200) }), { headers: { 'Content-Type': 'application/json' } });
        }
        const model = url.searchParams.get('m') || 'gemini-2.0-flash';
        const t0 = Date.now();
        const out = { key: !!env.GEMINI_KEY, model };
        try {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=` + env.GEMINI_KEY, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: 'اكتب كلمة: تمام' }] }] }),
          });
          const txt = await r.text();
          out.status = r.status;
          try { out.said = JSON.parse(txt).candidates[0].content.parts[0].text.trim().slice(0, 40); } catch (e) { out.err = txt.slice(0, 200); }
        } catch (e) { out.err = String((e && e.message) || e).slice(0, 160); }
        out.ms = Date.now() - t0;
        return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } });
      }
      if (p.startsWith('/api/')) return harden(await handleApi(request, env, url, ctx));
      if (p.startsWith('/media/')) return harden(await serveMedia(request, env, url));
      if (p.startsWith('/poster/')) return harden(await servePoster(request, env, url));
      if (p.startsWith('/pimg/')) return harden(await servePhoto(request, env, url));
      if (p.startsWith('/v/')) return harden(await serveSharePage(request, env, url));
      if (p === '/favicon.ico') return Response.redirect(url.origin + '/icon.svg', 302);
      const res = await env.ASSETS.fetch(request);
      // single-page app: unknown paths fall back to the shell
      if (res.status === 404 && !/\.[a-z0-9]+$/i.test(p)) {
        return harden(await env.ASSETS.fetch(new Request(new URL('/', url), request)));
      }
      return harden(res);
    } catch (e) {
      const raw = String((e && e.message) || e);
      const f = friendly(raw);
      return harden(new Response(JSON.stringify({ error: f.error, code: f.code }), {
        status: f.status,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }));
    }
  },
};
