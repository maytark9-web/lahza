const B = 'https://lahza-20n.pages.dev';
const pass = process.env.CENTER_PASS;
const nums = ['01150211397', '01151578777', '01151588990', '01146223650'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const login = async (id) => {
  const r = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, pass }) });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, handle: j.user && j.user.handle, name: j.user && j.user.name, badge: j.user && j.user.badge, err: j.error };
};
for (const n of nums) {
  console.log(n, JSON.stringify(await login(n)));
  await wait(3500);
}
await wait(3500);
console.log('international form', JSON.stringify(await login('+201150211397')));
await wait(3500);
console.log('username', JSON.stringify(await login('saydkhairy')));
await wait(3500);
console.log('wrong password', JSON.stringify(await login('01150211397'.replace('01150211397', '01150211397') + '')));
