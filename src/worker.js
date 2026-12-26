import { handleApi } from './api.js';
import { serveMedia, servePoster, serveSharePage } from './pages.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    try {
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
