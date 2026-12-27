// بيانات تجربة: مستخدمين وفيديوهات بهاشتاجات مختلفة عشان نجرّب ترتيب «لك».
const B = 'https://lahza-20n.pages.dev';
const fs = await import('node:fs');
const file = fs.readFileSync('/tmp/t3.mp4');
const poster = fs.readFileSync('/tmp/t1.jpg');

async function signup(handle, name) {
  const r = await fetch(B + '/api/signup', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ handle, pass: 'test1234', name }),
  });
  const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  return cookie;
}

async function post(cookie, path, body) {
  const r = await fetch(B + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(body),
  });
  return r.json();
}

async function upload(cookie, caption) {
  const init = await post(cookie, '/api/video/init', { size: file.length, d: 6, w: 720, h: 1280 });
  for (const [suffix, buf, type] of [['file', file, 'video/mp4'], ['poster', poster, 'image/jpeg']]) {
    const r = await fetch(`${B}/api/video/${init.id}/${suffix}`, { method: 'PUT', headers: { cookie, 'Content-Type': type }, body: buf });
    if (!r.ok) throw new Error(suffix + ' ' + (await r.text()));
  }
  const v = await post(cookie, `/api/video/${init.id}/publish`, { caption });
  return v.video.id;
}

const users = {
  hema: await signup('hema', 'هيما'),
  sara: await signup('sara', 'سارة'),
  omar: await signup('omar', 'عمر'),
};
const plan = [
  ['hema', 'تمرين الصبح #رياضة #جيم'],
  ['hema', 'تحدي الضغط #رياضة'],
  ['sara', 'وصفة كيك ساهلة #طبخ'],
  ['sara', 'فطار في ٥ دقايق #طبخ'],
  ['omar', 'أحسن لعبة السنة #جيمنج'],
  ['omar', 'لحظة مضحكة #جيمنج'],
];
for (const [u, cap] of plan) {
  const id = await upload(users[u], cap);
  console.log(u, id, cap);
}
