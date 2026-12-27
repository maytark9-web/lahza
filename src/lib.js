// Plus — shared server helpers: KV store, auth, GitHub media storage, small utils.

const enc = new TextEncoder();

export const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const b64d = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const rid = (n = 12) => {
  const a = 'abcdefghijkmnopqrstuvwxyz0123456789';
  let s = '';
  const r = crypto.getRandomValues(new Uint8Array(n));
  for (let i = 0; i < n; i++) s += a[r[i] % a.length];
  return s;
};
export const now = () => Date.now();

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}
export const bad = (msg, status = 400) => json({ error: msg }, status);

// ---------- KV ----------
// المخزن بقى D1 (جدول kvstore) عشان حدود الكتابة اليومية في KV كانت بتوقف النشر.
// القراءة: D1 الأول وبعدين KV للبيانات القديمة اللي لسه ما اتنقلتش.
export const kv = {
  async get(env, key) {
    if (env.DB) {
      try {
        const r = await env.DB.prepare('SELECT val FROM kvstore WHERE key=?').bind(key).first();
        if (r && r.val != null) return JSON.parse(r.val);
      } catch (e) {}
    }
    return env.KV.get(key, 'json');
  },
  async many(env, keys) {
    const out = new Map();
    if (!keys.length) return out;
    if (env.DB) {
      try {
        for (let i = 0; i < keys.length; i += 50) {
          const chunk = keys.slice(i, i + 50);
          const q = `SELECT key,val FROM kvstore WHERE key IN (${chunk.map(() => '?').join(',')})`;
          const r = await env.DB.prepare(q).bind(...chunk).all();
          for (const row of r.results || []) {
            try { out.set(row.key, JSON.parse(row.val)); } catch (e) {}
          }
        }
      } catch (e) {}
    }
    const miss = keys.filter((k) => !out.has(k));
    if (miss.length) {
      try {
        const m = await env.KV.get(miss, 'json');
        if (m instanceof Map) {
          for (const [k, v] of m) if (v != null) out.set(k, v);
        } else if (m && typeof m === 'object') {
          for (const k of miss) if (m[k] != null) out.set(k, m[k]);
        }
      } catch (e) {}
    }
    return out;
  },
  async put(env, key, val) {
    const s = JSON.stringify(val);
    if (env.DB) {
      try {
        await env.DB.prepare(
          'INSERT INTO kvstore (key,val,updated) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET val=excluded.val, updated=excluded.updated'
        ).bind(key, s, now()).run();
        return 'd1';
      } catch (e) {}
    }
    await env.KV.put(key, s);
    return 'kv';
  },
  async del(env, key) {
    if (env.DB) {
      try { await env.DB.prepare('DELETE FROM kvstore WHERE key=?').bind(key).run(); } catch (e) {}
    }
    try { await env.KV.delete(key); } catch (e) {}
  },
};

// ---------- passwords / sessions ----------
export const PBKDF2_ITER = 12000;

export async function hashPass(pass, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: b64d(salt), iterations: PBKDF2_ITER, hash: 'SHA-256' },
    key,
    256
  );
  return b64(new Uint8Array(bits));
}

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data))));
}

export async function makeSession(env, uid) {
  const exp = now() + 1000 * 60 * 60 * 24 * 180;
  const sig = await hmac(env.SESSION_SECRET, `${uid}.${exp}`);
  return `${uid}.${exp}.${sig}`;
}

export async function readSession(env, request) {
  const raw = cookie(request, 'lz');
  if (!raw) return null;
  const [uid, exp, sig] = raw.split('.');
  if (!uid || !exp || !sig) return null;
  if (Number(exp) < now()) return null;
  const want = await hmac(env.SESSION_SECRET, `${uid}.${exp}`);
  if (!same(want, sig)) return null;
  return uid;
}

export function cookie(request, name) {
  const h = request.headers.get('Cookie') || '';
  for (const part of h.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export const sessionCookie = (val, maxAge = 15552000) =>
  `lz=${val}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

// ---------- GitHub release storage (video bytes) ----------
async function gh(env, method, path, body) {
  const res = await fetch('https://api.github.com' + path, {
    method,
    headers: {
      Authorization: `token ${env.GH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'lahza-app',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`gh ${method} ${path} -> ${res.status} ${text.slice(0, 180)}`);
  return text ? JSON.parse(text) : null;
}

async function release(env, tag) {
  try {
    return await gh(env, 'GET', `/repos/${env.GH_REPO}/releases/tags/${tag}`);
  } catch (e) {
    return await gh(env, 'POST', `/repos/${env.GH_REPO}/releases`, {
      tag_name: tag,
      name: `media ${tag}`,
      body: 'media assets for lahza',
    });
  }
}

export async function putAsset(env, tag, name, bytes, ctype) {
  const rel = await release(env, tag);
  const url = `https://uploads.github.com/repos/${env.GH_REPO}/releases/${rel.id}/assets?name=${encodeURIComponent(name)}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `token ${env.GH_TOKEN}`,
      'Content-Type': ctype,
      'User-Agent': 'lahza-app',
    },
    body: bytes,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`asset ${name} -> ${r.status} ${t.slice(0, 180)}`);
  return JSON.parse(t).browser_download_url;
}

export async function dropRelease(env, tag) {
  try {
    const rel = await gh(env, 'GET', `/repos/${env.GH_REPO}/releases/tags/${tag}`);
    await gh(env, 'DELETE', `/repos/${env.GH_REPO}/releases/${rel.id}`);
  } catch (e) {
    /* nothing to remove */
  }
}

// ---------- misc ----------
export function clean(s, max) {
  return String(s || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max);
}

export function tagsOf(caption) {
  const out = [];
  const re = /#([\p{L}\p{N}_]{1,30})/gu;
  let m;
  while ((m = re.exec(caption))) {
    const t = m[1].toLowerCase();
    if (!out.includes(t)) out.push(t);
  }
  return out.slice(0, 8);
}

export const HANDLE_RE = /^[a-z0-9_.]{3,20}$/;

// مقارنة ثابتة الوقت (التوقيع ما يتقارنش بـ !== عشان ما يتسربش بالوقت)
export function same(a, b) {
  const x = String(a || '');
  const y = String(b || '');
  if (x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

// لون النص على الفيديو: hex بس، عشان ما ينفعش يتحقن HTML جوه سمة style
export const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
