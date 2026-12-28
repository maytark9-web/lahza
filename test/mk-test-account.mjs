const B = 'https://lahza-20n.pages.dev';
const out = [];
const log = (...a) => out.push(a.join(' '));
const su = await fetch(B + '/api/signup', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'حساب اختبار إدارة', phone: '01000000001', pass: 'testpass123' }),
});
const sb = await su.json().catch(() => ({}));
log('signup', su.status, sb.user ? sb.user.handle : JSON.stringify(sb).slice(0, 120));
const handle = sb.user && sb.user.handle;
const li = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: '01000000001', pass: 'testpass123' }) });
log('test account login', li.status);
console.log(out.join('\n'));
console.log('HANDLE=' + handle);
