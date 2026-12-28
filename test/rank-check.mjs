const B = 'https://lahza-20n.pages.dev';
const out = [];
const log = (...a) => out.push(a.join(' '));
const lr = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: '01140926549', pass: 'Eslam Roshdy' }) });
const ck = (lr.headers.get('set-cookie') || '').split(';')[0];
log('login', lr.status);
for (const h of ['islamroshdy3', 'mr..bakr.fahmy', 'mohamed.ibrahim393', 'saydkhairy']) {
  const p = await fetch(B + '/api/profile?h=' + encodeURIComponent(h), { headers: { Cookie: ck } });
  const b = await p.json();
  log('profile', h, p.status, 'teacher=' + b.user.teacher, 'center=' + b.user.center, 'senior=' + b.user.senior, 'badge=' + b.user.badge);
}
const f = await (await fetch(B + '/api/candidates', { headers: { Cookie: ck } })).json();
log('feed', (f.items || []).length, JSON.stringify((f.items || []).slice(0, 4).map((v) => ({ h: v.handle, tch: v.tch, ctr: v.ctr, sr: v.sr }))));
const s = await (await fetch(B + '/api/search?q=' + encodeURIComponent('رشدي'), { headers: { Cookie: ck } })).json();
log('search people', JSON.stringify((s.people || []).map((u) => ({ h: u.handle, senior: u.senior, teacher: u.teacher }))));
console.log(out.join('\n'));
