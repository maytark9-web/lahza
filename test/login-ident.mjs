const B = 'https://lahza-20n.pages.dev';
const out = {};
const post = async (p, body) => {
  const r = await fetch(B + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.text() };
};

// 1) new signup with a phone number, no username
const phone = '0109' + String(Math.floor(1000000 + Math.random() * 8999999));
const su = await post('/api/signup', { name: 'مستخدم تليفون', phone, pass: 'test1234' });
out.signupPhone = { status: su.status, body: su.body.slice(0, 160) };

// 2) login with the same phone, with and without the country code form
out.loginPhone = (await post('/api/login', { id: phone, pass: 'test1234' })).status;
out.loginPhoneSpaced = (await post('/api/login', { id: phone.slice(0, 4) + ' ' + phone.slice(4), pass: 'test1234' })).status;
out.loginPhoneIntl = (await post('/api/login', { id: '+20' + phone.slice(1), pass: 'test1234' })).status;
out.loginWrongPass = (await post('/api/login', { id: phone, pass: 'nope123' })).status;

// 3) email signup + login
const email = 'plus' + Math.floor(Math.random() * 100000) + '@example.com';
const su2 = await post('/api/signup', { name: 'مستخدم بريد', email, pass: 'test1234' });
out.signupEmail = { status: su2.status, body: su2.body.slice(0, 140) };
out.loginEmail = (await post('/api/login', { id: email.toUpperCase(), pass: 'test1234' })).status;

// 4) old accounts still log in with the username
out.loginOldHandle = (await post('/api/login', { id: 'sea2078', pass: 'test1234' })).status;
out.loginPartner = (await post('/api/login', { id: 'islamroshdy3', pass: 'x' })).status; // wrong pass on purpose

// 5) duplicate phone is refused
out.dupPhone = (await post('/api/signup', { name: 'dup', phone, pass: 'test1234' })).status;

console.log(JSON.stringify(out, null, 1));
