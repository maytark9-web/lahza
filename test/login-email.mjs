const B = 'https://lahza-20n.pages.dev';
const post = async (p, body) => {
  const r = await fetch(B + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const email = 'plus' + Math.floor(Math.random() * 1000000) + '@Example.com';
const su = await post('/api/signup', { name: 'بريد تاني', email, pass: 'test1234' });
console.log('signup', su.status, su.json.user && su.json.user.handle);
await wait(3000);
const lower = await post('/api/login', { id: email.toLowerCase(), pass: 'test1234' });
console.log('login lower', lower.status);
await wait(3000);
const upper = await post('/api/login', { id: email.toUpperCase(), pass: 'test1234' });
console.log('login upper', upper.status);
await wait(3000);
const byHandle = await post('/api/login', { id: su.json.user.handle, pass: 'test1234' });
console.log('login by generated handle', byHandle.status);
