const B = 'https://lahza-20n.pages.dev';
const post = async (id) => {
  const r = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, pass: 'test1234' }) });
  return r.status;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
console.log('lower', await post('plusx99@example.com'));
await wait(4000);
console.log('upper', await post('PLUSX99@EXAMPLE.COM'));
await wait(4000);
console.log('handle', await post('plusx99'));
await wait(4000);
console.log('old account by handle', await post('sea2078'));
