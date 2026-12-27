import { handleApi } from './api.js';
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
