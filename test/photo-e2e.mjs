import { readFile } from 'node:fs/promises';
const BASE = 'https://lahza-20n.pages.dev';
const out = [];
const log = (...a) => out.push(a.join(' '));

// login as the teacher account
const lr = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: '01140926549', pass: 'Eslam Roshdy' }) });
const ck = (lr.headers.get('set-cookie') || '').split(';')[0];
const me = (await lr.json()).user;
log('login', lr.status, me && me.handle);

// two real photos: the reference screenshots the user sent
const files = ['/downloads/103496-5488bc18-754b1c6b.jpg', '/downloads/103497-ee38bbb0-f591e36f.jpg'];
const init = await fetch(BASE + '/api/photo/init', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: ck }, body: JSON.stringify({ count: files.length }) });
const initB = await init.json();
log('photo/init', init.status, JSON.stringify(initB));

for (let i = 0; i < files.length; i++) {
  const bytes = await readFile(files[i]);
  const r = await fetch(BASE + '/api/photo/' + initB.id + '/' + i, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/jpeg', Cookie: ck, 'x-img-w': '720', 'x-img-h': '1560' },
    body: bytes,
  });
  log('put photo', i, r.status, (await r.text()).slice(0, 90));
}

const pub = await fetch(BASE + '/api/photo/' + initB.id + '/publish', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: ck },
  body: JSON.stringify({ caption: 'تجربة بوست صور على بلس #صور', labels: 'صور, تجربة' }),
});
const pubB = await pub.json();
log('publish', pub.status, pubB.video ? `type=${pubB.video.type} imgs=${(pubB.video.imgs || []).length} id=${pubB.video.id}` : JSON.stringify(pubB).slice(0, 200));

const prof = await (await fetch(BASE + '/api/profile?h=islamroshdy3', { headers: { Cookie: ck } })).json();
const first = (prof.videos || [])[0];
log('profile first video', first ? `type=${first.type} imgs=${(first.imgs || []).length} id=${first.id}` : 'none');

if (first) {
  for (let i = 0; i < (first.imgs || []).length; i++) {
    const r = await fetch(BASE + '/pimg/' + first.id + '/' + i);
    log('pimg', i, r.status, r.headers.get('content-type'), r.headers.get('content-length'));
  }
  const p = await fetch(BASE + '/poster/' + first.id);
  log('poster (first image)', p.status, p.headers.get('content-type'));
  const bad = await fetch(BASE + '/pimg/' + first.id + '/9');
  log('pimg out of range', bad.status);
}
console.log(out.join('\n'));
