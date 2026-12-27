import { handleApi, moderate } from './api.js';
import { serveMedia, servePoster, serveSharePage } from './pages.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    try {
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
      if (p.startsWith('/api/')) return await handleApi(request, env, url, ctx);
      if (p.startsWith('/media/')) return await serveMedia(request, env, url);
      if (p.startsWith('/poster/')) return await servePoster(request, env, url);
      if (p.startsWith('/v/')) return await serveSharePage(request, env, url);
      if (p === '/favicon.ico') return Response.redirect(url.origin + '/icon.svg', 302);
      const res = await env.ASSETS.fetch(request);
      // single-page app: unknown paths fall back to the shell
      if (res.status === 404 && !/\.[a-z0-9]+$/i.test(p)) {
        return env.ASSETS.fetch(new Request(new URL('/', url), request));
      }
      return res;
    } catch (e) {
      return new Response(JSON.stringify({ error: String((e && e.message) || e) }), {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
  },
};
