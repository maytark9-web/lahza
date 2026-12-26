import {
  b64, rid, now, json, bad, kv, hashPass, makeSession, readSession, sessionCookie,
  putAsset, dropRelease, clean, tagsOf, HANDLE_RE,
} from './lib.js';

const MAX_MB = 40;
const VINDEX = 'vl'; // array of video ids, newest first

async function userByHandle(env, handle) {
  const uid = await env.KV.get('h:' + handle);
  if (!uid) return null;
  return await kv.get(env, 'u:' + uid);
}

function pubUser(u) {
  if (!u) return null;
  return { id: u.id, handle: u.h, name: u.n, bio: u.bio || '', c: u.c, hue: u.hue || 0 };
}

async function bulk(env, keys) {
  const out = new Map();
  for (let i = 0; i < keys.length; i += 50) {
    const chunk = keys.slice(i, i + 50);
    const m = await kv.many(env, chunk);
    for (const k of chunk) {
      const v = m.get(k);
      if (v !== null && v !== undefined) out.set(k, v);
    }
  }
  return out;
}

// الفيديو نفسه ثابت بعد النشر. الإعجابات والتعليقات والمشاهدات في مفاتيح منفصلة
// عشان كتابة حاجة ما تمسحش حاجة تانية (KV مفيهاش معاملات).
async function videoDocs(env, ids) {
  const docs = [];
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const m = await kv.many(env, chunk.map((id) => 'v:' + id));
    for (const id of chunk) {
      const v = m.get('v:' + id);
      if (v) docs.push(v);
    }
  }
  if (!docs.length) return [];
  const [L, C, V] = await Promise.all([
    bulk(env, docs.map((d) => 'L:' + d.id)),
    bulk(env, docs.map((d) => 'C:' + d.id)),
    bulk(env, docs.map((d) => 'V:' + d.id)),
  ]);
  return docs.map((d) => ({
    ...d,
    lk: L.get('L:' + d.id) || [],
    cmc: C.get('C:' + d.id) || 0,
    st: V.get('V:' + d.id) || { v: 0, wm: 0, cp: 0 },
  }));
}

function pubVideo(v, me, follows, likedSet) {
  return {
    id: v.id,
    uid: v.uid,
    handle: v.handle,
    name: v.name,
    cap: v.cap || '',
    tags: v.tags || [],
    c: v.c,
    d: v.d || 0,
    likes: (v.lk || []).length,
    comments: v.cmc || 0,
    views: (v.st && v.st.v) || 0,
    completes: (v.st && v.st.cp) || 0,
    poster: !!v.poster,
    liked: likedSet ? likedSet.has(v.id) : false,
    followed: follows ? follows.has(v.uid) : false,
    mine: me ? v.uid === me.id : false,
  };
}

async function meOf(env, request) {
  const uid = await readSession(env, request);
  if (!uid) return null;
  return await kv.get(env, 'u:' + uid);
}

async function followsOf(env, uid) {
  return new Set((await kv.get(env, 'fg:' + uid)) || []);
}

async function likedOf(env, uid) {
  // like state per user is derived from the videos in the payload; a per-user set is
  // cheap enough for the volumes here and keeps feed building to one extra read.
  return new Set((await kv.get(env, 'lk:' + uid)) || []);
}

export async function handleApi(request, env, url) {
  const path = url.pathname.slice(4) || '/';
  const m = request.method;
  const parts = path.split('/').filter(Boolean);

  // ---------- auth ----------
  if (path === '/signup' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const handle = String(b.handle || '').toLowerCase().trim();
    const name = clean(b.name, 40) || handle;
    const pass = String(b.pass || '');
    if (!HANDLE_RE.test(handle)) return bad('اسم المستخدم لازم يكون 3–20 حرف إنجليزي أو رقم أو _ .');
    if (pass.length < 6) return bad('الباسورد لازم 6 حروف على الأقل.');
    if (await env.KV.get('h:' + handle)) return bad('اسم المستخدم ده محجوز، جرّب غيره.');
    const id = rid(10);
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const u = {
      id, h: handle, n: name, s: salt, p: await hashPass(pass, salt),
      bio: '', c: now(), hue: Math.floor(Math.random() * 360),
    };
    await kv.put(env, 'u:' + id, u);
    await env.KV.put('h:' + handle, id);
    const sid = await makeSession(env, id);
    return json({ user: pubUser(u) }, 200, { 'Set-Cookie': sessionCookie(sid) });
  }

  if (path === '/login' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const handle = String(b.handle || '').toLowerCase().trim();
    const u = await userByHandle(env, handle);
    if (!u) return bad('مفيش حساب بالاسم ده.', 401);
    if ((await hashPass(String(b.pass || ''), u.s)) !== u.p) return bad('الباسورد غلط.', 401);
    const sid = await makeSession(env, u.id);
    return json({ user: pubUser(u) }, 200, { 'Set-Cookie': sessionCookie(sid) });
  }

  if (path === '/logout' && m === 'POST') {
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
  }

  const me = await meOf(env, request);

  if (path === '/me' && m === 'GET') {
    if (!me) return json({ user: null });
    const [fg, lk] = await Promise.all([followsOf(env, me.id), likedOf(env, me.id)]);
    return json({ user: pubUser(me), following: [...fg], likes: [...lk] });
  }

  // everything else needs an account
  if (!me) return bad('لازم تسجل دخول الأول.', 401);

  // ---------- feed candidates ----------
  if (path === '/candidates' && m === 'GET') {
    const n = Math.min(200, Number(url.searchParams.get('n') || 120));
    const ids = ((await kv.get(env, VINDEX)) || []).slice(0, n);
    const [docs, fg, lk] = await Promise.all([videoDocs(env, ids), followsOf(env, me.id), likedOf(env, me.id)]);
    const items = docs.map((v) => pubVideo(v, me, fg, lk));
    return json({ items, following: [...fg], me: pubUser(me) });
  }

  // ---------- single video ----------
  if (parts[0] === 'video' && parts.length === 2 && m === 'GET') {
    const v = await kv.get(env, 'v:' + parts[1]);
    if (!v) return bad('الفيديو مش موجود.', 404);
    const [fg, lk] = await Promise.all([followsOf(env, me.id), likedOf(env, me.id)]);
    return json({ video: pubVideo(v, me, fg, lk) });
  }

  // ---------- engagement ----------
  if (path === '/like' && m === 'POST') {
    const { id, on } = await request.json().catch(() => ({}));
    const v = await kv.get(env, 'v:' + id);
    if (!v) return bad('الفيديو مش موجود.', 404);
    const set = new Set((await kv.get(env, 'L:' + id)) || []);
    const mine = new Set((await kv.get(env, 'lk:' + me.id)) || []);
    if (on) { set.add(me.id); mine.add(id); } else { set.delete(me.id); mine.delete(id); }
    await Promise.all([kv.put(env, 'L:' + id, [...set]), kv.put(env, 'lk:' + me.id, [...mine])]);
    return json({ likes: set.size, liked: !!on });
  }

  if (path === '/follow' && m === 'POST') {
    const { uid, on } = await request.json().catch(() => ({}));
    if (uid === me.id) return bad('مش ممكن تتابع نفسك.');
    const target = await kv.get(env, 'u:' + uid);
    if (!target) return bad('المستخدم مش موجود.', 404);
    const mine = new Set((await kv.get(env, 'fg:' + me.id)) || []);
    const theirs = new Set((await kv.get(env, 'fr:' + uid)) || []);
    if (on) { mine.add(uid); theirs.add(me.id); } else { mine.delete(uid); theirs.delete(me.id); }
    await Promise.all([
      kv.put(env, 'fg:' + me.id, [...mine]),
      kv.put(env, 'fr:' + uid, [...theirs]),
    ]);
    return json({ following: !!on, followers: theirs.size });
  }

  if (path === '/comments' && m === 'GET') {
    const id = url.searchParams.get('id');
    const list = (await kv.get(env, 'cm:' + id)) || [];
    return json({ items: list });
  }

  if (path === '/comment' && m === 'POST') {
    const { id, text } = await request.json().catch(() => ({}));
    const body = clean(text, 300);
    if (!body) return bad('اكتب تعليق الأول.');
    const v = await kv.get(env, 'v:' + id);
    if (!v) return bad('الفيديو مش موجود.', 404);
    const list = (await kv.get(env, 'cm:' + id)) || [];
    const c = { id: rid(8), uid: me.id, handle: me.h, name: me.n, text: body, c: now() };
    list.unshift(c);
    const count = Number((await kv.get(env, 'C:' + id)) || 0) + 1;
    await Promise.all([kv.put(env, 'cm:' + id, list.slice(0, 300)), kv.put(env, 'C:' + id, count)]);
    return json({ comment: c, comments: count });
  }

  // batched watch stats: one write per video touched
  if (path === '/stats' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const rows = Array.isArray(b.items) ? b.items.slice(0, 20) : [];
    let touched = 0;
    for (const r of rows) {
      if (!r || !r.id) continue;
      const v = await kv.get(env, 'v:' + r.id);
      if (!v) continue;
      const ms = Math.max(0, Math.min(600000, Number(r.ms) || 0));
      const st = (await kv.get(env, 'V:' + r.id)) || { v: 0, wm: 0, cp: 0 };
      st.v = (st.v || 0) + 1;
      st.wm = (st.wm || 0) + ms;
      if (r.done) st.cp = (st.cp || 0) + 1;
      await kv.put(env, 'V:' + r.id, st);
      touched++;
    }
    return json({ ok: true, touched });
  }

  // ---------- upload ----------
  if (path === '/video/init' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const size = Number(b.size) || 0;
    if (!size) return bad('ملف الفيديو فاضي.');
    if (size > MAX_MB * 1024 * 1024) return bad(`أقصى حجم للفيديو ${MAX_MB} ميجا.`);
    const id = rid(10);
    await kv.put(env, 'pend:' + id, { id, uid: me.id, c: now(), size, d: Number(b.d) || 0, w: Number(b.w) || 0, h: Number(b.h) || 0 });
    return json({ id, maxMB: MAX_MB });
  }

  if (parts[0] === 'video' && parts[2] === 'file' && m === 'PUT') {
    const id = parts[1];
    const p = await kv.get(env, 'pend:' + id);
    if (!p || p.uid !== me.id) return bad('الجلسة انتهت، جرّب ترفع تاني.', 403);
    const len = Number(request.headers.get('content-length') || 0);
    if (len > MAX_MB * 1024 * 1024) return bad(`أقصى حجم للفيديو ${MAX_MB} ميجا.`, 413);
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength) return bad('الملف فاضي.');
    if (bytes.byteLength > MAX_MB * 1024 * 1024) return bad(`أقصى حجم للفيديو ${MAX_MB} ميجا.`, 413);
    const ctype = request.headers.get('content-type') || 'video/mp4';
    if (!ctype.startsWith('video/')) return bad('الملف لازم يكون فيديو.');
    const url = await putAsset(env, 'v-' + id, id + '.mp4', bytes, ctype);
    p.file = url;
    p.ctype = ctype;
    p.size = bytes.byteLength;
    await kv.put(env, 'pend:' + id, p);
    return json({ ok: true, bytes: bytes.byteLength });
  }

  if (parts[0] === 'video' && parts[2] === 'poster' && m === 'PUT') {
    const id = parts[1];
    const p = await kv.get(env, 'pend:' + id);
    if (!p || p.uid !== me.id) return bad('الجلسة انتهت.', 403);
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 400 * 1024) return bad('الصورة كبيرة.');
    p.posterUrl = await putAsset(env, 'v-' + id, id + '.jpg', bytes, 'image/jpeg');
    await kv.put(env, 'pend:' + id, p);
    return json({ ok: true });
  }

  if (parts[0] === 'video' && parts[2] === 'publish' && m === 'POST') {
    const id = parts[1];
    const p = await kv.get(env, 'pend:' + id);
    if (!p || p.uid !== me.id) return bad('الجلسة انتهت.', 403);
    if (!p.file) return bad('الفيديو ما اترفعش كامل.');
    const b = await request.json().catch(() => ({}));
    const cap = clean(b.caption, 300);
    const v = {
      id, uid: me.id, handle: me.h, name: me.n,
      cap, tags: tagsOf(cap), c: now(), d: p.d || 0, w: p.w || 0, h: p.h || 0, sz: p.size || 0,
      file: p.file, poster: !!p.posterUrl, posterUrl: p.posterUrl || '', ctype: p.ctype || 'video/mp4',
    };
    await kv.put(env, 'v:' + id, v);
    const [vl, uv] = await Promise.all([kv.get(env, VINDEX), kv.get(env, 'uv:' + me.id)]);
    const nvl = [id, ...((vl || []).filter((x) => x !== id))].slice(0, 1500);
    const nuv = [id, ...((uv || []).filter((x) => x !== id))].slice(0, 500);
    await Promise.all([kv.put(env, VINDEX, nvl), kv.put(env, 'uv:' + me.id, nuv), kv.del(env, 'pend:' + id)]);
    return json({ video: pubVideo(v, me, new Set(), new Set()) });
  }

  if (parts[0] === 'video' && parts.length === 2 && m === 'DELETE') {
    const id = parts[1];
    const v = await kv.get(env, 'v:' + id);
    if (!v) return bad('الفيديو مش موجود.', 404);
    if (v.uid !== me.id) return bad('ده مش فيديوك.', 403);
    await kv.del(env, 'v:' + id);
    const [vl, uv] = await Promise.all([kv.get(env, VINDEX), kv.get(env, 'uv:' + me.id)]);
    await Promise.all([
      kv.put(env, VINDEX, (vl || []).filter((x) => x !== id)),
      kv.put(env, 'uv:' + me.id, (uv || []).filter((x) => x !== id)),
      kv.del(env, 'cm:' + id),
      kv.del(env, 'L:' + id),
      kv.del(env, 'C:' + id),
      kv.del(env, 'V:' + id),
    ]);
    await dropRelease(env, 'v-' + id);
    return json({ ok: true });
  }

  // ---------- profile / discover ----------
  if (path === '/profile' && m === 'GET') {
    const handle = String(url.searchParams.get('h') || '').toLowerCase();
    const u = handle === me.h ? me : await userByHandle(env, handle);
    if (!u) return bad('المستخدم مش موجود.', 404);
    const ids = (await kv.get(env, 'uv:' + u.id)) || [];
    const docs = await videoDocs(env, ids.slice(0, 60));
    const [fg, lk, fr] = await Promise.all([
      followsOf(env, me.id),
      likedOf(env, me.id),
      kv.get(env, 'fr:' + u.id),
    ]);
    const likes = docs.reduce((s2, v) => s2 + (v.lk || []).length, 0);
    return json({
      user: pubUser(u),
      videos: docs.map((v) => pubVideo(v, me, fg, lk)),
      counts: { videos: ids.length, followers: (fr || []).length, following: ((await kv.get(env, 'fg:' + u.id)) || []).length, likes },
      following: fg.has(u.id),
      isMe: u.id === me.id,
    });
  }

  if (path === '/discover' && m === 'GET') {
    const ids = ((await kv.get(env, VINDEX)) || []).slice(0, 150);
    const docs = await videoDocs(env, ids);
    const tags = new Map();
    for (const v of docs) {
      for (const t of v.tags || []) {
        const cur = tags.get(t) || { tag: t, n: 0, views: 0 };
        cur.n++;
        cur.views += v.v || 0;
        tags.set(t, cur);
      }
    }
    const top = [...tags.values()].sort((a, b) => b.views + b.n * 5 - (a.views + a.n * 5)).slice(0, 24);
    return json({ tags: top, total: docs.length });
  }

  if (path === '/tag' && m === 'GET') {
    const tag = String(url.searchParams.get('t') || '').toLowerCase();
    const ids = ((await kv.get(env, VINDEX)) || []).slice(0, 300);
    const docs = await videoDocs(env, ids);
    const [fg, lk] = await Promise.all([followsOf(env, me.id), likedOf(env, me.id)]);
    const items = docs.filter((v) => (v.tags || []).includes(tag)).map((v) => pubVideo(v, me, fg, lk));
    return json({ items });
  }

  return bad('مش موجود.', 404);
}
