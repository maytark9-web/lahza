import {
  b64, rid, now, json, bad, kv, hashPass, makeSession, readSession, sessionCookie,
  putAsset, dropRelease, clean, tagsOf, HANDLE_RE, COLOR_RE,
} from './lib.js';

const MAX_MB = 2048; // 2 جيجا للفيديو الواحد
const PART_SIZE = 40 * 1024 * 1024; // 40 ميجا للجزء، تحت حد Cloudflare (100 ميجا) بمساحة أمان
const VINDEX = 'vl'; // array of video ids, newest first

// ---------- حد للمحاولات (best effort جوه الـ isolate) ----------
// مفيش KV هنا عن قصد: أي كتابة على KV بتاكل من حصة اليوم، والحد ده ما يستاهلش.
const RL = new Map();
function limited(key, max, ms) {
  if (RL.size > 20000) RL.clear();
  const t = now();
  const cur = RL.get(key);
  if (!cur || t - cur.t > ms) { RL.set(key, { n: 1, t }); return false; }
  cur.n++;
  return cur.n > max;
}
const ipOf = (request) => String(request.headers.get('cf-connecting-ip') || 'local');
const tooMany = () => json({ error: 'محاولات كتير، جرّب تاني بعد شوية.' }, 429, { 'Retry-After': '300' });

const dbOn = (env) => !!(env && env.DB);
const rowToUser = (r) => (r ? {
  id: r.id, h: r.handle, n: r.name, s: r.salt, p: r.pass, bio: r.bio, av: r.av,
  hue: r.hue, c: r.created, fc: r.fc, bm: r.bm, dg: r.dg, banned: r.banned, warns: r.warns,
  phone: r.phone, email: r.email, priv: r.priv, cmt_who: r.cmt_who, dm_who: r.dm_who, teacher: r.teacher, center: r.center, rank: r.rank || '',
  prefs: (() => { try { return r.prefs ? JSON.parse(r.prefs) : {}; } catch (e) { return {}; } })(),
} : null);

async function userById(env, uid) {
  if (!uid) return null;
  if (dbOn(env)) {
    try {
      const r = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(uid).first();
      if (r) return rowToUser(r);
    } catch (e) {}
  }
  return await kv.get(env, 'u:' + uid);
}

const phoneKey = (v) => {
  let d = String(v || '').replace(/[^0-9]/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('20') && d.length === 12) d = '0' + d.slice(2);
  return d;
};
const isPhone = (v) => /^[+0-9][0-9\s-]{6,18}$/.test(String(v || '').trim());
const isEmail = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(v || '').trim());

async function userByEmail(env, email) {
  if (!dbOn(env)) return null;
  try {
    const r = await env.DB.prepare('SELECT * FROM users WHERE lower(email)=?').bind(String(email).toLowerCase().trim()).first();
    return rowToUser(r);
  } catch (e) { return null; }
}

async function userByPhone(env, phone) {
  if (!dbOn(env)) return null;
  try {
    const r = await env.DB.prepare('SELECT * FROM users WHERE phone=?').bind(phoneKey(phone)).first();
    return rowToUser(r);
  } catch (e) { return null; }
}

// الدخول بالرقم أو البريد أو اسم المستخدم
// جدول identifiers بيسمح لأكتر من رقم/بريد يدخلوا على نفس الحساب
async function userByIdentifier(env, ident) {
  const v = String(ident || '').trim();
  if (!v) return null;
  const key = isEmail(v) ? String(v).toLowerCase() : isPhone(v) ? phoneKey(v) : '';
  if (key && dbOn(env)) {
    try {
      const r = await env.DB.prepare('SELECT uid FROM identifiers WHERE ident=?').bind(key).first();
      if (r && r.uid) {
        const u = await userById(env, r.uid);
        if (u) return u;
      }
    } catch (e) {}
  }
  if (isEmail(v)) return (await userByEmail(env, v)) || null;
  if (isPhone(v)) return (await userByPhone(env, v)) || null;
  return await userByHandle(env, v.toLowerCase());
}

async function makeHandle(env, base) {
  const seed = String(base || 'plus').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 12) || 'plus';
  for (let i = 0; i < 40; i++) {
    const cand = (seed + (i ? String(1000 + Math.floor(Math.random() * 9000)) : '')).slice(0, 20);
    if (cand.length < 3) continue;
    if (!(await userByHandle(env, cand))) return cand;
  }
  return 'u' + Math.random().toString(36).slice(2, 12);
}

async function userByHandle(env, handle) {
  if (dbOn(env)) {
    try {
      const r = await env.DB.prepare('SELECT * FROM users WHERE handle=?').bind(handle).first();
      if (r) return rowToUser(r);
    } catch (e) {}
  }
  const uid = await env.KV.get('h:' + handle);
  if (!uid) return null;
  return await kv.get(env, 'u:' + uid);
}

// حفظ المستخدم: D1 هو المسار الأساسي، و KV احتياطي لو القاعدة وقعت
async function saveUser(env, u) {
  if (dbOn(env)) {
    try {
      await env.DB.prepare(
        `INSERT INTO users (id,handle,name,salt,pass,bio,av,hue,created,fc,bm,dg,banned,warns,phone,email,priv,cmt_who,dm_who,prefs)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET handle=excluded.handle, name=excluded.name, salt=excluded.salt,
           pass=excluded.pass, bio=excluded.bio, av=excluded.av, hue=excluded.hue, created=excluded.created,
           fc=excluded.fc, bm=excluded.bm, dg=excluded.dg, banned=excluded.banned, warns=excluded.warns,
           phone=excluded.phone, email=excluded.email, priv=excluded.priv,
           cmt_who=excluded.cmt_who, dm_who=excluded.dm_who, prefs=excluded.prefs`
      ).bind(u.id, u.h, u.n || '', u.s || '', u.p || '', u.bio || '', u.av || '', u.hue || 0, u.c || 0,
        u.fc || 0, u.bm || null, u.dg || null, u.banned ? 1 : 0, u.warns || 0,
        u.phone || null, u.email || null, u.priv ? 1 : 0, u.cmt_who || 'all', u.dm_who || 'all',
        u.prefs ? JSON.stringify(u.prefs) : null).run();
      await env.DB.prepare('UPDATE users SET teacher=?, center=?, rank=? WHERE id=?').bind(u.teacher ? 1 : 0, u.center ? 1 : 0, u.rank || null, u.id).run();
      return 'd1';
    } catch (e) {}
  }
  await kv.put(env, 'u:' + u.id, u);
  await env.KV.put('h:' + u.h, u.id);
  return 'kv';
}

function badgeOf(u) {
  if (!u) return null;
  if (u.bm === 'gold' || u.bm === 'blue' || u.bm === 'black') return u.bm;
  const fc = u.fc || 0;
  return u.gold ? 'gold' : fc >= 10000 ? 'blue' : fc >= 1000 ? 'black' : null;
}

// شارات + صفة المدرّس للعناصر: D1 هو المصدر الأساسي، KV احتياطي
async function authorMarks(env, uids) {
  const m = new Map(); // uid -> { badge, teacher }
  const ids = [...new Set(uids.filter(Boolean))];
  if (dbOn(env) && ids.length) {
    try {
      for (let i = 0; i < ids.length; i += 80) {
        const chunk = ids.slice(i, i + 80);
        const q = `SELECT id,bm,dg,teacher,center,rank FROM users WHERE id IN (${chunk.map(() => '?').join(',')})`;
        const r = await env.DB.prepare(q).bind(...chunk).all();
        for (const row of r.results || []) m.set(row.id, { badge: badgeOf({ bm: row.bm, dg: row.dg }), teacher: !!row.teacher, center: !!row.center, senior: row.rank === 'senior' });
      }
      return m;
    } catch (e) {}
  }
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const docs = await kv.many(env, chunk.map((u) => 'u:' + u));
    chunk.forEach((u, k) => {
      const d = docs instanceof Map ? docs.get('u:' + u) : docs[k];
      if (d) m.set(u, { badge: badgeOf(d), teacher: !!d.teacher, center: !!d.center, senior: d.rank === 'senior' });
    });
  }
  return m;
}

async function withBadges(env, items) {
  const m = await authorMarks(env, items.map((i) => i.uid));
  for (const it of items) {
    const v = m.get(it.uid);
    it.ab = (v && v.badge) || null;
    if (v && v.teacher) it.tch = 1;
    if (v && v.center) it.ctr = 1;
    if (v && v.senior) it.sr = 1;
  }
  return items;
}

function pubUser(u) {
  if (!u) return null;
  const badge = badgeOf(u);
  return { id: u.id, handle: u.h, name: u.n, bio: u.bio || '', c: u.c, hue: u.hue || 0, av: u.av || '', verified: !!badge, badge, teacher: !!u.teacher, center: !!u.center, senior: u.rank === 'senior' || u.senior === true, int: u.int || [], intDone: !!(u.intAsked || (u.int || []).length) };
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
  const [L, C, V, S2] = await Promise.all([
    bulk(env, docs.map((d) => 'L:' + d.id)),
    bulk(env, docs.map((d) => 'C:' + d.id)),
    bulk(env, docs.map((d) => 'V:' + d.id)),
    bulk(env, docs.map((d) => 'S:' + d.id)),
  ]);
  return docs.map((d) => ({
    ...d,
    lk: L.get('L:' + d.id) || [],
    sv: S2.get('S:' + d.id) || [],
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
    sl: v.sl || [],
    pl: v.pl || '',
    tn: v.tn || '',
    beta: !!v.beta,
    c: v.c,
    d: v.d || 0,
    w: v.w || 0,
    h: v.h || 0,
    likes: (v.lk || []).length,
    saves: (v.sv || []).length,
    comments: v.cmc || 0,
    views: (v.st && v.st.v) || 0,
    completes: (v.st && v.st.cp) || 0,
    poster: !!v.poster,
    type: v.type === 'photo' ? 'photo' : 'video',
    imgs: Array.isArray(v.imgs) && v.imgs.length ? v.imgs : null,
    liked: likedSet ? likedSet.has(v.id) : false,
    followed: follows ? follows.has(v.uid) : false,
    mine: me ? v.uid === me.id : false,
    trim: v.trim || null,
    speed: v.speed || 1,
    filter: v.filter || '',
    overlay: v.overlay || null,
    sound: v.sound || null,
    duet: v.duet ? { id: v.duet.id, handle: v.duet.handle, name: v.duet.name, kind: v.duet.kind } : null,
  };
}


// الأدمن: قايمة في 'admins' + مؤشر 'admin' القديم للتوافق
async function adminIds(env) {
  const list = (await kv.get(env, 'admins')) || [];
  const ids = new Set(Array.isArray(list) ? list : []);
  try {
    const legacy = await env.KV.get('admin');
    if (legacy) ids.add(legacy);
  } catch (e) {}
  return ids;
}

async function isAdmin(env, me) {
  if (!me) return false;
  return (await adminIds(env)).has(me.id);
}

async function meOf(env, request) {
  const uid = await readSession(env, request);
  if (!uid) return null;
  return await userById(env, uid);
}

// ---------- moderation ----------
const MOD_PROMPT = `إنت مراجع محتوى لمنصة فيديو قصير مصرية. هتاخد كابشن الفيديو وصورته.
راجع لو فيه: محتوى جنسي، عنف، تهديد، تنمّر، كراهية، مخدرات، محتوى يضر أطفال، انتحال شخصية، سبام/إعلان مضلّل، أو موسيقى تجارية معروفة.
متعتبرش الكلام العادي أو المزاح أو الرياضة أو الطبخ مخالف.
رجّع JSON بس بالشكل ده من غير أي كلام تاني:
{"verdict":"ok"|"review"|"block","category":"","reason":"سبب قصير بالعربي"}`;

function parseJsonLoose(t) {
  const s2 = String(t || '').replace(/```json|```/g, '').trim();
  const i = s2.indexOf('{');
  const j = s2.lastIndexOf('}');
  if (i < 0 || j < 0) return null;
  try { return JSON.parse(s2.slice(i, j + 1)); } catch { return null; }
}

export async function aiText(env, prompt) {
  // المسار المباشر بمفتاح المنصة، وبعده البوابة كاحتياطي
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=' + env.GEMINI_KEY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    if (r.ok) {
      const d = await r.json();
      const c = d.candidates && d.candidates[0];
      const t = c && c.content && c.content.parts && c.content.parts[0] && c.content.parts[0].text;
      if (t) return { text: t, via: 'direct' };
    }
  } catch (e) {}
  try {
    const ac = new AbortController();
    const tm = setTimeout(() => ac.abort(), 20000);
    const r = await fetch(env.MOD_PROXY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-kino-device': 'lahza-moderation' },
      body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] }),
      signal: ac.signal,
    });
    clearTimeout(tm);
    if (r.ok) {
      const d = await r.json();
      if (d.text) return { text: d.text, via: 'proxy' };
    }
    return { text: '', via: 'none', status: r.status };
  } catch (e) {
    return { text: '', via: 'none', err: String((e && e.message) || e) };
  }
}

export async function moderate(env, caption, posterUrl) {
  const text = MOD_PROMPT + '\n\nالكابشن: ' + String(caption || '').slice(0, 300);
  const parse = (t) => {
    const j = parseJsonLoose(t);
    if (!j) return null;
    const verdict = ['ok', 'review', 'block'].includes(j.verdict) ? j.verdict : 'review';
    return { verdict, reason: clean(j.reason, 160), category: clean(j.category, 40) };
  };
  const out = await aiText(env, text);
  if (out.text) {
    const p2 = parse(out.text);
    if (p2) return { ...p2, via: out.via };
    return { verdict: 'review', reason: 'رد غير واضح من الفحص', category: '', via: out.via };
  }
  return { verdict: 'review', reason: 'الفحص مش متاح دلوقتي', category: '', via: 'none' };
}

async function queueReport(env, rep) {
  const list = (await kv.get(env, 'reps')) || [];
  list.unshift(rep);
  await kv.put(env, 'reps', list.slice(0, 300));
}

// ---------- notifications & dms ----------
async function pushNotif(env, toUid, n) {
  if (!toUid || !n || toUid === n.from.uid) return;
  const list = (await kv.get(env, 'nt:' + toUid)) || [];
  list.unshift({ id: rid(8), ...n, c: now(), read: false });
  await kv.put(env, 'nt:' + toUid, list.slice(0, 120));
}

function mentions(text) {
  const out = [];
  const re = /@([a-z0-9_.]{3,20})/g;
  let m;
  while ((m = re.exec(String(text || '')))) if (!out.includes(m[1])) out.push(m[1]);
  return out.slice(0, 5);
}

async function notifyMentions(env, text, from, vid) {
  for (const h of mentions(text)) {
    const uid = await env.KV.get('h:' + h);
    if (uid) await pushNotif(env, uid, { type: 'mention', from, vid });
  }
}

async function followsOf(env, uid) {
  const out = new Set((await kv.get(env, 'fg:' + uid)) || []);
  if (dbOn(env)) {
    try {
      const r = await env.DB.prepare('SELECT target FROM follows WHERE uid=?').bind(uid).all();
      for (const row of r.results || []) out.add(row.target);
    } catch (e) {}
  }
  return out;
}

async function followersOf(env, uid) {
  const out = new Set((await kv.get(env, 'fr:' + uid)) || []);
  if (dbOn(env)) {
    try {
      const r = await env.DB.prepare('SELECT uid FROM follows WHERE target=?').bind(uid).all();
      for (const row of r.results || []) out.add(row.uid);
    } catch (e) {}
  }
  return out;
}

async function savedOf(env, uid) {
  return new Set((await kv.get(env, 'sv:' + uid)) || []);
}

async function likedOf(env, uid) {
  // like state per user is derived from the videos in the payload; a per-user set is
  // cheap enough for the volumes here and keeps feed building to one extra read.
  return new Set((await kv.get(env, 'lk:' + uid)) || []);
}

export async function handleApi(request, env, url, ctx) {
  const path = url.pathname.slice(4) || '/';
  const m = request.method;
  const parts = path.split('/').filter(Boolean);

  // ---------- auth ----------
  if (path === '/signup' && m === 'POST') {
    if (limited('su:' + ipOf(request), 5, 3600e3)) return tooMany();
    const b = await request.json().catch(() => ({}));
    const rawHandle = String(b.handle || '').toLowerCase().trim();
    const name = clean(b.name, 40) || rawHandle || 'مستخدم';
    const pass = String(b.pass || '');
    const phoneIn = isPhone(b.phone) ? phoneKey(b.phone) : '';
    const emailIn = isEmail(b.email) ? String(b.email).toLowerCase().trim() : '';
    if (b.phone && !phoneIn) return bad('رقم الموبايل مش مظبوط.');
    if (b.email && !emailIn) return bad('البريد الإلكتروني مش مظبوط.');
    if (!phoneIn && !emailIn && !rawHandle) return bad('اكتب رقم الموبايل أو البريد الإلكتروني.');
    if (phoneIn && (await userByPhone(env, phoneIn))) return bad('الرقم ده متسجل قبل كده، جرّب تدخل بيه.');
    if (emailIn && (await userByEmail(env, emailIn))) return bad('البريد ده متسجل قبل كده، جرّب تدخل بيه.');
    let handle = rawHandle;
    if (handle) {
      if (!HANDLE_RE.test(handle)) return bad('اسم المستخدم لازم يكون 3–20 حرف إنجليزي أو رقم أو _ .');
      if (await userByHandle(env, handle)) return bad('اسم المستخدم ده محجوز، جرّب غيره.');
    } else {
      handle = await makeHandle(env, emailIn ? emailIn.split('@')[0] : 'plus');
    }
    const id = rid(10);
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const u = {
      id, h: handle, n: name, s: salt, p: await hashPass(pass, salt),
      bio: '', c: now(), hue: Math.floor(Math.random() * 360),
      phone: phoneIn || null, email: emailIn || null,
    };
    await saveUser(env, u);
    if (dbOn(env)) {
      try {
        if (phoneIn) await env.DB.prepare('INSERT OR REPLACE INTO identifiers (ident,kind,uid,created) VALUES (?,?,?,?)').bind(phoneIn, 'phone', id, now()).run();
        if (emailIn) await env.DB.prepare('INSERT OR REPLACE INTO identifiers (ident,kind,uid,created) VALUES (?,?,?,?)').bind(emailIn, 'email', id, now()).run();
      } catch (e) {}
    }
    if (!(await adminIds(env)).size) await kv.put(env, 'admins', [id]);
    const sid = await makeSession(env, id);
    return json({ user: pubUser(u) }, 200, { 'Set-Cookie': sessionCookie(sid) });
  }

  if (path === '/login' && m === 'POST') {
    if (limited('li:' + ipOf(request), 15, 600e3)) return tooMany();
    const b = await request.json().catch(() => ({}));
    const ident = String(b.id || b.handle || '').trim();
    const u = await userByIdentifier(env, ident);
    // نفس الرسالة في الحالتين: ما نعرفش الغريب إذا الاسم موجود ولا لأ
    if (!u) return bad('الاسم أو الباسورد غلط.', 401);
    if ((await hashPass(String(b.pass || ''), u.s)) !== u.p) return bad('الاسم أو الباسورد غلط.', 401);
    if (u.banned) return bad('الحساب ده موقوف. كلّم إدارة بلس.', 403);
    const sid = await makeSession(env, u.id);
    return json({ user: pubUser(u) }, 200, { 'Set-Cookie': sessionCookie(sid) });
  }

  if (path === '/logout' && m === 'POST') {
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
  }

  const me = await meOf(env, request);

  if (path === '/me' && m === 'GET') {
    if (!me) return json({ user: null });
    const [fg, lk, admins] = await Promise.all([followsOf(env, me.id), likedOf(env, me.id), adminIds(env)]);
    return json({ user: pubUser(me), following: [...fg], likes: [...lk], admin: admins.has(me.id) });
  }

  // everything else needs an account
  if (!me) return bad('لازم تسجل دخول الأول.', 401);

  // ---------- feed candidates ----------
  if (path === '/candidates' && m === 'GET') {
    const n = Math.min(200, Number(url.searchParams.get('n') || 120));
    const ids = ((await kv.get(env, VINDEX)) || []).slice(0, n);
    const [docs, fg, lk, blk] = await Promise.all([videoDocs(env, ids), followsOf(env, me.id), likedOf(env, me.id), kv.get(env, 'blk:' + me.id)]);
    const blocked = new Set(blk || []);
    const items = await withBadges(env, docs.filter((v) => !blocked.has(v.uid) && !v.hidden).map((v) => pubVideo(v, me, fg, lk)));
    return json({ items, following: [...fg], me: pubUser(me) });
  }

  // ---------- single video ----------
  if (parts[0] === 'video' && parts.length === 2 && m === 'GET') {
    const v = await kv.get(env, 'v:' + parts[1]);
    if (!v) return bad('الفيديو مش موجود.', 404);
    // الفيديو المخفي (موديريشن) ما يتفتحش من اللينك كمان
    if (v.hidden) return bad('الفيديو مش متاح.', 404);
    const [fg, lk] = await Promise.all([followsOf(env, me.id), likedOf(env, me.id)]);
    return json({ video: (await withBadges(env, [pubVideo(v, me, fg, lk)]))[0] });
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
    if (on && v.uid !== me.id) {
      await pushNotif(env, v.uid, { type: 'like', from: { uid: me.id, handle: me.h, name: me.n }, vid: id });
    }
    return json({ likes: set.size, liked: !!on });
  }

  if (path === '/save' && m === 'POST') {
    const { id, on } = await request.json().catch(() => ({}));
    const v = await kv.get(env, 'v:' + id);
    if (!v) return bad('الفيديو مش موجود.', 404);
    const set = new Set((await kv.get(env, 'S:' + id)) || []);
    const mine = new Set((await kv.get(env, 'sv:' + me.id)) || []);
    if (on) { set.add(me.id); mine.add(id); } else { set.delete(me.id); mine.delete(id); }
    await Promise.all([kv.put(env, 'S:' + id, [...set]), kv.put(env, 'sv:' + me.id, [...mine])]);
    return json({ saves: set.size, saved: !!on });
  }

  if (path === '/saved' && m === 'GET') {
    const ids = ((await kv.get(env, 'sv:' + me.id)) || []).slice().reverse();
    const docs = await videoDocs(env, ids.slice(0, 120));
    const [fg, lk] = await Promise.all([followsOf(env, me.id), likedOf(env, me.id)]);
    const items = await withBadges(env, docs.filter((v) => !v.hidden).map((v) => pubVideo(v, me, fg, lk)));
    return json({ ids: docs.map((v) => v.id), items });
  }

  if (path === '/follow' && m === 'POST') {
    const { uid, on } = await request.json().catch(() => ({}));
    if (uid === me.id) return bad('مش ممكن تتابع نفسك.');
    const target = await userById(env, uid);
    if (!target) return bad('المستخدم مش موجود.', 404);
    const mine = await followsOf(env, me.id);
    const theirs = await followersOf(env, uid);
    if (on) { mine.add(uid); theirs.add(me.id); } else { mine.delete(uid); theirs.delete(me.id); }
    target.fc = theirs.size;
    await Promise.all([
      kv.put(env, 'fg:' + me.id, [...mine]),
      kv.put(env, 'fr:' + uid, [...theirs]),
      kv.put(env, 'u:' + uid, target),
    ]);
    if (dbOn(env)) {
      try {
        if (on) await env.DB.prepare('INSERT OR REPLACE INTO follows (uid,target,created) VALUES (?,?,?)').bind(me.id, uid, now()).run();
        else await env.DB.prepare('DELETE FROM follows WHERE uid=? AND target=?').bind(me.id, uid).run();
      } catch (e) {}
    }
    if (on) await pushNotif(env, uid, { type: 'follow', from: { uid: me.id, handle: me.h, name: me.n } });
    return json({ following: !!on, followers: theirs.size });
  }

  if (path === '/avatar' && m === 'POST') {
    const { data } = await request.json().catch(() => ({}));
    const s = String(data || '');
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) return bad('الصورة مش مفهومة.');
    if (s.length > 90000) return bad('الصورة كبيرة، جرّب صورة أصغر.');
    me.av = s;
    await saveUser(env, me);
    return json({ av: s, user: pubUser(me) });
  }

  if (path === '/interests' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const tags = (Array.isArray(b.tags) ? b.tags : [])
      .map((x) => clean(String(x || ''), 24).replace(/^#/, '').trim())
      .filter(Boolean)
      .slice(0, 12);
    me.int = tags;
    me.intAsked = 1;
    await kv.put(env, 'u:' + me.id, me);
    return json({ user: pubUser(me), interests: tags });
  }

  if (path === '/clike' && m === 'POST') {
    const { id, cid, on, kind } = await request.json().catch(() => ({}));
    const list = (await kv.get(env, 'cm:' + id)) || [];
    const c = list.find((x) => x.id === cid);
    if (!c) return bad('التعليق مش موجود.', 404);
    const field = kind === 'dislike' ? 'dl' : 'lk';
    const other = field === 'lk' ? 'dl' : 'lk';
    const set = new Set(c[field] || []);
    const otherSet = new Set(c[other] || []);
    if (on) { set.add(me.id); otherSet.delete(me.id); } else { set.delete(me.id); }
    c[field] = [...set];
    c[other] = [...otherSet];
    await kv.put(env, 'cm:' + id, list);
    return json({ likes: (c.lk || []).length, dislikes: (c.dl || []).length, liked: !!on, kind: field });
  }

  if (path === '/comments' && m === 'GET') {
    const id = url.searchParams.get('id');
    const list = (await kv.get(env, 'cm:' + id)) || [];
    const uids = [...new Set(list.map((c) => c.uid).filter(Boolean))].slice(0, 80);
    const avs = new Map();
    for (const u of uids) {
      const doc = await kv.get(env, 'u:' + u);
      if (doc && doc.av) avs.set(u, doc.av);
    }
    const marks = await authorMarks(env, uids);
    return json({
      items: list.map((c) => {
        const mk = marks.get(c.uid) || {};
        return { ...c, av: avs.get(c.uid) || '', badge: mk.badge || null, teacher: mk.teacher ? 1 : 0, center: mk.center ? 1 : 0, senior: mk.senior ? 1 : 0 };
      }),
    });
  }

  if (path === '/comment' && m === 'POST') {
    if (limited('cm:' + me.id, 30, 600e3)) return tooMany();
    const { id, text, to } = await request.json().catch(() => ({}));
    const body = clean(text, 300);
    if (!body) return bad('اكتب تعليق الأول.');
    const v = await kv.get(env, 'v:' + id);
    if (!v) return bad('الفيديو مش موجود.', 404);
    // كلمات محظورة عند صاحب الفيديو
    const owner = v.uid ? await userById(env, v.uid) : null;
    const words = (owner && owner.prefs && Array.isArray(owner.prefs.keywords)) ? owner.prefs.keywords : [];
    if (words.length && words.some((w) => w && body.toLowerCase().includes(String(w).toLowerCase()))) {
      return bad('التعليق فيه كلمة صاحب الفيديو مش بيقبلها.');
    }
    if (v.hidden) return bad('الفيديو مش متاح.', 404);
    const list = (await kv.get(env, 'cm:' + id)) || [];
    const parent = to ? list.find((x) => x.id === to) : null;
    const c = { id: rid(8), uid: me.id, handle: me.h, name: me.n, text: body, c: now(), lk: [] };
    if (parent) { c.p = parent.id; c.ph = parent.handle; }
    list.unshift(c);
    const count = Number((await kv.get(env, 'C:' + id)) || 0) + 1;
    await Promise.all([kv.put(env, 'cm:' + id, list.slice(0, 300)), kv.put(env, 'C:' + id, count)]);
    if (v.uid !== me.id) {
      await pushNotif(env, v.uid, { type: 'comment', from: { uid: me.id, handle: me.h, name: me.n }, vid: id, text: body.slice(0, 80) });
    }
    if (parent && parent.uid && parent.uid !== me.id && parent.uid !== v.uid) {
      await pushNotif(env, parent.uid, { type: 'reply', from: { uid: me.id, handle: me.h, name: me.n }, vid: id, text: body.slice(0, 80) });
    }
    await notifyMentions(env, body, { uid: me.id, handle: me.h, name: me.n }, id);
    return json({ comment: c, comments: count });
  }

  // batched watch stats: one write per video touched
  if (path === '/stats' && m === 'POST') {
    if (limited('st:' + me.id, 60, 600e3)) return tooMany();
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
    return json({ id, maxMB: MAX_MB, partSize: PART_SIZE, chunked: size > PART_SIZE });
  }

  // رفع مجزّأ: كل جزء بيتخزن كـ asset لوحده في نفس الـ release
  if (parts[0] === 'video' && parts[2] === 'part' && m === 'PUT') {
    const id = parts[1];
    const n = Number(parts[3]);
    if (!Number.isInteger(n) || n < 0 || n > 200) return bad('رقم الجزء غلط.');
    const p = await kv.get(env, 'pend:' + id);
    if (!p || p.uid !== me.id) return bad('الجلسة انتهت، جرّب ترفع تاني.', 403);
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength) return bad('الجزء فاضي.');
    if (bytes.byteLength > PART_SIZE + 1024 * 1024) return bad('الجزء أكبر من المسموح.', 413);
    const url = await putAsset(env, 'v-' + id, id + '.p' + n, bytes, 'video/mp4');
    const cur = (await kv.get(env, 'pend:' + id)) || p;
    cur.parts = cur.parts || {};
    cur.parts[n] = { size: bytes.byteLength, url };
    cur.pctype = 'video/mp4';
    cur.got = Object.keys(cur.parts).reduce((a, k) => a + (cur.parts[k].size || 0), 0);
    if (cur.got > MAX_MB * 1024 * 1024) return bad(`أقصى حجم للفيديو ${MAX_MB} ميجا.`, 413);
    await kv.put(env, 'pend:' + id, cur);
    return json({ ok: true, n, bytes: bytes.byteLength, got: cur.got, size: cur.size });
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
    let partsList = null;
    if (p.parts && Object.keys(p.parts).length) {
      const idx = Object.keys(p.parts).map(Number).sort((a, b) => a - b);
      const want = Math.ceil((p.size || 0) / PART_SIZE) || 1;
      if (idx.length !== want || idx.some((k, i) => k !== i)) return bad('الفيديو ما اترفعش كامل، جرّب ترفع تاني.');
      partsList = idx.map((k) => ({ size: p.parts[k].size || 0, url: p.parts[k].url }));
      const sum = partsList.reduce((a, x) => a + x.size, 0);
      if (Math.abs(sum - (p.size || 0)) > 2) return bad('حجم الفيديو مش مظبوط، جرّب ترفع تاني.');
      p.file = partsList[0].url;
      p.ctype = p.pctype || 'video/mp4';
    }
    if (!p.file) return bad('الفيديو ما اترفعش كامل.');
    const b = await request.json().catch(() => ({}));
    const cap = clean(b.caption, 300);
    const place = clean(String(b.place || ''), 40);
    const teacher = clean(String(b.teacher || ''), 40);
    const labels = (Array.isArray(b.labels) ? b.labels : String(b.labels || '').split(','))
      .map((x) => clean(String(x || ''), 40))
      .filter(Boolean)
      .slice(0, 5);
    const trim = Array.isArray(b.trim) && b.trim.length === 2
      ? [Math.max(0, Number(b.trim[0]) || 0), Math.min(p.d || 999, Number(b.trim[1]) || (p.d || 0))]
      : null;
    const speed = [0.5, 1, 1.5, 2].includes(Number(b.speed)) ? Number(b.speed) : 1;
    const filter = clean(b.filter, 20);
    const overlay = b.overlay && b.overlay.text
      ? { text: clean(b.overlay.text, 90), pos: ['top', 'mid', 'bottom'].includes(b.overlay.pos) ? b.overlay.pos : 'bottom', color: COLOR_RE.test(String(b.overlay.color || '')) ? String(b.overlay.color) : '#ffffff' }
      : null;
    let duet = null;
    if (b.duetOf) {
      const src = await kv.get(env, 'v:' + b.duetOf);
      if (src) duet = { id: src.id, uid: src.uid, handle: src.handle, name: src.name, file: src.file, kind: b.duetKind === 'stitch' ? 'stitch' : 'duet', trim: src.trim || null };
    }
    let sound = null;
    if (b.soundId) {
      const snd = await kv.get(env, 'snd:' + b.soundId);
      if (snd) sound = { id: snd.id, title: snd.title, url: snd.url };
    }
    const v = {
      id, uid: me.id, handle: me.h, name: me.n,
      cap, tags: tagsOf(cap), c: now(), d: p.d || 0, w: p.w || 0, h: p.h || 0, sz: p.size || 0, av: me.av || '',
      trim, speed, filter, overlay, sound, duet, sl: labels, pl: place, tn: teacher, beta: b.beta === true,
      file: p.file, poster: !!p.posterUrl, posterUrl: p.posterUrl || '', ctype: p.ctype || 'video/mp4',
    };
    if (partsList && partsList.length > 1) v.parts = partsList;
    await kv.put(env, 'v:' + id, v);
    const checkIt = async () => {
      const mod = await moderate(env, cap, p.posterUrl || '');
      if (mod.verdict === 'ok') return;
      const cur = (await kv.get(env, 'v:' + id)) || v;
      cur.mod = mod;
      if (mod.verdict === 'block') cur.hidden = true;
      await kv.put(env, 'v:' + id, cur);
      await queueReport(env, { id: rid(8), vid: id, uid: me.id, handle: me.h, type: 'auto', reason: mod.reason, category: mod.category, verdict: mod.verdict, c: now() });
    };
    if (ctx && ctx.waitUntil) ctx.waitUntil(checkIt().catch(() => {}));
    if (sound) {
      const snd2 = await kv.get(env, 'snd:' + sound.id);
      if (snd2) { snd2.uses = (snd2.uses || 0) + 1; await kv.put(env, 'snd:' + sound.id, snd2); }
    }
    const [vl, uv] = await Promise.all([kv.get(env, VINDEX), kv.get(env, 'uv:' + me.id)]);
    const nvl = [id, ...((vl || []).filter((x) => x !== id))].slice(0, 1500);
    const nuv = [id, ...((uv || []).filter((x) => x !== id))].slice(0, 500);
    await Promise.all([kv.put(env, VINDEX, nvl), kv.put(env, 'uv:' + me.id, nuv), kv.del(env, 'pend:' + id)]);
    await notifyMentions(env, cap, { uid: me.id, handle: me.h, name: me.n }, id);
    return json({ video: (await withBadges(env, [pubVideo(v, me, new Set(), new Set())]))[0], review: 'pending' });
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


  // ---------- بوست صور (زي تيك توك): لحد 35 صورة ----------
  if (path === '/photo/init' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const count = Math.max(1, Math.min(35, Number(b.count) || 1));
    const id = rid(10);
    await kv.put(env, 'pend:' + id, { id, uid: me.id, c: now(), kind: 'photo', count, imgs: {}, size: 0, d: 0 });
    return json({ id, count, max: 35 });
  }

  if (parts[0] === 'photo' && parts[2] && m === 'PUT' && parts.length === 3) {
    const id = parts[1];
    const n = Number(parts[2]);
    if (!Number.isInteger(n) || n < 0 || n > 34) return bad('رقم الصورة غلط.');
    const p = await kv.get(env, 'pend:' + id);
    if (!p || p.uid !== me.id || p.kind !== 'photo') return bad('الجلسة انتهت، جرّب ترفع تاني.', 403);
    const ctype = String(request.headers.get('content-type') || 'image/jpeg').split(';')[0];
    if (!/^image\/(jpeg|jpg|png|webp)$/.test(ctype)) return bad('الملف لازم يكون صورة.');
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength) return bad('الصورة فاضية.');
    if (bytes.byteLength > 8 * 1024 * 1024) return bad('أقصى حجم للصورة 8 ميجا.', 413);
    const url = await putAsset(env, 'v-' + id, id + '.' + n + '.jpg', bytes, 'image/jpeg');
    const cur = (await kv.get(env, 'pend:' + id)) || p;
    cur.imgs = cur.imgs || {};
    cur.imgs[n] = { url, size: bytes.byteLength, w: Number(request.headers.get('x-img-w') || 0) || 0, h: Number(request.headers.get('x-img-h') || 0) || 0 };
    cur.size = Object.keys(cur.imgs).reduce((a, k) => a + (cur.imgs[k].size || 0), 0);
    await kv.put(env, 'pend:' + id, cur);
    return json({ ok: true, n, got: Object.keys(cur.imgs).length });
  }

  if (parts[0] === 'photo' && parts[2] === 'publish' && m === 'POST') {
    const id = parts[1];
    const p = await kv.get(env, 'pend:' + id);
    if (!p || p.uid !== me.id || p.kind !== 'photo') return bad('الجلسة انتهت.', 403);
    const have = Object.keys(p.imgs || {}).map(Number).sort((a, b) => a - b);
    if (!have.length) return bad('ارفع صورة واحدة على الأقل.');
    if (have.length !== (p.count || have.length)) return bad('فيه صور ما اترفعتش كاملة، جرّب ترفع تاني.');
    if (have.some((k, i) => k !== i)) return bad('ترتيب الصور مش مظبوط، جرّب ترفع تاني.');
    const imgs = have.map((k) => ({ url: p.imgs[k].url, w: p.imgs[k].w || 0, h: p.imgs[k].h || 0 }));
    const b = await request.json().catch(() => ({}));
    const cap = clean(b.caption, 300);
    const place = clean(String(b.place || ''), 40);
    const teacher = clean(String(b.teacher || ''), 40);
    const labels = (Array.isArray(b.labels) ? b.labels : String(b.labels || '').split(','))
      .map((x) => clean(String(x || ''), 40))
      .filter(Boolean)
      .slice(0, 5);
    let sound = null;
    if (b.soundId) {
      const snd = await kv.get(env, 'snd:' + b.soundId);
      if (snd) sound = { id: snd.id, title: snd.title, url: snd.url };
    }
    const first = imgs[0];
    const v = {
      id, uid: me.id, handle: me.h, name: me.n,
      cap, tags: tagsOf(cap), c: now(), d: 0,
      w: first.w || 0, h: first.h || 0, sz: p.size || 0, av: me.av || '',
      trim: null, speed: 1, filter: '', overlay: null, sound, duet: null,
      sl: labels, pl: place, tn: teacher, beta: b.beta === true,
      type: 'photo', imgs,
      file: first.url, poster: true, posterUrl: first.url, ctype: 'image/jpeg',
    };
    await kv.put(env, 'v:' + id, v);
    const checkIt = async () => {
      const mod = await moderate(env, cap, '');
      if (mod.verdict === 'ok') return;
      const cur = (await kv.get(env, 'v:' + id)) || v;
      cur.mod = mod;
      if (mod.verdict === 'block') cur.hidden = true;
      await kv.put(env, 'v:' + id, cur);
      await queueReport(env, { id: rid(8), vid: id, uid: me.id, handle: me.h, type: 'auto', reason: mod.reason, category: mod.category, verdict: mod.verdict, c: now() });
    };
    if (ctx && ctx.waitUntil) ctx.waitUntil(checkIt().catch(() => {}));
    if (sound) {
      const snd2 = await kv.get(env, 'snd:' + sound.id);
      if (snd2) { snd2.uses = (snd2.uses || 0) + 1; await kv.put(env, 'snd:' + sound.id, snd2); }
    }
    const [vl, uv] = await Promise.all([kv.get(env, VINDEX), kv.get(env, 'uv:' + me.id)]);
    const nvl = [id, ...((vl || []).filter((x) => x !== id))].slice(0, 1500);
    const nuv = [id, ...((uv || []).filter((x) => x !== id))].slice(0, 500);
    await Promise.all([kv.put(env, VINDEX, nvl), kv.put(env, 'uv:' + me.id, nuv), kv.del(env, 'pend:' + id)]);
    await notifyMentions(env, cap, { uid: me.id, handle: me.h, name: me.n }, id);
    return json({ video: (await withBadges(env, [pubVideo(v, me, new Set(), new Set())]))[0], review: 'pending' });
  }

  if (path === '/report' && m === 'POST') {
    if (limited('rp:' + me.id, 10, 3600e3)) return tooMany();
    const { vid, reason } = await request.json().catch(() => ({}));
    const v = await kv.get(env, 'v:' + vid);
    if (!v) return bad('الفيديو مش موجود.', 404);
    const why = clean(reason, 200) || 'بلاغ من مستخدم';
    const music = /أغنية مغني كاملة|Full song by a singer/i.test(why);
    await queueReport(env, { id: rid(8), vid, uid: me.id, handle: me.h, type: 'user', reason: why, verdict: 'review', category: music ? 'music' : '', music, c: now() });
    if (music) return json({ ok: true, verdict: 'review' });
    const judge = async () => {
      // الحكم على الكابشن نفسه بس، مش على كلام المُبلِّغ — عشان حد ما يقدرش
      // يخفي فيديو حد تاني بكلام يخلّي الفحص يرفضه.
      const mod = await moderate(env, v.cap || '', v.posterUrl || '');
      const cur = (await kv.get(env, 'v:' + vid)) || v;
      if (mod.verdict === 'block') { cur.hidden = true; await kv.put(env, 'v:' + vid, cur); }
      const list = (await kv.get(env, 'reps')) || [];
      const row = list.find((r) => r.vid === vid && r.uid === me.id);
      if (row) { row.verdict = mod.verdict; row.aiReason = mod.reason; row.category = mod.category; await kv.put(env, 'reps', list); }
    };
    if (ctx && ctx.waitUntil) ctx.waitUntil(judge().catch(() => {}));
    return json({ ok: true, verdict: 'pending' });
  }
  if (path === '/admin/queue' && m === 'GET') {
    if (!(await isAdmin(env, me))) return bad('مش من حقك.', 403);
    const list = (await kv.get(env, 'reps')) || [];
    const out = [];
    for (const r of list.slice(0, 60)) {
      const v = await kv.get(env, 'v:' + r.vid);
      out.push({ ...r, video: v ? { id: v.id, cap: v.cap, handle: v.handle, hidden: !!v.hidden, poster: !!v.poster } : null });
    }
    return json({ items: out, isAdmin: true });
  }
  if (path === '/admin/act' && m === 'POST') {
    if (!(await isAdmin(env, me))) return bad('مش من حقك.', 403);
    const { vid, action } = await request.json().catch(() => ({}));
    const v = await kv.get(env, 'v:' + vid);
    if (action === 'delete') {
      if (v) {
        await kv.del(env, 'v:' + vid);
        const vl = (await kv.get(env, VINDEX)) || [];
        await kv.put(env, VINDEX, vl.filter((x) => x !== vid));
        const uv = (await kv.get(env, 'uv:' + v.uid)) || [];
        await kv.put(env, 'uv:' + v.uid, uv.filter((x) => x !== vid));
        await Promise.all([kv.del(env, 'cm:' + vid), kv.del(env, 'L:' + vid), kv.del(env, 'C:' + vid), kv.del(env, 'V:' + vid)]);
        await dropRelease(env, 'v-' + vid);
      }
    } else if (v) {
      v.hidden = false;
      await kv.put(env, 'v:' + vid, v);
    }
    const list = (await kv.get(env, 'reps')) || [];
    await kv.put(env, 'reps', list.filter((r) => r.vid !== vid));
    return json({ ok: true });
  }

  // ---------- block ----------
  if (path === '/block' && m === 'POST') {
    const { uid, on } = await request.json().catch(() => ({}));
    if (uid === me.id) return bad('مش ممكن تحظر نفسك.');
    const list = new Set((await kv.get(env, 'blk:' + me.id)) || []);
    if (on) list.add(uid); else list.delete(uid);
    await kv.put(env, 'blk:' + me.id, [...list]);
    return json({ blocked: !!on, count: list.size });
  }
  if (path === '/blocked' && m === 'GET') {
    const ids = (await kv.get(env, 'blk:' + me.id)) || [];
    const out = [];
    for (const uid of ids) { const u = await kv.get(env, 'u:' + uid); if (u) out.push(pubUser(u)); }
    return json({ items: out });
  }

  // ---------- delete account ----------
  if (path === '/account' && m === 'DELETE') {
    const uv = (await kv.get(env, 'uv:' + me.id)) || [];
    for (const id of uv) {
      const v = await kv.get(env, 'v:' + id);
      if (v && v.uid === me.id) {
        await kv.del(env, 'v:' + id);
        await Promise.all([kv.del(env, 'cm:' + id), kv.del(env, 'L:' + id), kv.del(env, 'C:' + id), kv.del(env, 'V:' + id)]);
        await dropRelease(env, 'v-' + id);
      }
    }
    const vl = (await kv.get(env, VINDEX)) || [];
    await kv.put(env, VINDEX, vl.filter((x) => !uv.includes(x)));
    await Promise.all([
      kv.del(env, 'u:' + me.id), kv.del(env, 'uv:' + me.id), kv.del(env, 'lk:' + me.id),
      kv.del(env, 'fg:' + me.id), kv.del(env, 'fr:' + me.id), kv.del(env, 'nt:' + me.id),
      kv.del(env, 'dmi:' + me.id), kv.del(env, 'blk:' + me.id),
    ]);
    await env.KV.delete('h:' + me.h);
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
  }

  // ---------- sounds ----------
  if (path === '/sound/init' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const size = Number(b.size) || 0;
    if (!size) return bad('الملف فاضي.');
    if (size > 8 * 1024 * 1024) return bad('أقصى حجم للصوت ٨ ميجا.');
    const id = rid(10);
    await kv.put(env, 'pendSnd:' + id, { id, uid: me.id, title: clean(b.title, 60) || 'صوت', dur: Number(b.dur) || 0 });
    return json({ id });
  }
  if (parts[0] === 'sound' && parts[2] === 'file' && m === 'PUT') {
    const id = parts[1];
    const pend = await kv.get(env, 'pendSnd:' + id);
    if (!pend || pend.uid !== me.id) return bad('الجلسة انتهت.', 403);
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 8 * 1024 * 1024) return bad('حجم الصوت مش مناسب.', 413);
    const ctype = request.headers.get('content-type') || 'audio/mpeg';
    if (!ctype.startsWith('audio/')) return bad('الملف لازم يكون صوت.');
    const ext = ctype.includes('mp4') || ctype.includes('m4a') || ctype.includes('aac') ? 'm4a' : ctype.includes('wav') ? 'wav' : 'mp3';
    const surl = await putAsset(env, 's-' + id, id + '.' + ext, bytes, ctype);
    const snd = { id, title: pend.title, url: surl, ctype, dur: pend.dur, uid: me.id, handle: me.h, name: me.n, c: now(), uses: 0 };
    await kv.put(env, 'snd:' + id, snd);
    const list = (await kv.get(env, 'snds')) || [];
    await kv.put(env, 'snds', [id, ...list.filter((x) => x !== id)].slice(0, 300));
    await kv.del(env, 'pendSnd:' + id);
    return json({ sound: { id: snd.id, title: snd.title, url: surl, uses: 0, handle: snd.handle } });
  }
  if (path === '/sounds' && m === 'GET') {
    const ids = (await kv.get(env, 'snds')) || [];
    const out = [];
    for (let i = 0; i < Math.min(ids.length, 60); i += 40) {
      const chunk = ids.slice(i, i + 40);
      const mm = await kv.many(env, chunk.map((x) => 'snd:' + x));
      for (const x of chunk) { const v = mm.get('snd:' + x); if (v) out.push({ id: v.id, title: v.title, uses: v.uses || 0, handle: v.handle, dur: v.dur }); }
    }
    return json({ items: out });
  }
  if (path === '/sound' && m === 'GET') {
    const sid = url.searchParams.get('id');
    const snd = await kv.get(env, 'snd:' + sid);
    if (!snd) return bad('الصوت مش موجود.', 404);
    const ids = ((await kv.get(env, VINDEX)) || []).slice(0, 300);
    const docs = await videoDocs(env, ids);
    const [fg, lk] = await Promise.all([followsOf(env, me.id), likedOf(env, me.id)]);
    const items = await withBadges(env, docs.filter((v) => v.sound && v.sound.id === sid).map((v) => pubVideo(v, me, fg, lk)));
    return json({ sound: { id: snd.id, title: snd.title, url: snd.url, uses: snd.uses || 0, handle: snd.handle, name: snd.name }, items });
  }

  // ---------- notifications ----------
  if (path === '/notifs' && m === 'GET') {
    const list = (await kv.get(env, 'nt:' + me.id)) || [];
    return json({ items: list.slice(0, 60), unread: list.filter((x) => !x.read).length });
  }
  if (path === '/notifs/read' && m === 'POST') {
    const list = (await kv.get(env, 'nt:' + me.id)) || [];
    if (list.some((x) => !x.read)) await kv.put(env, 'nt:' + me.id, list.map((x) => ({ ...x, read: true })));
    return json({ ok: true });
  }

  // ---------- direct messages ----------
  if (path === '/dm/threads' && m === 'GET') {
    const list = (await kv.get(env, 'dmi:' + me.id)) || [];
    const unread = list.reduce((s2, t) => s2 + (t.unread || 0), 0);
    return json({ items: list, unread });
  }
  if (parts[0] === 'dm' && parts.length === 2 && m === 'GET') {
    const other = parts[1];
    const key = 'dm:' + [me.id, other].sort().join(':');
    const msgs = (await kv.get(env, key)) || [];
    const idx = (await kv.get(env, 'dmi:' + me.id)) || [];
    const t = idx.find((x) => x.uid === other);
    if (t && t.unread) { t.unread = 0; await kv.put(env, 'dmi:' + me.id, idx); }
    const u = await kv.get(env, 'u:' + other);
    return json({ items: msgs.slice(-200), user: pubUser(u) });
  }
  if (parts[0] === 'dm' && parts.length === 2 && m === 'POST') {
    if (limited('dm:' + me.id, 30, 600e3)) return tooMany();
    const other = parts[1];
    if (other === me.id) return bad('مش ممكن تبعت لنفسك.');
    const u = await kv.get(env, 'u:' + other);
    if (!u) return bad('المستخدم مش موجود.', 404);
    const blk = (await kv.get(env, 'blk:' + other)) || [];
    if (blk.includes(me.id)) return bad('مش ممكن تبعت رسالة للشخص ده.', 403);
    const b = await request.json().catch(() => ({}));
    const text = clean(b.text, 600);
    if (!text) return bad('اكتب رسالة.');
    const key = 'dm:' + [me.id, other].sort().join(':');
    const msgs = (await kv.get(env, key)) || [];
    const msg = { id: rid(8), from: me.id, text, c: now() };
    msgs.push(msg);
    await kv.put(env, key, msgs.slice(-400));
    const bump = async (owner, peerUid, peer, inc) => {
      const idx = (await kv.get(env, 'dmi:' + owner)) || [];
      const cur = idx.find((x) => x.uid === peerUid);
      if (cur) { cur.last = text.slice(0, 60); cur.ts = msg.c; cur.unread = inc ? (cur.unread || 0) + 1 : 0; }
      else idx.unshift({ uid: peerUid, handle: peer.handle, name: peer.name, last: text.slice(0, 60), ts: msg.c, unread: inc ? 1 : 0 });
      idx.sort((a, b2) => b2.ts - a.ts);
      await kv.put(env, 'dmi:' + owner, idx.slice(0, 100));
    };
    await bump(me.id, other, { handle: u.h, name: u.n }, false);
    await bump(other, me.id, { handle: me.h, name: me.n }, true);
    return json({ message: msg });
  }

  // ---------- الإنذارات والمراجعة الدورية ----------
  if (path === '/admin/warn' && m === 'POST') {
    if (!(await isAdmin(env, me))) return bad('مش من حقك.', 403);
    const b = await request.json().catch(() => ({}));
    const target = await userById(env, String(b.uid || ''));
    if (!target) return bad('المستخدم مش موجود.', 404);
    const reason = clean(b.reason, 200) || 'محتوى مخالف';
    await env.DB.prepare('INSERT INTO warnings (id,uid,reason,by_uid,created) VALUES (?,?,?,?,?)')
      .bind(rid(8), target.id, reason, me.id, now()).run();
    target.warns = (Number(target.warns) || 0) + 1;
    const banned = target.warns >= 3;
    if (banned) target.banned = 1;
    await saveUser(env, target);
    if (target.warns < 3) {
      await pushNotif(env, target.id, {
        type: 'warn',
        from: { uid: me.id, handle: me.h, name: 'إدارة بلس' },
        text: 'إنذار ' + target.warns + ' من 3: ' + reason + '. لو اتكرر، الحساب ورقم التسجيل هيتمنعوا من المنصة.',
      });
    }
    return json({ ok: true, warns: target.warns, banned });
  }

  // ---------- إدارة الحسابات: تحذير/حظر/فك ----------
  if (path === '/admin/users' && m === 'GET') {
    if (!(await isAdmin(env, me))) return bad('مش من حقك.', 403);
    if (!dbOn(env)) return bad('قاعدة البيانات مش متاحة.');
    const rows = await env.DB.prepare(
      `SELECT u.id,u.handle,u.name,u.warns,u.banned,u.teacher,u.center,u.fc,u.bm,
        (SELECT count(*) FROM videos v WHERE v.uid=u.id AND (v.hidden IS NULL OR v.hidden=0)) AS posts,
        (SELECT count(*) FROM warnings w WHERE w.uid=u.id) AS warnsTotal
       FROM users u ORDER BY u.banned DESC, u.warns DESC, u.created ASC LIMIT 200`
    ).all();
    return json({ items: rows.results || [] });
  }

  if (path === '/admin/user' && m === 'POST') {
    if (!(await isAdmin(env, me))) return bad('مش من حقك.', 403);
    const b = await request.json().catch(() => ({}));
    const target = await userById(env, String(b.uid || ''));
    if (!target) return bad('المستخدم مش موجود.', 404);
    if (target.id === me.id) return bad('مش ممكن تحظر حسابك.', 400);
    const action = String(b.action || '');
    if (action === 'ban') {
      target.banned = 1;
      await saveUser(env, target);
      await pushNotif(env, target.id, {
        type: 'warn',
        from: { uid: me.id, handle: me.h, name: 'إدارة بلس' },
        text: 'الحساب اتحظر من إدارة بلس. لو ده غلط، كلّم الإدارة.',
      });
    } else if (action === 'unban') {
      target.banned = 0;
      target.warns = 0;
      await saveUser(env, target);
    } else if (action === 'clear') {
      target.warns = 0;
      await saveUser(env, target);
      await env.DB.prepare('DELETE FROM warnings WHERE uid=?').bind(target.id).run().catch(() => {});
    } else {
      return bad('إجراء غير معروف.');
    }
    return json({ ok: true, banned: !!target.banned, warns: Number(target.warns) || 0 });
  }

  // ---------- استيراد صور قناة السنتر من تيليجرام ----------
  if (path === '/admin/tg-import' && m === 'POST') {
    if (!(await isAdmin(env, me))) return bad('مش من حقك.', 403);
    const owner = await userByHandle(env, 'saydkhairy');
    if (!owner) return bad('حساب السنتر مش موجود.', 404);
    const b = await request.json().catch(() => ({}));
    const want = Math.max(1, Math.min(5, Number(b.limit) || 2));
    let html = '';
    try {
      const r = await fetch('https://t.me/s/saydkhairy', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PlusBot/1.0)' } });
      html = await r.text();
    } catch (e) {
      return bad('مش قادر أوصل لقناة تيليجرام دلوقتي.', 502);
    }
    const blocks = html.split('tgme_widget_message_wrap').slice(1);
    const found = [];
    for (const blk of blocks) {
      const idm = /data-post="saydkhairy\/(\d+)"/.exec(blk);
      const ph = /background-image:url\('([^']+)'\)/.exec(blk);
      if (!idm || !ph) continue;
      let text = '';
      const tm = /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/.exec(blk) || /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(blk);
      if (tm) {
        text = tm[1]
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
          .trim();
      }
      found.push({ postId: idm[1], img: ph[1], text });
    }
    if (!found.length) return bad('مفيش منشورات بصور في القناة دلوقتي.', 404);
    const made = [];
    let skipped = 0;
    for (const f of found.slice(-want * 2)) {
      if (made.length >= want) break;
      if (await kv.get(env, 'tgi:' + f.postId)) { skipped++; continue; }
      let bytes;
      try {
        const ir = await fetch(f.img);
        if (!ir.ok) continue;
        bytes = await ir.arrayBuffer();
        if (!bytes.byteLength || bytes.byteLength > 8 * 1024 * 1024) continue;
      } catch (e) { continue; }
      const id = rid(10);
      const url = await putAsset(env, 'v-' + id, id + '.0.jpg', bytes, 'image/jpeg');
      const cap = (f.text || 'من قناة سنتر الانشا عشرين').slice(0, 300);
      const overlayText = (f.text || '').replace(/\s+/g, ' ').trim().slice(0, 90);
      const v = {
        id, uid: owner.id, handle: owner.h, name: owner.n,
        cap, tags: tagsOf(cap), c: now(), d: 0, w: 0, h: 0, sz: bytes.byteLength, av: owner.av || '',
        trim: null, speed: 1, filter: '', overlay: overlayText ? { text: overlayText, pos: 'mid', color: '#ffffff' } : null,
        sound: null, duet: null, sl: ['سنتر الانشا عشرين'], pl: '', tn: '', beta: false,
        type: 'photo', imgs: [{ url, w: 0, h: 0 }],
        file: url, poster: true, posterUrl: url, ctype: 'image/jpeg',
        src: 'telegram', tg: f.postId,
      };
      await kv.put(env, 'v:' + id, v);
      const [vl, uv] = await Promise.all([kv.get(env, VINDEX), kv.get(env, 'uv:' + owner.id)]);
      await Promise.all([
        kv.put(env, VINDEX, [id, ...((vl || []).filter((x) => x !== id))].slice(0, 1500)),
        kv.put(env, 'uv:' + owner.id, [id, ...((uv || []).filter((x) => x !== id))].slice(0, 500)),
        kv.put(env, 'tgi:' + f.postId, id),
      ]);
      made.push({ id, post: f.postId, cap: cap.slice(0, 40) });
    }
    return json({ ok: true, made, skipped, found: found.length });
  }

  if (path === '/admin/sweep' && m === 'POST') {
    if (!(await isAdmin(env, me))) return bad('مش من حقك.', 403);
    if (!dbOn(env)) return bad('قاعدة البيانات مش متاحة.');
    const since = now() - 1000 * 60 * 60 * 24;
    const rows = await env.DB.prepare('SELECT id, uid, cap FROM videos WHERE created >= ? ORDER BY created DESC LIMIT 40').bind(since).all();
    const out = { checked: 0, flagged: 0, warned: 0, banned: 0, items: [] };
    for (const v of (rows.results || [])) {
      const done = await env.DB.prepare('SELECT vid FROM sweeps WHERE vid=?').bind(v.id).first();
      if (done) continue;
      out.checked++;
      const mod = await moderate(env, v.cap || '', '');
      await env.DB.prepare('INSERT OR REPLACE INTO sweeps (vid,verdict,reason,created) VALUES (?,?,?,?)')
        .bind(v.id, mod.verdict, mod.reason || '', now()).run();
      if (mod.verdict !== 'block') continue;
      out.flagged++;
      const target = await userById(env, v.uid);
      if (!target) continue;
      await env.DB.prepare('INSERT INTO warnings (id,uid,reason,by_uid,created) VALUES (?,?,?,?,?)')
        .bind(rid(8), target.id, mod.reason || 'محتوى مخالف', me.id, now()).run();
      target.warns = (Number(target.warns) || 0) + 1;
      if (target.warns >= 3) { target.banned = 1; out.banned++; } else out.warned++;
      await saveUser(env, target);
      out.items.push({ vid: v.id, handle: target.h, warns: target.warns, reason: mod.reason });
    }
    return json(out);
  }

  // ---------- الإعلانات ----------
  if (path === '/ads' && m === 'GET') {
    if (!dbOn(env)) return json({ items: [] });
    try {
      const r = await env.DB.prepare('SELECT id,title,body,cta,url,img,color,every_n FROM ads WHERE active=1 ORDER BY created DESC LIMIT 5').all();
      return json({ items: r.results || [] });
    } catch (e) { return json({ items: [] }); }
  }

  if (path === '/ads' && m === 'POST') {
    if (!(await isAdmin(env, me))) return bad('مش من حقك.', 403);
    const b = await request.json().catch(() => ({}));
    const title = clean(b.title, 60);
    if (!title) return bad('اكتب عنوان الإعلان.');
    const id = rid(8);
    try {
      await env.DB.prepare('INSERT INTO ads (id,title,body,cta,url,img,color,every_n,active,imps,clicks,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
        .bind(id, title, clean(b.body, 120) || '', clean(b.cta, 24) || 'اعرف أكتر', String(b.url || '').slice(0, 300), String(b.img || '').slice(0, 90000), clean(b.color, 12) || '#FF0004', Math.max(1, Math.min(20, Number(b.every) || 5)), 1, 0, 0, now()).run();
    } catch (e) { return bad('مش قادر أحفظ الإعلان دلوقتي.'); }
    return json({ ok: true, id });
  }

  if (path === '/ads/track' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const id = String(b.id || '');
    const kind = b.kind === 'click' ? 'clicks' : 'imps';
    if (!id) return bad('مفيش إعلان.');
    try { await env.DB.prepare(`UPDATE ads SET ${kind}=${kind}+1 WHERE id=?`).bind(id).run(); } catch (e) {}
    return json({ ok: true });
  }

  // ---------- الإعدادات ----------
  if (path === '/password' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const cur = String(b.current || '');
    const next = String(b.next || '');
    if (!cur) return bad('اكتب الباسورد الحالي.');
    if (next.length < 6) return bad('الباسورد الجديد لازم 6 حروف على الأقل.');
    if ((await hashPass(cur, me.s)) !== me.p) return bad('الباسورد الحالي غلط.');
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    me.s = salt;
    me.p = await hashPass(next, salt);
    await saveUser(env, me);
    return json({ ok: true });
  }

  if (path === '/settings' && m === 'GET') {
    return json({
      priv: !!me.priv,
      cmt: me.cmt_who || 'all',
      dm: me.dm_who || 'all',
      prefs: (me.prefs && typeof me.prefs === 'object') ? me.prefs : {},
      phone: me.phone || '',
      email: me.email || '',
    });
  }

  if (path === '/export' && m === 'GET') {
    const uv = (await kv.get(env, 'uv:' + me.id)) || [];
    const docs = await videoDocs(env, uv.slice(0, 200));
    return json({
      exportedAt: new Date().toISOString(),
      account: { id: me.id, handle: me.h, name: me.n, bio: me.bio || '', created: me.c, phone: me.phone || '', email: me.email || '' },
      settings: { priv: !!me.priv, comments: me.cmt_who || 'all', messages: me.dm_who || 'all', prefs: me.prefs || {} },
      videos: docs.map((v) => ({ id: v.id, caption: v.cap, created: v.c, duration: v.d, likes: (v.lk || []).length })),
    });
  }

  if (path === '/settings' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    if (b.name !== undefined) {
      const nm = clean(b.name, 40);
      if (!nm) return bad('الاسم مش فاضي.');
      me.n = nm;
    }
    if (b.handle !== undefined) {
      const nh = String(b.handle || '').toLowerCase().trim();
      if (!HANDLE_RE.test(nh)) return bad('اسم المستخدم لازم يكون 3–20 حرف إنجليزي أو رقم أو _ .');
      if (nh !== me.h) {
        const taken = await userByHandle(env, nh);
        if (taken && taken.id !== me.id) return bad('اسم المستخدم ده محجوز، جرّب غيره.');
        me.h = nh;
      }
    }
    if (b.bio !== undefined) me.bio = clean(b.bio, 160);
    if (b.phone !== undefined) {
      const ph = isPhone(b.phone) ? phoneKey(b.phone) : '';
      if (b.phone && !ph) return bad('رقم الموبايل مش مظبوط.');
      if (ph) {
        const other = await userByPhone(env, ph);
        if (other && other.id !== me.id) return bad('الرقم ده متسجل على حساب تاني.');
      }
      me.phone = ph || null;
      if (ph && dbOn(env)) {
        try {
          const own = await env.DB.prepare('SELECT uid FROM identifiers WHERE ident=?').bind(ph).first();
          if (!own || own.uid === me.id) {
            await env.DB.prepare('INSERT OR REPLACE INTO identifiers (ident,kind,uid,created) VALUES (?,?,?,?)').bind(ph, 'phone', me.id, now()).run();
          }
        } catch (e) {}
      }
    }
    if (b.email !== undefined) {
      const em = isEmail(b.email) ? String(b.email).toLowerCase().trim() : '';
      if (b.email && !em) return bad('البريد الإلكتروني مش مظبوط.');
      if (em) {
        const other = await userByEmail(env, em);
        if (other && other.id !== me.id) return bad('البريد ده متسجل على حساب تاني.');
      }
      me.email = em || null;
      if (em && dbOn(env)) {
        try {
          const own = await env.DB.prepare('SELECT uid FROM identifiers WHERE ident=?').bind(em).first();
          if (!own || own.uid === me.id) {
            await env.DB.prepare('INSERT OR REPLACE INTO identifiers (ident,kind,uid,created) VALUES (?,?,?,?)').bind(em, 'email', me.id, now()).run();
          }
        } catch (e) {}
      }
    }
    if (b.priv !== undefined) me.priv = b.priv ? 1 : 0;
    if (b.cmt !== undefined) me.cmt_who = ['all', 'followers', 'off'].includes(b.cmt) ? b.cmt : 'all';
    if (b.dm !== undefined) me.dm_who = ['all', 'followers', 'off'].includes(b.dm) ? b.dm : 'all';
    if (b.prefs && typeof b.prefs === 'object') me.prefs = b.prefs;
    await saveUser(env, me);
    return json({ ok: true, priv: !!me.priv, cmt: me.cmt_who, dm: me.dm_who, prefs: me.prefs || {}, phone: me.phone || '', email: me.email || '' });
  }

  // ---------- profile / discover ----------
  if (path === '/user' && m === 'GET') {
    const uid = url.searchParams.get('uid');
    const u = await kv.get(env, 'u:' + uid);
    if (!u) return bad('المستخدم مش موجود.', 404);
    return json({ user: pubUser(u) });
  }

  if (path === '/profile' && m === 'GET') {
    const handle = String(url.searchParams.get('h') || '').toLowerCase();
    const u = handle === me.h ? me : await userByHandle(env, handle);
    if (!u) return bad('المستخدم مش موجود.', 404);
    const ids = (await kv.get(env, 'uv:' + u.id)) || [];
    const docs = await videoDocs(env, ids.slice(0, 60));
    const [fg, lk, fr] = await Promise.all([
      followsOf(env, me.id),
      likedOf(env, me.id),
      followersOf(env, u.id),
    ]);
    const likes = docs.reduce((s2, v) => s2 + (v.lk || []).length, 0);
    return json({
      user: pubUser(u),
      videos: await withBadges(env, docs.map((v) => pubVideo(v, me, fg, lk))),
      counts: { videos: ids.length, followers: Math.max(Number(u.fc) || 0, fr ? fr.size : 0), following: (await followsOf(env, u.id)).size, likes },
      following: fg.has(u.id),
      isMe: u.id === me.id,
    });
  }

  if (path === '/conns' && m === 'GET') {
    if (limited('cn:' + me.id, 60, 600e3)) return tooMany();
    const handle = String(url.searchParams.get('h') || '').toLowerCase();
    const rawT = String(url.searchParams.get('t') || 'followers');
    const tab = ['following', 'followers', 'friends', 'suggested'].includes(rawT) ? rawT : 'followers';
    const u = handle === me.h ? me : await userByHandle(env, handle);
    if (!u) return bad('المستخدم مش موجود.', 404);
    const fg = [...(await followsOf(env, u.id))];
    const fr = [...(await followersOf(env, u.id))];
    const mine = await followsOf(env, me.id);
    const friends = fg.filter((x) => fr.includes(x));
    let ids = [];
    if (tab === 'following') ids = fg.slice();
    else if (tab === 'followers') ids = fr.slice();
    else if (tab === 'friends') ids = friends.slice();
    else {
      const listed = await env.KV.list({ prefix: 'u:', limit: 500 });
      const all = listed.keys.map((k) => k.name.slice(2)).filter((x) => x !== me.id && !mine.has(x));
      const docs = await kv.many(env, all.map((x) => 'u:' + x));
      const vids = await kv.many(env, all.map((x) => 'uv:' + x));
      const cand = all
        .map((x) => (docs instanceof Map ? docs.get('u:' + x) : null))
        .filter((d) => {
          if (!d) return false;
          const nv = vids instanceof Map ? (vids.get('uv:' + d.id) || []).length : 0;
          return d.gold || (d.fc || 0) > 0 || nv > 0;
        });
      cand.sort((a, b) => (b.fc || 0) - (a.fc || 0));
      ids = cand.slice(0, 40).map((d) => d.id);
    }
    ids = ids.reverse();
    const docs = await kv.many(env, ids.map((x) => 'u:' + x));
    const items = [];
    for (const id of ids) {
      const d = docs instanceof Map ? docs.get('u:' + id) : null;
      if (!d) continue;
      const pu = pubUser(d);
      pu.following = mine.has(d.id);
      pu.followsMe = fr.includes(d.id);
      pu.isMe = d.id === me.id;
      pu.fc = d.fc || 0;
      items.push(pu);
    }
    return json({ items, counts: { following: fg.length, followers: fr.length, friends: friends.length } });
  }

  if (path === '/removefollower' && m === 'POST') {
    const { uid } = await request.json().catch(() => ({}));
    const fr = new Set((await kv.get(env, 'fr:' + me.id)) || []);
    fr.delete(uid);
    const theirFg = new Set((await kv.get(env, 'fg:' + uid)) || []);
    theirFg.delete(me.id);
    await Promise.all([
      kv.put(env, 'fr:' + me.id, [...fr]),
      kv.put(env, 'fg:' + uid, [...theirFg]),
    ]);
    const them = await kv.get(env, 'u:' + uid);
    if (them) { them.fc = fr.size; await kv.put(env, 'u:' + uid, them); }
    return json({ removed: true, followers: fr.size });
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

  if (path === '/search' && m === 'GET') {
    if (limited('sr:' + me.id, 60, 600e3)) return tooMany();
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    const sort = url.searchParams.get('sort') || 'rel';
    const date = url.searchParams.get('date') || 'any';
    const who = url.searchParams.get('who') || 'any';
    const lang = url.searchParams.get('lang') || 'any';
    const savedOnly = url.searchParams.get('saved') === '1';
    const empty = { q, people: [], videos: [], sounds: [], tags: [], comments: [], places: [], filters: [] };
    if (!q) return json(empty);
    // كل بحث بيتسجل عشان «الأكثر بحثًا» يبقى من بحث ناس حقيقية
    try {
      const key = 'sq:' + q.slice(0, 40);
      const n = Number((await kv.get(env, key)) || 0) + 1;
      await kv.put(env, key, n);
    } catch {}
    const hasAr = /[\u0600-\u06FF]/.test(q);
    const nowMs = Date.now();
    const since = date === 'day' ? nowMs - 864e5 : date === 'week' ? nowMs - 6048e5 : date === 'month' ? nowMs - 2592e6 : 0;

    // ---------- حسابات ----------
    const [fg, lk, sv] = await Promise.all([followsOf(env, me.id), likedOf(env, me.id), savedOf(env, me.id)]);
    const people = [];
    const seenH = new Set();
    let cursor;
    if (dbOn(env)) {
      try {
        const like = '%' + q.replace(/[%_]/g, '') + '%';
        const rows = await env.DB.prepare(
          'SELECT id,handle,name FROM users WHERE lower(handle) LIKE ? OR lower(name) LIKE ? ORDER BY fc DESC LIMIT 40'
        ).bind(like, like).all();
        for (const row of rows.results || []) {
          if (seenH.has(row.handle)) continue;
          seenH.add(row.handle);
          const u = await userById(env, row.id);
          if (!u) continue;
          if (who === 'following' && !fg.has(u.id)) continue;
          people.push(pubUser(u));
          if (people.length >= 12) break;
        }
      } catch (e) {}
    }
    for (let page = 0; page < 3 && people.length < 12; page++) {
      const listed = await env.KV.list({ prefix: 'h:', cursor, limit: 1000 });
      for (const k of listed.keys) {
        const handle = k.name.slice(2);
        if (seenH.has(handle)) continue;
        seenH.add(handle);
        const u = await userByHandle(env, handle);
        if (!u) continue;
        const nameHit = (u.n || '').toLowerCase().includes(q);
        if (!handle.includes(q) && !nameHit) continue;
        if (who === 'following' && !fg.has(u.id)) continue;
        people.push(pubUser(u));
        if (people.length >= 12) break;
      }
      if (listed.list_complete || people.length >= 12) break;
      cursor = listed.cursor;
    }

    // ---------- فيديوهات ----------
    const ids = ((await kv.get(env, VINDEX)) || []).slice(0, 300);
    const docs = await videoDocs(env, ids);
    const blocked = new Set((await kv.get(env, 'blk:' + me.id)) || []);
    const hit = docs.filter((v) => {
      if (v.hidden || blocked.has(v.uid)) return false;
      const inText = (v.cap || '').toLowerCase().includes(q)
        || (v.tags || []).some((x) => x.includes(q))
        || (v.sl || []).some((x) => x.toLowerCase().includes(q))
        || (v.pl || '').toLowerCase().includes(q)
        || (v.handle || '').includes(q);
      if (!inText) return false;
      if (since && (v.c || 0) < since) return false;
      if (who === 'following' && !fg.has(v.uid)) return false;
      if (savedOnly && !sv.has(v.id)) return false;
      if (lang === 'ar' && !/[\u0600-\u06FF]/.test(v.cap || '')) return false;
      if (lang === 'en' && /[\u0600-\u06FF]/.test(v.cap || '')) return false;
      return true;
    });
    const score = (v) => {
      if (sort === 'views') return (v.st && v.st.v) || 0;
      if (sort === 'likes') return (v.lk || []).length;
      if (sort === 'new') return v.c || 0;
      return ((v.lk || []).length * 3) + ((v.st && v.st.v) || 0) + ((v.c || 0) / 1e10);
    };
    const videos = await withBadges(env, hit.slice().sort((a, b) => score(b) - score(a)).slice(0, 30).map((v) => pubVideo(v, me, fg, lk)));

    // ---------- أصوات ----------
    const sids = (await kv.get(env, 'snds')) || [];
    const sndDocs = await Promise.all(sids.slice(0, 120).map((sid) => kv.get(env, 'snd:' + sid)));
    const sounds = sndDocs
      .filter((snd) => snd && ((snd.title || '').toLowerCase().includes(q) || (snd.handle || '').includes(q)))
      .slice(0, 12)
      .map((snd) => ({ id: snd.id, title: snd.title, uses: snd.uses || 0, handle: snd.handle }));

    // ---------- هاشتاجات وأماكن وفلاتر ----------
    const tagMap = new Map();
    const placeMap = new Map();
    const filterMap = new Map();
    for (const v of hit) {
      for (const t of v.tags || []) if (t.includes(q)) tagMap.set(t, (tagMap.get(t) || 0) + 1);
      if (v.pl) placeMap.set(v.pl, (placeMap.get(v.pl) || 0) + 1);
      if (v.filter) filterMap.set(v.filter, (filterMap.get(v.filter) || 0) + 1);
    }
    // حتى لو مفيش فيديو بالكلمة، الهاشتاجات والأماكن اللي فيها الكلمة تظهر
    for (const v of docs) {
      for (const t of v.tags || []) if (t.includes(q)) tagMap.set(t, (tagMap.get(t) || 0) + 1);
      if (v.pl && v.pl.toLowerCase().includes(q)) placeMap.set(v.pl, (placeMap.get(v.pl) || 0) + 1);
      if (v.filter && v.filter.toLowerCase().includes(q)) filterMap.set(v.filter, (filterMap.get(v.filter) || 0) + 1);
    }
    const tags = [...tagMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([tag, n]) => ({ tag, n }));
    const places = [...placeMap.entries()].slice(0, 10).map(([place, n]) => ({ place, n }));
    const filters = [...filterMap.entries()].slice(0, 10).map(([name, n]) => ({ name, n }));

    // ---------- تعليقات ----------
    const comments = [];
    if (q.length >= 2) {
      const cmLists = await Promise.all(docs.slice(0, 60).map((v) => kv.get(env, 'cm:' + v.id)));
      for (let i = 0; i < cmLists.length && comments.length < 10; i++) {
        const list = cmLists[i] || [];
        const vid = docs[i].id;
        for (const c of list) {
          if (!(c.text || '').toLowerCase().includes(q)) continue;
          comments.push({ vid, handle: c.handle, name: c.name || c.handle, text: c.text, c: c.c });
          if (comments.length >= 10) break;
        }
      }
    }

    return json({ q, people, videos, sounds, tags, places, filters, comments });
  }

  if (path === '/trending-searches' && m === 'GET') {
    const listed = await env.KV.list({ prefix: 'sq:', limit: 1000 });
    const rows = [];
    for (const k of listed.keys) {
      const n = Number((await kv.get(env, k.name)) || 0);
      rows.push({ q: k.name.slice(3), n });
    }
    rows.sort((a, b) => b.n - a.n);
    return json({ items: rows.slice(0, 10) });
  }

  if (path === '/admin/beta' && m === 'GET') {
    if (!(await isAdmin(env, me))) return bad('لوحة المراجعة لصاحب المنصة بس.', 403);
    const ids = (await kv.get(env, VINDEX)) || [];
    const docs = await videoDocs(env, ids.slice(0, 300));
    const items = docs.filter((v) => v.beta).map((v) => ({ id: v.id, handle: v.handle, cap: v.cap || '', c: v.c, poster: !!v.poster }));
    return json({ items });
  }

  if (path === '/admin/beta/purge' && m === 'POST') {
    if (!(await isAdmin(env, me))) return bad('لوحة المراجعة لصاحب المنصة بس.', 403);
    const b = await request.json().catch(() => ({}));
    const keep = new Set(Array.isArray(b.keep) ? b.keep : []);
    const ids = (await kv.get(env, VINDEX)) || [];
    const docs = await videoDocs(env, ids.slice(0, 300));
    const gone = docs.filter((v) => v.beta && !keep.has(v.id)).map((v) => v.id);
    const uvCache = new Map();
    for (const id of gone) {
      const v = await kv.get(env, 'v:' + id);
      if (!v) continue;
      await kv.del(env, 'v:' + id);
      if (!uvCache.has(v.uid)) uvCache.set(v.uid, (await kv.get(env, 'uv:' + v.uid)) || []);
      uvCache.set(v.uid, uvCache.get(v.uid).filter((x) => x !== id));
      await Promise.all([kv.del(env, 'cm:' + id), kv.del(env, 'L:' + id), kv.del(env, 'C:' + id), kv.del(env, 'V:' + id), kv.del(env, 'S:' + id)]);
      await dropRelease(env, 'v-' + id);
    }
    for (const [uid, list] of uvCache) await kv.put(env, 'uv:' + uid, list);
    const rest = ids.filter((x) => !gone.includes(x));
    await kv.put(env, VINDEX, rest);
    return json({ removed: gone.length, left: rest.length });
  }

  if (path === '/tag' && m === 'GET') {
    const tag = String(url.searchParams.get('t') || '').toLowerCase();
    const ids = ((await kv.get(env, VINDEX)) || []).slice(0, 300);
    const docs = await videoDocs(env, ids);
    const [fg, lk] = await Promise.all([followsOf(env, me.id), likedOf(env, me.id)]);
    const items = await withBadges(env, docs.filter((v) => (v.tags || []).includes(tag)).map((v) => pubVideo(v, me, fg, lk)));
    return json({ items });
  }

  return bad('مش موجود.', 404);
}
