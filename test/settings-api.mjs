const B = 'https://lahza-20n.pages.dev';
const lg = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'sea2078', pass: 'test1234' }) });
const cookie = (lg.headers.get('set-cookie') || '').split(';')[0];
const call = async (method, path, body) => {
  const r = await fetch(B + path, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
console.log('get', JSON.stringify(await call('GET', '/api/settings')));
const set = await call('POST', '/api/settings', { priv: true, cmt: 'followers', dm: 'off', prefs: { push: true, autoplay: false } });
console.log('set', set.status, JSON.stringify(set.json));
const get2 = await call('GET', '/api/settings');
console.log('reload', JSON.stringify(get2.json));
const add = await call('POST', '/api/settings', { phone: '01001234567' });
console.log('add phone', add.status, add.json.phone);
const loginPhone = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: '01001234567', pass: 'test1234' }) });
console.log('login by added phone', loginPhone.status);
