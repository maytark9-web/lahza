// ينشئ جداول D1 وينقل بيانات KV إليها. تشغيل فقط بعد موافقة المستخدم على التوكن.
import { readFile, writeFile } from 'node:fs/promises';

const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const NS = '19b5c8f5bf54487d9d3351d99fccaa8f';
const DB = process.env.D1_ID || '4a5be084-ac25-472d-8857-0ca9ffa2c984';

const d1 = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 300));
  return j.result;
};

const kv = async (key) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/storage/kv/namespaces/${NS}/values/${encodeURIComponent(key)}`, { headers: { Authorization: `Bearer ${TOK}` } });
  if (!r.ok) return null;
  const t = await r.text();
  try { return JSON.parse(t); } catch { return t; }
};

const keys = (await readFile('/tmp/keys.txt', 'utf8')).trim().split('\n');
const byPrefix = (p) => keys.filter((k) => k.startsWith(p));

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, handle TEXT UNIQUE NOT NULL, name TEXT, salt TEXT, pass TEXT, bio TEXT, av TEXT, hue INTEGER, created INTEGER, fc INTEGER DEFAULT 0, bm TEXT, dg TEXT, banned INTEGER DEFAULT 0, warns INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS videos (id TEXT PRIMARY KEY, uid TEXT, handle TEXT, name TEXT, cap TEXT, tags TEXT, created INTEGER, d INTEGER, w INTEGER, h INTEGER, sz INTEGER, av TEXT, trim TEXT, speed REAL, filter TEXT, overlay TEXT, sound TEXT, duet TEXT, labels TEXT, place TEXT, teacher TEXT, beta INTEGER, file TEXT, poster INTEGER, poster_url TEXT, ctype TEXT, hidden INTEGER DEFAULT 0, parts TEXT, mod TEXT)`,
  `CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, vid TEXT, uid TEXT, handle TEXT, name TEXT, text TEXT, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS likes (vid TEXT, uid TEXT, created INTEGER, PRIMARY KEY (vid, uid))`,
  `CREATE TABLE IF NOT EXISTS saves (vid TEXT, uid TEXT, PRIMARY KEY (vid, uid))`,
  `CREATE TABLE IF NOT EXISTS follows (uid TEXT, target TEXT, created INTEGER, PRIMARY KEY (uid, target))`,
  `CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, vid TEXT, uid TEXT, handle TEXT, type TEXT, reason TEXT, verdict TEXT, category TEXT, music INTEGER DEFAULT 0, ai_reason TEXT, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, uid TEXT, type TEXT, from_uid TEXT, from_handle TEXT, from_name TEXT, vid TEXT, text TEXT, created INTEGER, read INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS warnings (id TEXT PRIMARY KEY, uid TEXT, reason TEXT, by_uid TEXT, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS views (vid TEXT PRIMARY KEY, views INTEGER DEFAULT 0, watch_ms INTEGER DEFAULT 0, completion INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_videos_created ON videos(created DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_videos_uid ON videos(uid)`,
  `CREATE INDEX IF NOT EXISTS idx_comments_vid ON comments(vid)`,
  `CREATE INDEX IF NOT EXISTS idx_follows_target ON follows(target)`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_uid ON notifications(uid, created DESC)`,
];

for (const q of SCHEMA) await d1(q);
console.log('schema ok');

const counts = { users: 0, videos: 0, comments: 0, likes: 0, saves: 0, follows: 0, reports: 0, notifications: 0, views: 0 };
const fails = [];

// users
for (const k of byPrefix('u:')) {
  const u = await kv(k);
  if (!u || !u.id) { fails.push(k); continue; }
  await d1(
    `INSERT OR REPLACE INTO users (id,handle,name,salt,pass,bio,av,hue,created,fc,bm,dg) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [u.id, u.h, u.n || '', u.s || '', u.p || '', u.bio || '', u.av || '', u.hue || 0, u.c || 0, u.fc || 0, u.bm || null, u.dg || null]
  );
  counts.users++;
}

// videos
for (const k of byPrefix('v:')) {
  const v = await kv(k);
  if (!v || !v.id) { fails.push(k); continue; }
  await d1(
    `INSERT OR REPLACE INTO videos (id,uid,handle,name,cap,tags,created,d,w,h,sz,av,trim,speed,filter,overlay,sound,duet,labels,place,teacher,beta,file,poster,poster_url,ctype,hidden,parts,mod)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [v.id, v.uid, v.handle || '', v.name || '', v.cap || '', JSON.stringify(v.tags || []), v.c || 0, v.d || 0, v.w || 0, v.h || 0, v.sz || 0,
      v.av || '', v.trim ? JSON.stringify(v.trim) : null, v.speed || 1, v.filter || '', v.overlay ? JSON.stringify(v.overlay) : null,
      v.sound ? JSON.stringify(v.sound) : null, v.duet ? JSON.stringify(v.duet) : null, v.sl || '', v.pl || '', v.tn || '',
      v.beta ? 1 : 0, v.file || '', v.poster ? 1 : 0, v.posterUrl || '', v.ctype || 'video/mp4', v.hidden ? 1 : 0,
      v.parts ? JSON.stringify(v.parts) : null, v.mod ? JSON.stringify(v.mod) : null]
  );
  counts.videos++;
}

// comments
for (const k of byPrefix('cm:')) {
  const vid = k.slice(3);
  const list = (await kv(k)) || [];
  for (const c of list) {
    await d1(`INSERT OR REPLACE INTO comments (id,vid,uid,handle,name,text,created) VALUES (?,?,?,?,?,?,?)`,
      [c.id, vid, c.uid || '', c.handle || '', c.name || '', c.text || '', c.c || 0]);
    counts.comments++;
  }
}

// likes
for (const k of byPrefix('L:')) {
  const vid = k.slice(2);
  const list = (await kv(k)) || [];
  for (const uid of list) { await d1(`INSERT OR IGNORE INTO likes (vid,uid,created) VALUES (?,?,?)`, [vid, uid, 0]); counts.likes++; }
}

// saves
for (const k of byPrefix('S:')) {
  const vid = k.slice(2);
  const list = (await kv(k)) || [];
  for (const uid of list) { await d1(`INSERT OR IGNORE INTO saves (vid,uid) VALUES (?,?)`, [vid, uid]); counts.saves++; }
}

// follows: fg:<uid> = who they follow
for (const k of byPrefix('fg:')) {
  const uid = k.slice(3);
  const list = (await kv(k)) || [];
  for (const target of list) { await d1(`INSERT OR IGNORE INTO follows (uid,target,created) VALUES (?,?,?)`, [uid, target, 0]); counts.follows++; }
}
// follows: fr:<id> = followers of <id>
for (const k of byPrefix('fr:')) {
  const target = k.slice(3);
  const list = (await kv(k)) || [];
  for (const uid of list) { await d1(`INSERT OR IGNORE INTO follows (uid,target,created) VALUES (?,?,?)`, [uid, target, 0]); counts.follows++; }
}

// reports
const reps = (await kv('reps')) || [];
for (const r of reps) {
  await d1(`INSERT OR REPLACE INTO reports (id,vid,uid,handle,type,reason,verdict,category,music,ai_reason,created) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [r.id, r.vid || '', r.uid || '', r.handle || '', r.type || 'user', r.reason || '', r.verdict || 'review', r.category || '', r.music ? 1 : 0, r.aiReason || '', r.c || 0]);
  counts.reports++;
}

// notifications
for (const k of byPrefix('nt:')) {
  const uid = k.slice(3);
  const list = (await kv(k)) || [];
  for (const n of list) {
    await d1(`INSERT OR REPLACE INTO notifications (id,uid,type,from_uid,from_handle,from_name,vid,text,created,read) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [n.id, uid, n.type || '', (n.from && n.from.uid) || '', (n.from && n.from.handle) || '', (n.from && n.from.name) || '', n.vid || '', n.text || '', n.c || 0, n.read ? 1 : 0]);
    counts.notifications++;
  }
}

// views
for (const k of byPrefix('V:')) {
  const vid = k.slice(2);
  const v = await kv(k);
  if (!v) continue;
  await d1(`INSERT OR REPLACE INTO views (vid,views,watch_ms,completion) VALUES (?,?,?,?)`, [vid, v.v || 0, v.wm || 0, v.cp || 0]);
  counts.views++;
}

console.log(JSON.stringify({ counts, fails }, null, 1));
const out = await d1('SELECT (SELECT count(*) FROM users) u, (SELECT count(*) FROM videos) v, (SELECT count(*) FROM comments) c, (SELECT count(*) FROM likes) l, (SELECT count(*) FROM follows) f, (SELECT count(*) FROM reports) r, (SELECT count(*) FROM notifications) n');
console.log('db rows:', JSON.stringify(out[0].results));
await writeFile('/tmp/d1-migration-result.json', JSON.stringify({ counts, fails }, null, 1));
