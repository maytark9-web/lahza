const BASE = 'https://lahza-20n.pages.dev';
const out = [];
const j = async (path, opts = {}) => {
  const r = await fetch(BASE + path, opts);
  const txt = await r.text();
  let body; try { body = JSON.parse(txt); } catch { body = txt.slice(0, 160); }
  return { status: r.status, body, cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
};

// 1) login with the local phone format
let a = await j('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: '01140926549', pass: 'Eslam Roshdy' }) });
out.push(['login 01140926549', a.status, a.body.user ? { handle: a.body.user.handle, name: a.body.user.name, badge: a.body.user.badge, teacher: a.body.user.teacher } : a.body]);

// 2) login with the international format the user sent
let b = await j('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: '+201140926549', pass: 'Eslam Roshdy' }) });
out.push(['login +201140926549', b.status, b.body.user ? { handle: b.body.user.handle, badge: b.body.user.badge, teacher: b.body.user.teacher } : b.body]);

// 3) wrong password must be refused
let c = await j('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: '01140926549', pass: 'wrong' }) });
out.push(['login wrong pass', c.status, c.body]);

// 4) profile as seen by a visitor
let p = await j('/api/profile?h=islamroshdy3');
out.push(['profile', p.status, p.body.user ? { handle: p.body.user.handle, name: p.body.user.name, badge: p.body.user.badge, teacher: p.body.user.teacher, av: (p.body.user.av || '').slice(0, 24), videos: p.body.counts && p.body.counts.videos } : p.body]);

// 5) feed items must carry the teacher mark + gold badge
let f = await j('/api/feed?tab=foryou');
const items = (f.body.items || []).map((v) => ({ h: v.handle, ab: v.ab, tch: v.tch, name: v.name }));
out.push(['feed', f.status, items.filter((v) => v.h === 'islamroshdy3')]);
out.push(['feed sample', f.status, items.slice(0, 3)]);

console.log(JSON.stringify(out, null, 1));
