const B = 'https://lahza-20n.pages.dev';
const tryLogin = async (id) => {
  const r = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, pass: 'definitely-wrong' }) });
  return { id, status: r.status, msg: (await r.json().catch(() => ({}))).error || '' };
};
console.log(JSON.stringify(await tryLogin('01151790924')));
console.log(JSON.stringify(await tryLogin('+201151790924')));
console.log(JSON.stringify(await tryLogin('01099999999')));
