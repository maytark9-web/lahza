const B = 'https://lahza-20n.pages.dev';
const out = [];
const log = (...a) => out.push(a.join(' '));
const login = async (id, pass) => {
  const r = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, pass }) });
  return { ck: (r.headers.get('set-cookie') || '').split(';')[0], s: r.status };
};

const me = await login('01140926549', 'Eslam Roshdy');
log('login', me.s);

// find the target account id
const prof = await (await fetch(B + '/api/profile?h=sea9275', { headers: { Cookie: me.ck } })).json();
const targetId = prof.user.id;
log('target', prof.user.handle, targetId, 'followers before', prof.counts.followers);

const f1 = await fetch(B + '/api/follow', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: me.ck }, body: JSON.stringify({ uid: targetId, on: true }) });
log('follow on', f1.status, await f1.text());

const p2 = await (await fetch(B + '/api/profile?h=sea9275', { headers: { Cookie: me.ck } })).json();
log('followers after', p2.counts.followers, 'following(mine)', p2.following);

const c1 = await (await fetch(B + '/api/conns?h=sea9275&t=followers', { headers: { Cookie: me.ck } })).json();
log('conns followers', JSON.stringify(c1.items.map((x) => x.handle)));

const mine = await (await fetch(B + '/api/profile?h=islamroshdy3', { headers: { Cookie: me.ck } })).json();
log('my following count', mine.counts.following);

const c2 = await (await fetch(B + '/api/conns?h=islamroshdy3&t=following', { headers: { Cookie: me.ck } })).json();
log('conns following', JSON.stringify(c2.items.map((x) => x.handle)));

const f2 = await fetch(B + '/api/follow', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: me.ck }, body: JSON.stringify({ uid: targetId, on: false }) });
log('follow off', f2.status, await f2.text());
const p3 = await (await fetch(B + '/api/profile?h=sea9275', { headers: { Cookie: me.ck } })).json();
log('followers after unfollow', p3.counts.followers);
console.log(out.join('\n'));
