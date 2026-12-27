const B = 'https://lahza-20n.pages.dev';
const out = [];
const log = (...a) => out.push(a.join(' '));
const login = async (id, pass) => {
  const r = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, pass }) });
  return { s: r.status, ck: (r.headers.get('set-cookie') || '').split(';')[0], b: await r.json().catch(() => ({})) };
};
const t = await login('01140926549', 'Eslam Roshdy');
log('teacher login', t.s, t.b.user && t.b.user.handle);
const ck = t.ck;
const feed = await (await fetch(B + '/api/candidates', { headers: { Cookie: ck } })).json();
log('feed items', (feed.items || []).length, JSON.stringify((feed.items || []).map((v) => v.handle)));
for (const h of ['saydkhairy', 'islamroshdy3', 'mr..bakr.fahmy', 'mohamed.ibrahim393', 'instinct', 'i_number_1']) {
  const p = await fetch(B + '/api/profile?h=' + encodeURIComponent(h), { headers: { Cookie: ck } });
  const b = await p.json().catch(() => ({}));
  log('profile', h, p.status, b.counts ? `videos=${b.counts.videos} badge=${b.user.badge}` : JSON.stringify(b).slice(0, 80));
}
// deleted account must be gone
const gone = await fetch(B + '/api/profile?h=sea9275', { headers: { Cookie: ck } });
log('deleted sea9275 profile', gone.status);
const badLogin = await login('01151790924', 'x');
log('bakr wrong pass', badLogin.s);
console.log(out.join('\n'));
