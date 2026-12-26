import { buildSignals, rankForYou, rankFollowing } from '/rank.js';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const load = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

async function api(path, opts = {}) {
  const r = await fetch(path, {
    credentials: 'same-origin',
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  if (r.status === 401) { showAuth(); throw new Error('unauth'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'حصلت مشكلة، جرّب تاني.');
  return data;
}

const fmt = (n) => {
  n = Number(n) || 0;
  if (n < 1000) return String(n);
  if (n < 1e6) return (n / 1000).toFixed(n < 1e4 ? 1 : 0).replace('.0', '') + ' ألف';
  return (n / 1e6).toFixed(1).replace('.0', '') + ' مليون';
};
const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const avStyle = (seed) => { const h = hue(seed); return `background:linear-gradient(135deg,hsl(${h} 85% 68%),hsl(${(h + 55) % 360} 80% 56%))`; };
const initial = (s) => {
  const t = String(s || '').trim();
  if (!t) return '؟';
  return [...t][0].toUpperCase();
};

let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.hidden = true), 2400);
}

const ICON = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 10.2 12 3l9 7.2"/><path d="M5.5 9.4V20a1 1 0 0 0 1 1H10v-5.4h4V21h3.5a1 1 0 0 0 1-1V9.4"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.4 16.4 4.1 4.1"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/></svg>',
  inbox: '<svg viewBox="0 0 24 24"><path d="M3.5 12.5 6 5.5h12l2.5 7v6.5h-17z"/><path d="M3.5 12.5h4l1.2 2.2h6.6l1.2-2.2h4"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20.2S3.6 15.4 3.6 9.4A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.4 2.8c0 6-8.4 10.8-8.4 10.8Z"/></svg>',
  cmt: '<svg viewBox="0 0 24 24"><path d="M21 11.6c0 4.2-4 7.6-9 7.6-1 0-2-.1-2.9-.4L4 21l1.2-3.6C3.8 16 3 13.9 3 11.6 3 7.4 7 4 12 4s9 3.4 9 7.6Z"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M20.5 3.5 3.7 10.1c-.7.3-.7 1.3 0 1.6l6.3 2.3 2.3 6.3c.3.7 1.3.7 1.6 0L20.5 3.5Z"/><path d="m10 14 4.5-4.5"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3L12 5v14L7 14.5H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M18.6 6a8.5 8.5 0 0 1 0 12"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3L12 5v14L7 14.5H4z"/><path d="m16.5 9.5 5 5m0-5-5 5"/></svg>',
};

const LIKES = () => new Set(load('lz:likes', []));
const setLikes = (set) => save('lz:likes', [...set]);
const recentMine = () => load('lz:recent', []).filter((v) => Date.now() - v.c < 6e5);
function mergeLocal(items) {
  const L = LIKES();
  const seen = new Set();
  const out = [];
  for (const v of [...recentMine(), ...items]) {
    if (seen.has(v.id)) continue;
    seen.add(v.id);
    const liked = v.liked || L.has(v.id);
    out.push({ ...v, liked, likes: (v.likes || 0) + (liked && !v.liked ? 1 : 0) });
  }
  return out;
}

const FILTERS = [
  { id: '', name: 'بدون' },
  { id: 'warm', name: 'دافي', css: 'saturate(1.25) sepia(.18) contrast(1.05)' },
  { id: 'cool', name: 'بارد', css: 'saturate(1.1) hue-rotate(-12deg) brightness(1.04)' },
  { id: 'mono', name: 'أبيض وأسود', css: 'grayscale(1) contrast(1.12)' },
  { id: 'cine', name: 'سينمائي', css: 'contrast(1.16) saturate(.85) brightness(.94)' },
  { id: 'fade', name: 'باهت', css: 'contrast(.9) saturate(.8) brightness(1.1)' },
  { id: 'vintage', name: 'قديم', css: 'sepia(.35) contrast(1.1) saturate(1.25)' },
];
const filterCss = (id) => (FILTERS.find((f) => f.id === id) || {}).css || '';

const S = {
  me: null,
  tab: 'foryou',
  items: [],
  list: [],
  following: new Set(),
  likes: new Set(),
  history: load('lz:hist', []),
  muted: load('lz:muted', 1) !== 0,
  queue: [],
  active: -1,
  rendered: 0,
  view: 'feed',
  authMode: 'in',
  pending: null,
  edit: { trim: null, speed: 1, filter: '', overlay: null, sound: null },
};

/* ---------- boot ---------- */
(async function init() {
  $('#tabbar').innerHTML = `
    <button data-go="feed" class="on" aria-label="الرئيسية">${ICON.home}</button>
    <button data-go="discover" aria-label="اكتشف">${ICON.search}</button>
    <button data-go="upload" class="plus" aria-label="ارفع فيديو">${ICON.plus}</button>
    <button data-go="inbox" aria-label="الرسايل">${ICON.inbox}<span class="badgeDot" id="tabBadge" hidden>0</span></button>
    <button data-go="profile" aria-label="حسابي">${ICON.user}</button>`;
  $('#tabbar').addEventListener('click', onTab);
  $('#feedSeg').addEventListener('click', onFeedTab);
  $('#authSeg').addEventListener('click', onAuthMode);
  $('#aGo').addEventListener('click', doAuth);
  $('#aPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') doAuth(); });
  $('#soundBtn').addEventListener('click', toggleSound);
  $('#cmSend').addEventListener('click', sendComment);
  $('#cClose').addEventListener('click', closeComposer);
  $('#cChoose').addEventListener('click', () => $('#cFile').click());
  $('#cRecord').addEventListener('click', openRecorder);
  $('#recBtn').addEventListener('click', toggleRec);
  $('#recClose').addEventListener('click', closeRecorder);
  $('#recFlip').addEventListener('click', flipCam);
  $('#cFile').addEventListener('change', onPickFile);
  $('#cGo').addEventListener('click', publish);
  $('#cTools').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) openTool(b.dataset.tool); });
  $('#sndBack').addEventListener('click', () => go('feed'));
  $('#docBack').addEventListener('click', () => go(S.me ? 'profile' : 'feed'));
  $('#admBack').addEventListener('click', () => go('profile'));
  $('#cTerms').addEventListener('click', () => openDoc('terms'));
  document.addEventListener('click', (e) => {
    const d = e.target.closest('[data-doc]');
    if (d) openDoc(d.dataset.doc);
  });
  $('#q').addEventListener('input', renderDiscover);
  $('#inboxSeg').addEventListener('click', onInboxTab);
  $('#thBack').addEventListener('click', () => go('inbox'));
  $('#thSend').addEventListener('click', sendDm);
  $('#thInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendDm(); });
  $('#cCap').addEventListener('input', () => {
    const tags = [...$('#cCap').value.matchAll(/#([\p{L}\p{N}_]{1,30})/gu)].map((m) => m[1]);
    $('#cTags').innerHTML = [...new Set(tags)].slice(0, 8).map((t) => `<span class="tagChip" style="padding:4px 10px;font-size:12px">#${t}</span>`).join('');
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { flushStats(); reportActive(); } });
  window.addEventListener('pagehide', () => { flushStats(); reportActive(); });
  syncSound();

  try {
    const r = await api('/api/me');
    S.isAdmin = !!r.admin;
    if (r.user) enter(r.user, r.following);
    else showAuth();
  } catch (e) { showAuth(); }
  $('#boot').hidden = true;
})();

/* ---------- auth ---------- */
function showAuth() {
  $('#main').hidden = true;
  $('#auth').hidden = false;
}
function onAuthMode(e) {
  const b = e.target.closest('button'); if (!b) return;
  S.authMode = b.dataset.mode;
  $$('#authSeg button').forEach((x) => x.classList.toggle('on', x === b));
  $('#fldName').hidden = S.authMode !== 'up';
  $('#aGo').textContent = S.authMode === 'up' ? 'اعمل حساب' : 'دخول';
  $('#aPass').autocomplete = S.authMode === 'up' ? 'new-password' : 'current-password';
  $('#aErr').textContent = '';
}
async function doAuth() {
  const handle = $('#aHandle').value.trim().toLowerCase();
  const pass = $('#aPass').value;
  const name = $('#aName').value.trim();
  $('#aErr').textContent = '';
  if (!handle || !pass) return ($('#aErr').textContent = 'اكتب اسم المستخدم والباسورد.');
  $('#aGo').disabled = true;
  try {
    const body = S.authMode === 'up' ? { handle, pass, name } : { handle, pass };
    const r = await api('/api/' + (S.authMode === 'up' ? 'signup' : 'login'), { method: 'POST', body: JSON.stringify(body) });
    $('#auth').hidden = true;
    enter(r.user, []);
  } catch (e) {
    $('#aErr').textContent = e.message;
  } finally { $('#aGo').disabled = false; }
}

/* ---------- app entry ---------- */
async function enter(user, following) {
  S.me = user;
  S.following = new Set(following || []);
  $('#main').hidden = false;
  $('#auth').hidden = true;
  go('feed');
  await loadFeed();
  refreshBadge();
  clearInterval(S.badgeTimer);
  S.badgeTimer = setInterval(refreshBadge, 45000);
  const qv = new URLSearchParams(location.search).get('v');
  if (qv) focusVideo(qv);
}

/* ---------- nav ---------- */
function onTab(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go === 'upload') return openComposer();
  go(b.dataset.go);
}
function go(view) {
  S.view = view;
  $('#vFeed').hidden = view !== 'feed';
  $('#vDiscover').hidden = view !== 'discover';
  $('#vProfile').hidden = view !== 'profile';
  $('#vInbox').hidden = view !== 'inbox';
  $('#vThread').hidden = view !== 'thread';
  $('#vSound').hidden = view !== 'sound';
  $('#vDoc').hidden = view !== 'doc';
  $('#vAdmin').hidden = view !== 'admin';
  $('#tabbar').hidden = view === 'thread';
  $$('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.go === view || (view === 'thread' && b.dataset.go === 'inbox')));
  if (view === 'discover') loadDiscover();
  if (view === 'profile' && S.me) openProfile(S.me.handle);
  if (view === 'inbox') loadInbox();
}

/* ---------- feed ---------- */
async function loadFeed() {
  const feed = $('#feed');
  feed.innerHTML = '<div class="skel"></div>';
  const r = await api('/api/candidates?n=150');
  S.items = mergeLocal(r.items || []);
  S.following = new Set(r.following || []);
  S.me = r.user || S.me;
  renderFeed();
}

function ranked() {
  const now = Date.now();
  if (S.tab === 'following') return rankFollowing(S.items, S.following);
  const sig = buildSignals(S.history, S.following);
  return rankForYou(S.items, sig, now);
}

function renderFeed() {
  const feed = $('#feed');
  const list = ranked();
  feed.innerHTML = '';
  S.rendered = 0;
  S.active = -1;
  $('#feedMsg').hidden = true;
  if (!list.length) {
    $('#feedMsg').hidden = false;
    $('#feedMsg').innerHTML = S.tab === 'following'
      ? '<div class="big">لسه مش متابع حد</div><p>افتح أي فيديو واضغط «متابعة» وتلاقي فيديوهاته هنا.</p><button class="primary" id="msgGo" style="max-width:220px">روح على «لك»</button>'
      : '<div class="big">لسه مفيش فيديوهات</div><p>ارفع أول فيديو، وابعت اللينك لأصحابك.</p><button class="primary" id="msgGo" style="max-width:220px">ارفع فيديو</button>';
    const mb = $('#msgGo');
    if (mb) mb.addEventListener('click', () => {
      if (S.tab === 'following') { S.tab = 'foryou'; $$('#feedSeg button').forEach((x) => x.classList.toggle('on', x.dataset.tab === 'foryou')); renderFeed(); }
      else openComposer();
    });
    return;
  }
  S.list = list;
  appendItems(12);
  observe();
}

function appendItems(n) {
  const feed = $('#feed');
  const list = S.list || [];
  const end = Math.min(list.length, S.rendered + n);
  for (let i = S.rendered; i < end; i++) feed.appendChild(itemEl(list[i], i));
  S.rendered = end;
}

function itemEl(v, i) {
  const el = document.createElement('article');
  el.className = 'item';
  el.dataset.id = v.id;
  el.dataset.i = i;
  if (v.w && v.h && v.w > v.h) el.classList.add('wide');
  const tags = (v.tags || []).map((t) => `<button data-tag="${t}">#${t}</button>`).join('');
  el.innerHTML = `
    <div class="poster" style="background-image:url('/poster/${v.id}')"></div>
    <div class="shade"></div>
    <div class="rail">
      <button class="act like${v.liked ? ' liked' : ''}" data-act="like" aria-label="إعجاب">
        ${ICON.heart}<span>${fmt(v.likes)}</span></button>
      <button class="act" data-act="cmt" aria-label="تعليقات">
        ${ICON.cmt}<span>${fmt(v.comments)}</span></button>
      <button class="act" data-act="share" aria-label="مشاركة">
        ${ICON.share}<span>مشاركة</span></button>
      <button class="act" data-act="more" aria-label="المزيد">
        <svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" fill="#fff" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="#fff" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="#fff" stroke="none"/></svg></button>
    </div>
    <div class="meta">
      <a class="who" data-act="prof"><i class="av" style="${avStyle(v.handle)}">${initial(v.name || v.handle)}</i>@${v.handle}</a>
      <p class="cap">${escapeHtml(v.cap)}</p>
      ${tags ? `<div class="tags">${tags}</div>` : ''}
    </div>
    ${v.overlay && v.overlay.text ? `<div class="ovl ${v.overlay.pos || 'bottom'}" style="color:${v.overlay.color || '#fff'}">${escapeHtml(v.overlay.text)}</div>` : ''}
    ${v.sound ? `<div class="sndTag" data-snd="${v.sound.id}">♪ ${escapeHtml(v.sound.title || 'صوت')}</div>` : ''}
    <div class="bar"><i></i></div>`;

  if (!v.mine && !v.followed) {
    const b = document.createElement('button');
    b.className = 'followChip';
    b.textContent = 'متابعة';
    b.style.cssText = 'margin-top:8px;background:var(--grad);color:#06060a;font-weight:800;font-size:12.5px;padding:5px 12px;border-radius:20px';
    b.addEventListener('click', (ev) => { ev.stopPropagation(); toggleFollow(v, el, b); });
    el.querySelector('.meta').appendChild(b);
  }

  el.addEventListener('click', (e) => onItemClick(e, v, el));
  return el;
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let lastTap = 0, lastTapX = 0, lastTapY = 0;
function onItemClick(e, v, el) {
  const act = e.target.closest('[data-act]');
  const tag = e.target.closest('[data-tag]');
  if (tag) { openTag(tag.dataset.tag); return; }
  const snd = e.target.closest('[data-snd]');
  if (snd) { openSound(snd.dataset.snd); return; }
  if (act) {
    const a = act.dataset.act;
    if (a === 'like') return toggleLike(v, el);
    if (a === 'cmt') return openComments(v);
    if (a === 'share') return share(v);
    if (a === 'more') return reportVideo(v);
    if (a === 'prof') return openProfile(v.handle);
    return;
  }
  const now = Date.now();
  if (now - lastTap < 300 && Math.abs(e.clientX - lastTapX) < 40 && Math.abs(e.clientY - lastTapY) < 40) {
    lastTap = 0;
    if (!v.liked) toggleLike(v, el);
    heartAt(el, e.clientX, e.clientY);
    return;
  }
  lastTap = now; lastTapX = e.clientX; lastTapY = e.clientY;
  const vid = el.querySelector('video');
  if (vid) { S.muted = !vid.muted; save('lz:muted', S.muted ? 1 : 0); syncSound(); }
}

function heartAt(el, x, y) {
  const r = el.getBoundingClientRect();
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'heart');
  s.style.left = x - r.left + 'px';
  s.style.top = y - r.top + 'px';
  s.innerHTML = '<path d="M12 20.2S3.6 15.4 3.6 9.4A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.4 2.8c0 6-8.4 10.8-8.4 10.8Z"/>';
  el.appendChild(s);
  setTimeout(() => s.remove(), 900);
}

async function toggleLike(v, el) {
  v.liked = !v.liked;
  v.likes += v.liked ? 1 : -1;
  const b = el.querySelector('.like');
  b.classList.toggle('liked', v.liked);
  b.querySelector('span').textContent = fmt(v.likes);
  const L = LIKES();
  v.liked ? L.add(v.id) : L.delete(v.id);
  setLikes(L);
  try {
    const r = await api('/api/like', { method: 'POST', body: JSON.stringify({ id: v.id, on: v.liked }) });
    v.likes = r.likes;
    b.querySelector('span').textContent = fmt(v.likes);
  } catch (e) { toast(e.message); }
}

async function toggleFollow(v, el, btn) {
  v.followed = !v.followed;
  btn.textContent = v.followed ? 'متابَع' : 'متابعة';
  btn.style.background = v.followed ? 'rgba(255,255,255,.16)' : 'var(--grad)';
  btn.style.color = v.followed ? '#fff' : '#06060a';
  v.followed ? S.following.add(v.uid) : S.following.delete(v.uid);
  try {
    await api('/api/follow', { method: 'POST', body: JSON.stringify({ uid: v.uid, on: v.followed }) });
    toast(v.followed ? 'بقيت بتتابع @' + v.handle : 'شلت المتابعة');
  } catch (e) { toast(e.message); }
}

function onFeedTab(e) {
  const b = e.target.closest('button'); if (!b) return;
  S.tab = b.dataset.tab;
  $$('#feedSeg button').forEach((x) => x.classList.toggle('on', x === b));
  renderFeed();
}

function toggleSound() {
  S.muted = !S.muted;
  save('lz:muted', S.muted ? 1 : 0);
  syncSound();
}
function syncSound() {
  const btn = $('#soundBtn');
  if (btn) btn.innerHTML = S.muted ? ICON.soundOff : ICON.soundOn;
  const items = $$('#feed .item');
  const el = items[S.active];
  const vid = el && el.querySelector('video');
  if (vid) vid.muted = S.muted;
}

/* ---------- playback ---------- */
let io;
function observe() {
  if (io) io.disconnect();
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && e.intersectionRatio > 0.6) activate(e.target);
      else if (!e.isIntersecting) deactivate(e.target);
    }
    if (entries.some((e) => e.isIntersecting) && entries.some((e) => e.target === $$('#feed .item').at(-1))) {
      appendItems(12);
      observe();
    }
  }, { threshold: [0, 0.6, 0.9] });
  $$('#feed .item').forEach((el) => io.observe(el));
  const first = $('#feed .item');
  if (first) activate(first);
}

function activate(el) {
  const all = $$('#feed .item');
  const i = all.indexOf(el);
  if (i < 0) return;
  S.active = i;
  let v = el.querySelector('video');
  if (!v) {
    v = document.createElement('video');
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.loop = true;
    v.preload = 'auto';
    v.muted = S.muted;
    v.src = '/media/' + el.dataset.id;
    el.appendChild(v);
    v.addEventListener('loadeddata', () => {
      el.classList.add('ready');
      const item = (S.items || []).find((x) => x.id === el.dataset.id);
      if (!item) return;
      if (item.filter) v.style.filter = filterCss(item.filter);
      if (item.speed && item.speed !== 1) v.playbackRate = item.speed;
      if (item.trim) v.currentTime = item.trim[0] || 0;
    });
    v.addEventListener('timeupdate', () => {
      const item = (S.items || []).find((x) => x.id === el.dataset.id);
      const a = item && item.trim ? item.trim[0] : 0;
      const b2 = item && item.trim ? item.trim[1] : 0;
      if (b2 && v.currentTime >= b2) { v.currentTime = a; }
      const span = b2 && b2 > a ? b2 - a : v.duration || 1;
      const p = b2 && b2 > a ? (v.currentTime - a) / span : v.currentTime / (v.duration || 1);
      const bar = el.querySelector('.bar i');
      if (bar) bar.style.width = Math.min(100, Math.max(0, p) * 100) + '%';
      el.dataset.max = String(Math.max(Number(el.dataset.max || 0), v.currentTime || 0));
      syncAudio(el, v);
    });
  }
  const item0 = (S.items || []).find((x) => x.id === el.dataset.id);
  v.muted = S.muted || !!(item0 && item0.sound);
  if (item0 && item0.speed && item0.speed !== 1) v.playbackRate = item0.speed;
  if (item0 && item0.filter) v.style.filter = filterCss(item0.filter);
  if (item0 && item0.sound) startSound(el, item0.sound);
  const p = v.play();
  if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); });
  const next = all[i + 1];
  if (next && !next.querySelector('video')) {
    const nv = document.createElement('video');
    nv.preload = 'metadata';
    nv.muted = true;
    nv.setAttribute('playsinline', '');
    nv.src = '/media/' + next.dataset.id;
    next.appendChild(nv);
  }
}

function deactivate(el) {
  const v = el.querySelector('video');
  if (v && !v.paused) v.pause();
  const a = el.querySelector('audio');
  if (a) { a.pause(); a.remove(); }
  reportItem(el);
}

function startSound(el, sound) {
  let a = el.querySelector('audio');
  if (!a) {
    a = document.createElement('audio');
    a.src = sound.url;
    a.loop = true;
    a.muted = S.muted;
    a.preload = 'auto';
    el.appendChild(a);
  }
  a.muted = S.muted;
  a.currentTime = 0;
  a.play().catch(() => {});
}

function syncAudio(el, v) {
  const a = el.querySelector('audio');
  if (!a) return;
  if (Math.abs(a.currentTime - v.currentTime) > 0.45) a.currentTime = v.currentTime % (a.duration || 1e9);
  if (v.paused && !a.paused) a.pause();
  if (!v.paused && a.paused) a.play().catch(() => {});
}

function reportItem(el) {
  const id = el.dataset.id;
  const v = el.querySelector('video');
  const item = (S.items || []).find((x) => x.id === id);
  if (!item) return;
  const dur = v && v.duration ? v.duration : item.d || 0;
  const watched = Math.min(Number(el.dataset.max || 0), dur || 0);
  if (!dur || watched < 0.4) return;
  const pct = Math.min(1, watched / dur);
  const done = pct > 0.9;
  const h = S.history.filter((x) => x.id !== id);
  h.unshift({ id, uid: item.uid, tags: item.tags || [], pct: Math.round(pct * 100) / 100, done, ts: Date.now() });
  S.history = h.slice(0, 400);
  save('lz:hist', S.history);
  S.queue.push({ id, ms: Math.round(watched * 1000), done });
  if (S.queue.length >= 6) flushStats();
}

function reportActive() {
  const items = $$('#feed .item');
  const el = items[S.active];
  if (el) reportItem(el);
}

let flushing = false;
async function flushStats() {
  if (flushing || !S.queue.length) return;
  flushing = true;
  const batch = S.queue.splice(0, 20);
  try { await api('/api/stats', { method: 'POST', body: JSON.stringify({ items: batch }) }); } catch (e) {}
  flushing = false;
}

/* ---------- comments ---------- */
let cmVideo = null;
async function openComments(v) {
  cmVideo = v;
  $('#cmTitle').textContent = `التعليقات (${fmt(v.comments)})`;
  $('#cmList').innerHTML = '<p class="empty">بتحمّل…</p>';
  $('#comments').hidden = false;
  const r = await api('/api/comments?id=' + v.id);
  renderComments(r.items || []);
}
function renderComments(items) {
  const list = $('#cmList');
  if (!items.length) { list.innerHTML = '<p class="empty">مفيش تعليقات. كن أول واحد.</p>'; return; }
  list.innerHTML = items.map((c) => `
    <div class="cm">
      <i class="av" style="${avStyle(c.handle)}">${initial(c.name || c.handle)}</i>
      <div class="txt"><div class="nm">@${escapeHtml(c.handle)}</div><div class="bd">${escapeHtml(c.text)}</div></div>
    </div>`).join('');
}
async function sendComment() {
  if (!cmVideo) return;
  const inp = $('#cmInput');
  const text = inp.value.trim();
  if (!text) return;
  inp.value = '';
  try {
    const r = await api('/api/comment', { method: 'POST', body: JSON.stringify({ id: cmVideo.id, text }) });
    cmVideo.comments = r.comments;
    $('#cmTitle').textContent = `التعليقات (${fmt(r.comments)})`;
    const list = $('#cmList');
    if (list.querySelector('.empty')) list.innerHTML = '';
    list.insertAdjacentHTML('afterbegin', `
      <div class="cm"><i class="av" style="${avStyle(S.me.handle)}">${initial(S.me.name || S.me.handle)}</i>
      <div class="txt"><div class="nm">@${escapeHtml(S.me.handle)}</div><div class="bd">${escapeHtml(r.comment.text)}</div></div></div>`);
    const el = $$('#feed .item').find((x) => x.dataset.id === cmVideo.id);
    if (el) el.querySelector('[data-act="cmt"] span').textContent = fmt(r.comments);
  } catch (e) { toast(e.message); }
}

/* ---------- report ---------- */
async function reportVideo(v) {
  const why = window.prompt('بلّغ عن الفيديو ده. اكتب السبب (محتوى مخالف، سبام، تقليد صوت مغني…):');
  if (why === null) return;
  try {
    const r = await api('/api/report', { method: 'POST', body: JSON.stringify({ vid: v.id, reason: why || 'بلاغ' }) });
    toast(r.verdict === 'block' ? 'البلاغ اتسجل والفيديو اتشال' : 'البلاغ وصل للمراجعة، شكرًا');
  } catch (e) { toast(e.message); }
}

/* ---------- admin queue ---------- */
async function openAdmin() {
  S.view = 'admin';
  $('#vFeed').hidden = true; $('#vDiscover').hidden = true; $('#vProfile').hidden = true;
  $('#vInbox').hidden = true; $('#vThread').hidden = true; $('#vSound').hidden = true; $('#vDoc').hidden = true;
  $('#vAdmin').hidden = false; $('#tabbar').hidden = true;
  $('#admList').innerHTML = '<p class="empty">بتحمّل…</p>';
  try {
    const r = await api('/api/admin/queue');
    renderAdmin(r.items || []);
  } catch (e) { $('#admList').innerHTML = '<p class="empty">' + escapeHtml(e.message) + '</p>'; }
}

function renderAdmin(items) {
  const el = $('#admList');
  if (!items.length) { el.innerHTML = '<p class="empty">مفيش بلاغات. كل حاجة نضيفة.</p>'; return; }
  el.innerHTML = items.map((r) => `
    <div class="row" style="align-items:flex-start">
      <div class="body">
        <div class="t1">${r.type === 'auto' ? 'فحص تلقائي' : 'بلاغ من @' + escapeHtml(r.handle || '')} · <span style="color:${r.verdict === 'block' ? 'var(--like)' : 'var(--dim)'}">${r.verdict === 'block' ? 'مخالف' : 'يحتاج مراجعة'}</span></div>
        <div class="t2">${escapeHtml(r.reason || '')}${r.aiReason ? ' · ' + escapeHtml(r.aiReason) : ''}</div>
        <div class="t2">${r.video ? '«' + escapeHtml((r.video.cap || '').slice(0, 60)) + '» — @' + escapeHtml(r.video.handle || '') : 'الفيديو اتمسح'}</div>
        <div class="chips" style="margin-top:8px">
          <button data-act="del" data-vid="${r.vid}" style="border-color:var(--like);color:var(--like)">امسح الفيديو</button>
          <button data-act="keep" data-vid="${r.vid}">سيبه</button>
        </div>
      </div>
    </div>`).join('');
  $$('#admList [data-act]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await api('/api/admin/act', { method: 'POST', body: JSON.stringify({ vid: b.dataset.vid, action: b.dataset.act }) });
      openAdmin();
    } catch (e) { toast(e.message); }
  }));
}

/* ---------- share ---------- */
async function share(v) {
  const url = location.origin + '/v/' + v.id;
  const data = { title: 'لحظة', text: v.cap || `فيديو من @${v.handle}`, url };
  if (navigator.share) {
    try { await navigator.share(data); return; } catch { }
  }
  try { await navigator.clipboard.writeText(url); toast('اتنسخ اللينك'); }
  catch { toast(url); }
}


const DOCS = {
  terms: {
    title: 'شروط الاستخدام',
    body: `
<p>لحظة منصة فيديو قصير. باستخدامك للمنصة إنت موافق على الشروط دي. لو مش موافق، متستخدمش المنصة.</p>
<h2>مين يقدر يستخدم</h2>
<p>لازم حساب باسم مستخدم وباسورد. إنت مسؤول عن أي حاجة تتنشر من حسابك.</p>
<h2>المحتوى الممنوع</h2>
<ul>
<li>أي محتوى مخالف للقانون المصري أو فيه تحريض أو تهديد أو تنمّر.</li>
<li>محتوى جنسي أو عنيف أو يخص أطفال بشكل مؤذي.</li>
<li>انتحال شخصية حد تاني، أو نشر بيانات حد بدون موافقته.</li>
<li>سبام أو محتوى مزيّف أو مضلّل.</li>
</ul>
<h2>الأغاني والموسيقى</h2>
<p>أغاني الذكاء الاصطناعي مسموحة، وأغانيك اللي بتعملها بنفسك مسموحة.</p>
<p>اللي ممنوع: تقليد صوت مغني حقيقي، أو نسخ لحن أو كلمات أغنية معروفة، أو رفع موسيقى تجارية مش مرخّصة. المحتوى ده بيتشال والحساب ممكن يتوقف.</p>
<h2>حقوق المحتوى</h2>
<p>إنت بتحتفظ بحقوق الفيديوهات اللي بترفعها. برفعك ليها إنت بتدينا حق عرضها داخل المنصة. لو حد بلّغ إن المحتوى بتاعه، ممكن نشيله.</p>
<h2>البلاغات والحظر</h2>
<p>أي مستخدم يقدر يبلّغ عن فيديو أو يحظر مستخدم تاني. البلاغات بتتراجع، والمحتوى المخالف بيتشال.</p>
<h2>حذف الحساب</h2>
<p>تقدر تحذف حسابك من صفحتك في أي وقت. الحذف بيشيل فيديوهاتك وبياناتك نهائيًا.</p>
<p class="muted">آخر تحديث: ديسمبر ٢٠٢٦</p>`,
  },
  privacy: {
    title: 'سياسة الخصوصية',
    body: `
<p>السياسة دي بتقول بنجمع إيه، وبنسعمله إيه، ومين بيشوفه.</p>
<h2>اللي بنجمعه</h2>
<ul>
<li>اسم المستخدم والاسم اللي بتكتبه، والباسورد متخزّن مشفّر ومحدش يقدر يقراه.</li>
<li>الفيديوهات والصور المصغرة اللي بترفعها، والتعليقات والرسايل اللي بتكتبها.</li>
<li>تفاعلك: الإعجابات، المتابعات، والفيديوهات اللي بتتفرج عليها وبتكمّلها — عشان الفيد «لك» يترتب.</li>
</ul>
<h2>فين بيتخزن</h2>
<p>البيانات والفيديوهات متخزنة على خدمات كلاودفلير وجيت هب بحساب صاحب المنصة. مفيش بيع للبيانات ولا مشاركة مع جهات إعلانات.</p>
<h2>مين بيشوف إيه</h2>
<p>الفيديوهات والتعليقات والاسم واسم المستخدم ظاهرين لكل مستخدمي المنصة. الرسايل الخاصة بينك وبين اللي بتبعتله بس. الباسورد محدش بيشوفه، ولا إحنا.</p>
<h2>الكوكيز</h2>
<p>كوكي واحدة بس، بتخليك مسجّل دخول. مفيش تتبّع إعلاني.</p>
<h2>حذف بياناتك</h2>
<p>من صفحتك: «حذف الحساب» بيمسح حسابك وفيديوهاتك وبياناتك. مفيش نسخة بتفضل بعد كده.</p>
<p class="muted">آخر تحديث: ديسمبر ٢٠٢٦</p>`,
  },
};

function openDoc(which) {
  const d = DOCS[which] || DOCS.terms;
  S.view = 'doc';
  $('#vFeed').hidden = true; $('#vDiscover').hidden = true; $('#vProfile').hidden = true;
  $('#vInbox').hidden = true; $('#vThread').hidden = true; $('#vSound').hidden = true;
  $('#vDoc').hidden = false;
  $('#tabbar').hidden = true;
  $('#docTitle').textContent = d.title;
  $('#docBody').innerHTML = d.body;
  $('#vDoc').scrollTop = 0;
}

/* ---------- inbox: notifications + dms ---------- */
function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'دلوقتي';
  if (m < 60) return m + ' د';
  const h = Math.round(m / 60);
  if (h < 24) return h + ' س';
  return Math.round(h / 24) + ' ي';
}

function notifText(n) {
  const who = '@' + (n.from && n.from.handle ? n.from.handle : 'حد');
  if (n.type === 'like') return `${who} أعجبه فيديوك`;
  if (n.type === 'comment') return `${who} علّق: ${n.text || ''}`;
  if (n.type === 'follow') return `${who} بقى بيتابعك`;
  if (n.type === 'mention') return `${who} ذكرك في فيديو`;
  return `${who} عمل حاجة`;
}

async function loadInbox() {
  if (!S.inboxTab) S.inboxTab = 'notifs';
  $$('#inboxSeg button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.inboxTab));
  $('#notifList').hidden = S.inboxTab !== 'notifs';
  $('#dmList').hidden = S.inboxTab !== 'dms';
  if (S.inboxTab === 'notifs') {
    $('#notifList').innerHTML = '<p class="empty">بتحمّل…</p>';
    try {
      const r = await api('/api/notifs');
      renderNotifs(r.items || []);
      if (r.unread) api('/api/notifs/read', { method: 'POST' }).then(refreshBadge).catch(() => {});
    } catch (e) { $('#notifList').innerHTML = '<p class="empty">مش قادرين نحمّل الإشعارات.</p>'; }
  } else {
    $('#dmList').innerHTML = '<p class="empty">بتحمّل…</p>';
    try {
      const r = await api('/api/dm/threads');
      renderThreads(r.items || []);
    } catch (e) { $('#dmList').innerHTML = '<p class="empty">مش قادرين نحمّل الرسايل.</p>'; }
  }
}

function renderNotifs(items) {
  const el = $('#notifList');
  if (!items.length) { el.innerHTML = '<p class="empty">مفيش إشعارات لسه. أول ما حد يعمل لايك أو تعليق أو يتابعك هتلاقيه هنا.</p>'; return; }
  el.innerHTML = items.map((n) => `
    <button class="row" data-uid="${n.from ? n.from.uid : ''}" data-vid="${n.vid || ''}">
      <i class="av" style="${avStyle(n.from ? n.from.handle : '?')}">${initial(n.from ? n.from.name || n.from.handle : '؟')}</i>
      <div class="body"><div class="t1">${escapeHtml(notifText(n))}</div><div class="t2">${ago(n.c)}</div></div>
      ${n.read ? '' : '<span class="dot"></span>'}
    </button>`).join('');
  $$('#notifList .row').forEach((r) => r.addEventListener('click', () => {
    if (r.dataset.vid) focusVideo(r.dataset.vid);
    else if (r.dataset.uid) openProfileByUid(r.dataset.uid);
  }));
}

function renderThreads(items) {
  const el = $('#dmList');
  if (!items.length) { el.innerHTML = '<p class="empty">مفيش رسايل. افتح بروفايل أي حد واضغط «رسالة».</p>'; return; }
  el.innerHTML = items.map((t) => `
    <button class="row" data-uid="${t.uid}" data-name="${escapeHtml(t.name || t.handle)}">
      <i class="av" style="${avStyle(t.handle)}">${initial(t.name || t.handle)}</i>
      <div class="body"><div class="t1">${escapeHtml(t.name || t.handle)} <span style="color:var(--dim2);font-weight:500">@${escapeHtml(t.handle)}</span></div>
      <div class="t2">${escapeHtml(t.last || '')}</div></div>
      ${t.unread ? `<span class="badge">${t.unread}</span>` : ''}
    </button>`).join('');
  $$('#dmList .row').forEach((r) => r.addEventListener('click', () => openThread(r.dataset.uid, r.dataset.name)));
}

function onInboxTab(e) {
  const b = e.target.closest('button'); if (!b) return;
  S.inboxTab = b.dataset.tab;
  loadInbox();
}

async function openProfileByUid(uid) {
  try {
    const v = await api('/api/user?uid=' + encodeURIComponent(uid));
    if (v.user) openProfile(v.user.handle);
  } catch (e) { toast(e.message); }
}

let dmPeer = null;
async function openThread(uid, name) {
  dmPeer = uid;
  S.view = 'thread';
  $('#vFeed').hidden = true; $('#vDiscover').hidden = true; $('#vProfile').hidden = true;
  $('#vInbox').hidden = true; $('#vThread').hidden = false; $('#tabbar').hidden = true;
  $('#thName').textContent = name || '—';
  $('#thMsgs').innerHTML = '<p class="empty">بتحمّل…</p>';
  await loadThread();
}

async function loadThread() {
  const r = await api('/api/dm/' + encodeURIComponent(dmPeer));
  if (r.user) $('#thName').textContent = r.user.name || r.user.handle;
  const box = $('#thMsgs');
  const items = r.items || [];
  box.innerHTML = items.length
    ? items.map((m) => `<div class="bub ${m.from === S.me.id ? 'me' : 'them'}">${escapeHtml(m.text)}</div>`).join('')
    : '<p class="empty">ابدأ الكلام.</p>';
  box.scrollTop = box.scrollHeight;
  refreshBadge();
}

async function sendDm() {
  const inp = $('#thInput');
  const text = inp.value.trim();
  if (!text || !dmPeer) return;
  inp.value = '';
  try {
    await api('/api/dm/' + encodeURIComponent(dmPeer), { method: 'POST', body: JSON.stringify({ text }) });
    await loadThread();
  } catch (e) { toast(e.message); }
}

async function refreshBadge() {
  try {
    const [n, d] = await Promise.all([api('/api/notifs'), api('/api/dm/threads')]);
    const total = (n.unread || 0) + (d.unread || 0);
    const b = $('#tabBadge');
    if (!b) return;
    b.hidden = total === 0;
    b.textContent = total > 99 ? '٩٩+' : String(total);
  } catch (e) {}
}

/* ---------- discover ---------- */
let discoverCache = null;
async function loadDiscover() {
  if (!discoverCache) {
    try { discoverCache = await api('/api/discover'); } catch (e) { return; }
  }
  renderDiscover();
}
function renderDiscover() {
  if (!discoverCache) return;
  const q = $('#q').value.trim().toLowerCase();
  const tags = discoverCache.tags.filter((t) => !q || t.tag.includes(q.replace(/^#/, '')));
  $('#tagList').innerHTML = tags.map((t) => `<button class="tagChip" data-tag="${t.tag}">#${t.tag}<b>${fmt(t.n)}</b></button>`).join('');
  $$('#tagList [data-tag]').forEach((b) => b.addEventListener('click', () => openTag(b.dataset.tag)));
  const items = (S.items || []).filter((v) => !q || (v.cap || '').toLowerCase().includes(q) || (v.tags || []).some((t) => t.includes(q)));
  const g = $('#gridDiscover');
  g.innerHTML = items.slice(0, 60).map((v) => cellHtml(v)).join('');
  bindCells(g);
}
function cellHtml(v) {
  return `<button class="cell" data-id="${v.id}">
    <img src="/poster/${v.id}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'">
    <span class="cv"><span dir="ltr">▶ ${fmt(v.views)}</span></span></button>`;
}
function bindCells(root) {
  $$('.cell', root).forEach((c) => c.addEventListener('click', () => focusVideo(c.dataset.id)));
}

async function openTag(tag) {
  go('feed');
  const r = await api('/api/tag?t=' + encodeURIComponent(tag));
  S.list = r.items || [];
  S.rendered = 0;
  const feed = $('#feed');
  feed.innerHTML = '';
  if (!S.list.length) { toast('مفيش فيديوهات بالهاشتاج ده'); return; }
  appendItems(12);
  observe();
}

/* ---------- sound page ---------- */
async function openSound(id) {
  S.view = 'sound';
  $('#vFeed').hidden = true; $('#vDiscover').hidden = true; $('#vProfile').hidden = true;
  $('#vInbox').hidden = true; $('#vThread').hidden = true; $('#vSound').hidden = false;
  $('#sndTitle').textContent = '♪';
  $('#sndInfo').textContent = 'بتحمّل…';
  $('#sndGrid').innerHTML = '';
  try {
    const r = await api('/api/sound?id=' + encodeURIComponent(id));
    $('#sndTitle').textContent = '♪ ' + (r.sound.title || 'صوت');
    $('#sndInfo').textContent = `${r.sound.uses || 0} فيديو بيستخدموا الصوت ده${r.sound.handle ? ' · @' + r.sound.handle : ''}`;
    $('#sndGrid').innerHTML = (r.items || []).map((v) => cellHtml(v)).join('');
    bindCells($('#sndGrid'));
  } catch (e) { $('#sndInfo').textContent = 'الصوت مش موجود.'; }
}

/* ---------- profile ---------- */
async function openProfile(handle) {
  if (!handle) return;
  if (S.view !== 'profile') {
    S.view = 'profile';
    $('#vFeed').hidden = true;
    $('#vDiscover').hidden = true;
    $('#vProfile').hidden = false;
    $$('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.go === 'profile'));
  }
  const r = await api('/api/profile?h=' + encodeURIComponent(handle));
  const u = r.user;
  $('#pAvatar').style.cssText = avStyle(u.handle);
  $('#pAvatar').firstElementChild.textContent = initial(u.name || u.handle);
  $('#pName').textContent = u.name || u.handle;
  $('#pHandle').textContent = '@' + u.handle;
  $('#pStats').innerHTML = `
    <div><b>${fmt(r.counts.videos)}</b><span>فيديو</span></div>
    <div><b>${fmt(r.counts.followers)}</b><span>متابِع</span></div>
    <div><b>${fmt(r.counts.following)}</b><span>متابَع</span></div>
    <div><b>${fmt(r.counts.likes)}</b><span>إعجاب</span></div>`;
  const acts = $('#pActions');
  acts.innerHTML = '';
  if (r.isMe) {
    acts.innerHTML = `<button class="primary" id="pNew">ارفع فيديو</button><button class="ghostBtn" id="pOut">خروج</button>`;
    $('#pNew').addEventListener('click', openComposer);
    $('#pOut').addEventListener('click', async () => {
      await api('/api/logout', { method: 'POST' });
      location.reload();
    });
    const del = document.createElement('button');
    del.className = 'ghostBtn';
    del.style.color = '#FF7B8F';
    del.textContent = 'حذف الحساب';
    del.addEventListener('click', async () => {
      if (!confirm('حذف الحساب بيمسح كل فيديوهاتك وبياناتك نهائيًا. متأكد؟')) return;
      if (!confirm('آخر تأكيد: مفيش رجوع بعد كده.')) return;
      try {
        await api('/api/account', { method: 'DELETE' });
        localStorage.clear();
        location.reload();
      } catch (e) { toast(e.message); }
    });
    acts.appendChild(del);
    if (S.isAdmin) {
      const adm = document.createElement('button');
      adm.className = 'ghostBtn';
      adm.textContent = 'لوحة المراجعة';
      adm.addEventListener('click', openAdmin);
      acts.appendChild(adm);
    }
  } else {
    const b = document.createElement('button');
    b.className = r.following ? 'ghostBtn' : 'primary';
    b.textContent = r.following ? 'متابَع' : 'متابعة';
    b.addEventListener('click', async () => {
      try {
        await api('/api/follow', { method: 'POST', body: JSON.stringify({ uid: u.id, on: !r.following }) });
        openProfile(handle);
      } catch (e) { toast(e.message); }
    });
    acts.appendChild(b);
    const dm = document.createElement('button');
    dm.className = 'ghostBtn';
    dm.textContent = 'رسالة';
    dm.addEventListener('click', () => openThread(u.id, u.name || u.handle));
    acts.appendChild(dm);
    const blk = document.createElement('button');
    blk.className = 'ghostBtn';
    blk.textContent = 'حظر';
    blk.addEventListener('click', async () => {
      if (!confirm('حظر @' + u.handle + '؟ فيديوهاته مش هتظهرلك ومش هيقدر يبعتلك.')) return;
      try {
        await api('/api/block', { method: 'POST', body: JSON.stringify({ uid: u.id, on: true }) });
        toast('اتحظر'); go('feed'); loadFeed();
      } catch (e) { toast(e.message); }
    });
    acts.appendChild(blk);
  }
  const vids = r.isMe ? mergeLocal(r.videos) : r.videos;
  const g = $('#pGrid');
  g.innerHTML = vids.map((v) => cellHtml(v)).join('');
  $('#pEmpty').hidden = vids.length > 0;
  bindCells(g);
  if (r.isMe) {
    $$('.cell', g).forEach((c) => {
      let t;
      c.addEventListener('pointerdown', () => { t = setTimeout(async () => {
        if (!confirm('تمسح الفيديو ده؟')) return;
        try { await api('/api/video/' + c.dataset.id, { method: 'DELETE' }); toast('اتمسح'); openProfile(handle); }
        catch (e) { toast(e.message); }
      }, 650); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => c.addEventListener(ev, () => clearTimeout(t)));
    });
  }
}

async function focusVideo(id) {
  go('feed');
  const i = (S.list || []).findIndex((v) => v.id === id);
  if (i >= 0) {
    while (S.rendered <= i) appendItems(12);
    observe();
    const el = $$('#feed .item')[i];
    if (el) el.scrollIntoView({ block: 'start' });
    return;
  }
  const r = await api('/api/video/' + id);
  if (!r.video) return;
  S.list = [r.video, ...(S.list || []).filter((v) => v.id !== id)];
  S.rendered = 0;
  $('#feed').innerHTML = '';
  appendItems(12);
  observe();
}

/* ---------- upload ---------- */
function openComposer() {
  $('#composer').hidden = false;
  $('#cPick').hidden = false;
  $('#cEdit').hidden = true;
  $('#cFile').value = '';
  $('#cCap').value = '';
  $('#cHint').textContent = 'أقصى حجم ٤٠ ميجا · لحد دقيقتين';
  S.pending = null;
  S.edit = { trim: null, speed: 1, filter: '', overlay: null, sound: null };
  $('#cPanel').hidden = true;
}
function closeComposer() {
  $('#composer').hidden = true;
  const v = $('#cPrev');
  if (v) { v.pause && v.pause(); v.removeAttribute('src'); }
  S.pending = null;
}

async function onPickFile(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  await useFile(file);
}

async function useFile(file) {
  $('#composer').hidden = false;
  const MAX = 40 * 1024 * 1024;
  if (file.size > MAX) {
    $('#cHint').textContent = `الملف ${(file.size / 1048576).toFixed(0)} ميجا وأقصى حاجة ٤٠. جرّب مقطع أقصر.`;
    return;
  }
  $('#cHint').textContent = 'بنجهّز الفيديو…';
  try {
    const meta = await probe(file);
    if (meta.dur > 125) { $('#cHint').textContent = 'المقطع أطول من دقيقتين. قصّره وجرّب تاني.'; return; }
    const poster = await makePoster(file);
    S.pending = { file, poster, ...meta };
    const pv = $('#cPrev');
    pv.src = URL.createObjectURL(file);
    pv.muted = true;
    $('#cDur').textContent = Math.round(meta.dur) + ' ث';
    $('#cPick').hidden = true;
    $('#cEdit').hidden = false;
    $('#cHint').textContent = '';
    S.edit = { trim: [0, Math.round(meta.dur * 10) / 10], speed: 1, filter: '', overlay: null, sound: null };
    applyPreview();
    $('#cPanel').hidden = true;
    $$('#cTools button').forEach((b) => b.classList.remove('on'));
  } catch (err) {
    $('#cHint').textContent = 'مش عارفين نقرا الفيديو ده. جرّب فيديو تاني.';
  }
}

function applyPreview() {
  const v = $('#cPrev');
  if (!v) return;
  v.style.filter = filterCss(S.edit.filter);
  v.playbackRate = S.edit.speed;
  let ov = v.parentElement.querySelector('.ovlPrev');
  if (S.edit.overlay && S.edit.overlay.text) {
    if (!ov) { ov = document.createElement('div'); v.parentElement.appendChild(ov); }
    ov.className = 'ovlPrev ' + S.edit.overlay.pos;
    ov.style.color = S.edit.overlay.color;
    ov.textContent = S.edit.overlay.text;
  } else if (ov) ov.remove();
}

function openTool(tool) {
  const panel = $('#cPanel');
  $$('#cTools button').forEach((b) => b.classList.toggle('on', b.dataset.tool === tool));
  if (panel.dataset.tool === tool && !panel.hidden) { panel.hidden = true; panel.dataset.tool = ''; return; }
  panel.dataset.tool = tool;
  panel.hidden = false;
  const dur = (S.pending && S.pending.dur) || 0;
  const v = $('#cPrev');

  if (tool === 'trim') {
    const t = S.edit.trim || [0, dur];
    panel.innerHTML = `
      <label><span>من</span><b id="tStartV">${t[0].toFixed(1)} ث</b></label>
      <input type="range" id="tStart" min="0" max="${dur.toFixed(1)}" step="0.1" value="${t[0]}">
      <label><span>لحد</span><b id="tEndV">${t[1].toFixed(1)} ث</b></label>
      <input type="range" id="tEnd" min="0" max="${dur.toFixed(1)}" step="0.1" value="${t[1]}">`;
    const st = $('#tStart'), en = $('#tEnd');
    const sync = () => {
      let a = Number(st.value), b2 = Number(en.value);
      if (b2 - a < 0.6) { if (st === document.activeElement) { b2 = a + 0.6; en.value = b2; } else { a = b2 - 0.6; st.value = a; } }
      S.edit.trim = [a, b2];
      $('#tStartV').textContent = a.toFixed(1) + ' ث';
      $('#tEndV').textContent = b2.toFixed(1) + ' ث';
      if (v) { v.currentTime = a; v.play().catch(() => {}); }
    };
    st.addEventListener('input', sync); en.addEventListener('input', sync);
    if (v) { v.currentTime = t[0]; v.play().catch(() => {}); }
  }

  if (tool === 'cover') {
    panel.innerHTML = `<label><span>حرّك واختار اللحظة</span><b id="cvV">0.0 ث</b></label>
      <input type="range" id="cvRange" min="0" max="${dur.toFixed(1)}" step="0.1" value="0">
      <button class="primary sm" id="cvTake">خد الغلاف من هنا</button>`;
    const r = $('#cvRange');
    r.addEventListener('input', () => { if (v) v.currentTime = Number(r.value); $('#cvV').textContent = Number(r.value).toFixed(1) + ' ث'; });
    $('#cvTake').addEventListener('click', async () => {
      const blob = await grabFrame(v);
      if (blob) { S.pending.poster = blob; toast('الغلاف اتاخد من اللحظة دي'); }
    });
  }

  if (tool === 'text') {
    const o = S.edit.overlay || { text: '', pos: 'bottom', color: '#ffffff' };
    panel.innerHTML = `<input id="txIn" placeholder="اكتب النص اللي على الفيديو" value="${escapeHtml(o.text)}" maxlength="90"
        style="background:#0a0a12;border:1px solid var(--line);border-radius:12px;padding:11px;outline:none">
      <div class="chips" id="txPos">
        <button data-pos="top" class="${o.pos === 'top' ? 'on' : ''}">فوق</button>
        <button data-pos="mid" class="${o.pos === 'mid' ? 'on' : ''}">وسط</button>
        <button data-pos="bottom" class="${o.pos === 'bottom' ? 'on' : ''}">تحت</button>
      </div>
      <div class="chips" id="txColor">
        ${['#ffffff', '#ffd166', '#21d4a0', '#ff5c7a', '#7c5cff'].map((c) => `<button data-c="${c}" style="background:${c};width:34px;height:30px;border-radius:9px" class="${o.color === c ? 'on' : ''}"></button>`).join('')}
      </div>`;
    const inp = $('#txIn');
    const upd = () => {
      S.edit.overlay = { text: inp.value.trim(), pos: S.edit.overlay ? S.edit.overlay.pos : 'bottom', color: S.edit.overlay ? S.edit.overlay.color : '#ffffff' };
      applyPreview();
    };
    inp.addEventListener('input', upd);
    $('#txPos').addEventListener('click', (e) => {
      const b2 = e.target.closest('button'); if (!b2) return;
      $$('#txPos button').forEach((x) => x.classList.toggle('on', x === b2));
      S.edit.overlay = { text: inp.value.trim(), pos: b2.dataset.pos, color: S.edit.overlay ? S.edit.overlay.color : '#ffffff' };
      applyPreview();
    });
    $('#txColor').addEventListener('click', (e) => {
      const b2 = e.target.closest('button'); if (!b2) return;
      $$('#txColor button').forEach((x) => x.classList.toggle('on', x === b2));
      S.edit.overlay = { text: inp.value.trim(), pos: S.edit.overlay ? S.edit.overlay.pos : 'bottom', color: b2.dataset.c };
      applyPreview();
    });
  }

  if (tool === 'speed') {
    panel.innerHTML = `<div class="chips" id="spChips">
      ${[0.5, 1, 1.5, 2].map((x) => `<button data-sp="${x}" class="${S.edit.speed === x ? 'on' : ''}">${x}x</button>`).join('')}
    </div>`;
    $('#spChips').addEventListener('click', (e) => {
      const b2 = e.target.closest('button'); if (!b2) return;
      S.edit.speed = Number(b2.dataset.sp);
      $$('#spChips button').forEach((x) => x.classList.toggle('on', x === b2));
      applyPreview();
    });
  }

  if (tool === 'filter') {
    panel.innerHTML = `<div class="chips" id="flChips">
      ${FILTERS.map((f) => `<button data-f="${f.id}" class="${S.edit.filter === f.id ? 'on' : ''}">${f.name}</button>`).join('')}
    </div>`;
    $('#flChips').addEventListener('click', (e) => {
      const b2 = e.target.closest('button'); if (!b2) return;
      S.edit.filter = b2.dataset.f;
      $$('#flChips button').forEach((x) => x.classList.toggle('on', x === b2));
      applyPreview();
    });
  }

  if (tool === 'sound') {
    panel.innerHTML = `<div id="sndList"><p class="empty" style="padding:8px">بتحمّل…</p></div>
      <button class="ghostBtn" id="sndUp" style="border-radius:12px;padding:10px;font-weight:800">ارفع صوت من عندك</button>
      <p class="hint" style="text-align:start">صوتك أو صوت مرخّص بترخيص مفتوح. مفيش موسيقى تجارية.</p>
      <input type="file" id="sndFile" accept="audio/*" hidden>`;
    $('#sndUp').addEventListener('click', () => $('#sndFile').click());
    $('#sndFile').addEventListener('change', uploadSound);
    loadSounds();
  }
}

let SOUNDS = null;
async function loadSounds(force) {
  const box = $('#sndList');
  if (!box) return;
  if (!SOUNDS || force) {
    try { const r = await api('/api/sounds'); SOUNDS = r.items || []; }
    catch (e) { box.innerHTML = '<p class="empty">مش قادرين نحمّل الأصوات.</p>'; return; }
  }
  renderSounds();
}

function renderSounds() {
  const box = $('#sndList');
  if (!box) return;
  const cur = S.edit.sound ? S.edit.sound.id : '';
  box.innerHTML = `<div class="sndRow" data-id=""><span class="t">بدون صوت</span>${cur ? '' : '<span class="u">مختار</span>'}</div>` +
    (SOUNDS || []).map((s2) => `<div class="sndRow" data-id="${s2.id}"><span class="t">${escapeHtml(s2.title)}</span><span class="u">${s2.id === cur ? 'مختار' : (s2.uses || 0) + ' فيديو'}</span></div>`).join('');
  $$('#sndList .sndRow').forEach((row) => row.addEventListener('click', () => {
    const id = row.dataset.id;
    S.edit.sound = id ? ((SOUNDS || []).find((x) => x.id === id) || null) : null;
    renderSounds();
    toast(id ? 'الصوت هيتحط على الفيديو' : 'من غير صوت');
  }));
}

async function uploadSound(e) {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  if (f.size > 8 * 1024 * 1024) return toast('أقصى حجم للصوت ٨ ميجا');
  const title = (window.prompt('اسم الصوت؟', f.name.replace(/\.[^.]+$/, '')) || 'صوت').slice(0, 60);
  try {
    const init = await api('/api/sound/init', { method: 'POST', body: JSON.stringify({ size: f.size, title }) });
    await put('/api/sound/' + init.id + '/file', f, f.type || 'audio/mpeg');
    const snd = { id: init.id, title, uses: 0 };
    SOUNDS = [snd, ...(SOUNDS || []).filter((x) => x.id !== init.id)];
    S.edit.sound = snd;
    renderSounds();
    toast('الصوت اترفع واتحط على الفيديو');
  } catch (err) { toast(err.message); }
}

function grabFrame(v) {
  return new Promise((res) => {
    try {
      const w0 = v.videoWidth || 720, h0 = v.videoHeight || 1280;
      const w = Math.min(720, w0);
      const h = Math.round((w * h0) / w0);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(v, 0, 0, w, h);
      c.toBlob((b) => res(b), 'image/jpeg', 0.85);
    } catch (e) { res(null); }
  });
}

function probe(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.src = url;
    v.onloadedmetadata = () => {
      const out = { dur: v.duration || 0, w: v.videoWidth || 0, h: v.videoHeight || 0 };
      URL.revokeObjectURL(url);
      res(out);
    };
    v.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad video')); };
  });
}

async function makePoster(file) {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.src = url; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', '');
  await new Promise((r) => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 2500); });
  try { await v.play(); } catch {}
  await new Promise((r) => setTimeout(r, 150));
  v.pause();
  const w0 = v.videoWidth || 720, h0 = v.videoHeight || 1280;
  const w = Math.min(720, w0);
  const h = Math.round((w * h0) / w0);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(v, 0, 0, w, h);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
  URL.revokeObjectURL(url);
  return blob;
}

function put(url, blob, type, onProgress) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    x.setRequestHeader('Content-Type', type);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? res(JSON.parse(x.responseText || '{}')) : rej(new Error(safeErr(x))));
    x.onerror = () => rej(new Error('الشبكة وقعت، جرّب تاني.'));
    x.send(blob);
  });
}
function safeErr(x) { try { return JSON.parse(x.responseText).error || 'فشل الرفع'; } catch { return 'فشل الرفع'; } }

async function publish() {
  if (!S.pending) return;
  const btn = $('#cGo');
  const prog = $('#cProg');
  btn.disabled = true;
  prog.hidden = false;
  const fill = prog.querySelector('i');
  const label = prog.querySelector('span');
  try {
    const p = S.pending;
    const init = await api('/api/video/init', {
      method: 'POST',
      body: JSON.stringify({ size: p.file.size, d: Math.round(p.dur), w: p.w, h: p.h }),
    });
    label.textContent = '٠٪';
    await put('/api/video/' + init.id + '/file', p.file, p.file.type || 'video/mp4', (f) => {
      fill.style.width = f * 100 + '%';
      label.textContent = Math.round(f * 100) + '٪';
    });
    if (p.poster) await put('/api/video/' + init.id + '/poster', p.poster, 'image/jpeg');
    label.textContent = 'بننشر…';
    let review = 'ok';
    const pubRes = await api('/api/video/' + init.id + '/publish', {
      method: 'POST',
      body: JSON.stringify({
        caption: $('#cCap').value,
        trim: S.edit.trim,
        speed: S.edit.speed,
        filter: S.edit.filter,
        overlay: S.edit.overlay && S.edit.overlay.text ? S.edit.overlay : null,
        soundId: S.edit.sound ? S.edit.sound.id : null,
      }),
    });
    review = pubRes.review || 'ok';
    closeComposer();
    toast(review === 'review' ? 'الفيديو اتنشر وهو تحت المراجعة' : 'الفيديو اتنشر');
    discoverCache = null;
    try {
      const made = await api('/api/profile?h=' + encodeURIComponent(S.me.handle));
      if (made && made.videos && made.videos[0]) {
        const rec = recentMine().filter((v) => v.id !== made.videos[0].id);
        rec.unshift(made.videos[0]);
        save('lz:recent', rec.slice(0, 12));
      }
    } catch (e) {}
    await loadFeed();
    S.view = 'feed';
    go('profile');
  } catch (e) {
    toast(e.message);
  } finally {
    btn.disabled = false;
    prog.hidden = true;
    fill.style.width = '0';
  }
}

/* ---------- recorder ---------- */
const REC = { stream: null, rec: null, chunks: [], t0: 0, timer: null, facing: 'environment', on: false };

function pickMime() {
  const list = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const t of list) {
    try { if (MediaRecorder.isTypeSupported(t)) return t; } catch {}
  }
  return '';
}

async function openRecorder() {
  $('#composer').hidden = true;
  $('#recorder').hidden = false;
  $('#recHint').textContent = 'دوس الدايرة عشان تبدأ';
  $('#recTime').textContent = '٠٠:٠٠';
  await startCam();
}

async function startCam() {
  stopCam();
  const mime = pickMime();
  try {
    REC.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: REC.facing, width: { ideal: 720 }, height: { ideal: 1280 } },
      audio: { echoCancellation: true, noiseSuppression: true },
    });
  } catch (e) {
    $('#recHint').textContent = 'مش قادرين نفتح الكاميرا. لازم تسمح للموقع بالكاميرا من إعدادات المتصفح.';
    return;
  }
  REC.mime = mime;
  const v = $('#recPrev');
  v.srcObject = REC.stream;
  v.play().catch(() => {});
}

function stopCam() {
  if (REC.stream) { REC.stream.getTracks().forEach((t) => t.stop()); REC.stream = null; }
  const v = $('#recPrev');
  if (v) v.srcObject = null;
}

function closeRecorder() {
  if (REC.rec && REC.rec.state === 'recording') REC.rec.stop();
  clearInterval(REC.timer);
  REC.on = false;
  $('#recBtn').classList.remove('on');
  stopCam();
  $('#recorder').hidden = true;
}

async function flipCam() {
  REC.facing = REC.facing === 'environment' ? 'user' : 'environment';
  if (REC.on) return;
  await startCam();
}

function fmtTime(ms) {
  const s = Math.floor(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function toggleRec() {
  if (!REC.stream) { startCam().then(() => setTimeout(toggleRec, 400)); return; }
  if (REC.on) return stopRec();
  REC.chunks = [];
  try {
    REC.rec = new MediaRecorder(REC.stream, REC.mime ? { mimeType: REC.mime, videoBitsPerSecond: 2500000 } : undefined);
  } catch (e) {
    $('#recHint').textContent = 'التسجيل مش مدعوم في المتصفح ده.';
    return;
  }
  REC.rec.ondataavailable = (e) => { if (e.data && e.data.size) REC.chunks.push(e.data); };
  REC.rec.onstop = onRecStopped;
  REC.rec.start(1000);
  REC.on = true;
  REC.t0 = Date.now();
  $('#recBtn').classList.add('on');
  $('#recHint').textContent = 'بتسجل… دوس تاني عشان توقف';
  REC.timer = setInterval(() => {
    const ms = Date.now() - REC.t0;
    $('#recTime').textContent = fmtTime(ms);
    if (ms > 120000) stopRec();
  }, 250);
}

function stopRec() {
  if (!REC.rec || REC.rec.state !== 'recording') return;
  REC.on = false;
  clearInterval(REC.timer);
  $('#recBtn').classList.remove('on');
  $('#recHint').textContent = 'بنجهّز الفيديو…';
  REC.rec.stop();
}

async function onRecStopped() {
  const type = REC.rec && REC.rec.mimeType ? REC.rec.mimeType.split(';')[0] : 'video/webm';
  const blob = new Blob(REC.chunks, { type });
  stopCam();
  $('#recorder').hidden = true;
  if (!blob.size) { toast('التسجيل فاضي، جرّب تاني'); return; }
  const ext = type.includes('mp4') ? 'mp4' : 'webm';
  const file = new File([blob], 'rec.' + ext, { type });
  if (blob.size > 40 * 1024 * 1024) { toast('التسجيل أكبر من ٤٠ ميجا، صوّر مقطع أقصر'); return; }
  await useFile(file);
}

/* ---------- sheets close on backdrop ---------- */
for (const id of ['comments', 'composer']) {
  document.addEventListener('click', (e) => {
    if (e.target.id === id) $(`#${id}`).hidden = true;
  });
}
