import { buildSignals, rankForYou, rankFollowing } from '/rank.js';
import { t, getLang, setLang, applyLang, DOCS } from '/i18n.js';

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
  if (!r.ok) {
    const e = new Error(data.error || t('err.generic'));
    e.code = data.code || '';
    e.status = r.status;
    throw e;
  }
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

const SEAL = "M20.00 0.60 20.51 0.70 21.00 1.01 21.46 1.48 21.88 2.08 22.27 2.75 22.63 3.42 22.96 4.05 23.28 4.56 23.62 4.93 23.99 5.12 24.40 5.14 24.88 4.99 25.42 4.71 26.01 4.33 26.66 3.92 27.33 3.54 28.00 3.23 28.63 3.05 29.21 3.04 29.70 3.20 30.09 3.54 30.36 4.05 30.52 4.69 30.59 5.42 30.59 6.20 30.56 6.96 30.54 7.66 30.56 8.27 30.67 8.76 30.89 9.11 31.24 9.33 31.73 9.44 32.34 9.46 33.04 9.44 33.80 9.41 34.58 9.41 35.31 9.48 35.95 9.64 36.46 9.91 36.80 10.30 36.96 10.79 36.95 11.37 36.77 12.00 36.46 12.67 36.08 13.34 35.67 13.99 35.29 14.58 35.01 15.12 34.86 15.60 34.88 16.01 35.07 16.38 35.44 16.72 35.95 17.04 36.58 17.37 37.25 17.73 37.92 18.12 38.52 18.54 38.99 19.00 39.30 19.49 39.40 20.00 39.30 20.51 38.99 21.00 38.52 21.46 37.92 21.88 37.25 22.27 36.58 22.63 35.95 22.96 35.44 23.28 35.07 23.62 34.88 23.99 34.86 24.40 35.01 24.88 35.29 25.42 35.67 26.01 36.08 26.66 36.46 27.33 36.77 28.00 36.95 28.63 36.96 29.21 36.80 29.70 36.46 30.09 35.95 30.36 35.31 30.52 34.58 30.59 33.80 30.59 33.04 30.56 32.34 30.54 31.73 30.56 31.24 30.67 30.89 30.89 30.67 31.24 30.56 31.73 30.54 32.34 30.56 33.04 30.59 33.80 30.59 34.58 30.52 35.31 30.36 35.95 30.09 36.46 29.70 36.80 29.21 36.96 28.63 36.95 28.00 36.77 27.33 36.46 26.66 36.08 26.01 35.67 25.42 35.29 24.88 35.01 24.40 34.86 23.99 34.88 23.62 35.07 23.28 35.44 22.96 35.95 22.63 36.58 22.27 37.25 21.88 37.92 21.46 38.52 21.00 38.99 20.51 39.30 20.00 39.40 19.49 39.30 19.00 38.99 18.54 38.52 18.12 37.92 17.73 37.25 17.37 36.58 17.04 35.95 16.72 35.44 16.38 35.07 16.01 34.88 15.60 34.86 15.12 35.01 14.58 35.29 13.99 35.67 13.34 36.08 12.67 36.46 12.00 36.77 11.37 36.95 10.79 36.96 10.30 36.80 9.91 36.46 9.64 35.95 9.48 35.31 9.41 34.58 9.41 33.80 9.44 33.04 9.46 32.34 9.44 31.73 9.33 31.24 9.11 30.89 8.76 30.67 8.27 30.56 7.66 30.54 6.96 30.56 6.20 30.59 5.42 30.59 4.69 30.52 4.05 30.36 3.54 30.09 3.20 29.70 3.04 29.21 3.05 28.63 3.23 28.00 3.54 27.33 3.92 26.66 4.33 26.01 4.71 25.42 4.99 24.88 5.14 24.40 5.12 23.99 4.93 23.62 4.56 23.28 4.05 22.96 3.42 22.63 2.75 22.27 2.08 21.88 1.48 21.46 1.01 21.00 0.70 20.51 0.60 20.00 0.70 19.49 1.01 19.00 1.48 18.54 2.08 18.12 2.75 17.73 3.42 17.37 4.05 17.04 4.56 16.72 4.93 16.38 5.12 16.01 5.14 15.60 4.99 15.12 4.71 14.58 4.33 13.99 3.92 13.34 3.54 12.67 3.23 12.00 3.05 11.37 3.04 10.79 3.20 10.30 3.54 9.91 4.05 9.64 4.69 9.48 5.42 9.41 6.20 9.41 6.96 9.44 7.66 9.46 8.27 9.44 8.76 9.33 9.11 9.11 9.33 8.76 9.44 8.27 9.46 7.66 9.44 6.96 9.41 6.20 9.41 5.42 9.48 4.69 9.64 4.05 9.91 3.54 10.30 3.20 10.79 3.04 11.37 3.05 12.00 3.23 12.67 3.54 13.34 3.92 13.99 4.33 14.58 4.71 15.12 4.99 15.60 5.14 16.01 5.12 16.38 4.93 16.72 4.56 17.04 4.05 17.37 3.42 17.73 2.75 18.12 2.08 18.54 1.48 19.00 1.01 19.49 0.70Z";
function badgeHtml(b) {
  if (!b) return '';
  const ttl = b === 'gold' ? 'حساب رسمي' : 'موثّق';
  return `<span class="vBadge vb-${b}" title="${ttl}"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="${SEAL}" fill="currentColor"/><path d="M13.4 20.4l4.7 4.9 9-10.6" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
}
function acctChip(o) {
  if (!o) return '';
  if (o.center) return '<span class="tChip cChip">سنتر</span>';
  if (o.senior) return '<span class="tChip sChip">مدرّس مخضرم</span>';
  if (o.teacher) return '<span class="tChip">مدرّس</span>';
  return '';
}
/* ---------- صورة افتراضية حسب الاسم ---------- */
const NAMES_F = new Set(['مريم','فاطمة','فاطمه','عائشة','عايشه','خديجة','خديجه','سارة','ساره','نورهان','ندى','ندي','هبة','هبه','سلمى','سلمي','ياسمين','رنا','دينا','منى','مني','أميرة','اميرة','شيماء','إيمان','ايمان','هدى','هدي','سعاد','سماح','ريهام','نهى','نهي','رانيا','مروة','مروه','ولاء','إسراء','اسراء','آية','ايه','اية','جنى','جني','حبيبة','حبيبه','ملك','رودينا','مارينا','بسمة','بسمه','أسماء','اسماء','أمل','امل','نادية','ناديه','سها','سارة','مي','مى','لمياء','لبنى','عبير','غادة','غاده','رشا','سمر','هند','حنان','نسرين','شروق','إسراء','نرمين','بثينة','بثينه','زينب','رقية','رقيه','صفاء','وفاء','سناء','دعاء','آلاء','الاء','سلمى','ليلى','ليلي','نجلاء','عزة','عزه','فاتن','سميرة','سميره','نعمة','نعمه','هالة','هاله','صفية','صفيه','آمنة','امنه','جميلة','جميله','كاملة','زهرة','زهره','وردة','ورده','ياسمينا','تسنيم','جويرية','حنين','رغد','شهد','لجين','ريم','دانة','دانه','لمار','جود','جنى','لينا','لين','مايا','نور','نورا','نهال','إنجي','انجي','ماريان','فيرونيا','كريستين','ميرا','ساندى','سندس'])
const NAMES_M = new Set(['محمد','احمد','أحمد','محمود','مصطفى','مصطفي','علي','عمر','يوسف','ابراهيم','إبراهيم','كريم','حسن','حسين','طارق','خالد','سعيد','سيد','عادل','علاء','هشام','شريف','عمرو','أنس','انس','زياد','ياسين','مروان','رامي','نادر','وليد','فادي','مينا','بيشوي','جورج','ماجد','سامح','تامر','صلاح','رأفت','رافت','عبدالله','عبدالرحمن','حمزة','حمزه','اسلام','إسلام','بكر','مؤمن','مومن','ايمن','أيمن','سيف','حاتم','شادي','رائد','مهدي','جواد','ادهم','آدم','ادم','مالك','مازن','سمير','فؤاد','رجب','صابر','شعبان','فرمضان','منصور','معتز','مصعب','نور الدين','ايهاب','إيهاب','اسامه','أسامة','اسامة','خليل','داود','زكي','سامي','سليمان','شوقي','صالح','ضياء','عاطف','عباس','عصام','عماد','فتحي','كمال','لطفي','مجدي','محسن','مختار','مدحت','مراد','مصطفى','منير','نبيل','نصر','نعمان','وجدي','وسام','ياسر','يحيى','يعقوب','يونس','حمدي','راضي','رفعت','رمضان','سعد','سلامة','شعبان','طلعت','عادل','عبد العزيز','عبدالعزيز','عز','علوي','فارس','قاسم','منتصر','مهند','ناجي','هاني','هيثم','وائل','ياسر'])
function defaultSex(name, handle) {
  const first = String(name || '').trim().split(/\s+/)[0] || '';
  const h = String(handle || '').trim();
  const clean1 = first.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const inSet = (set) => [...set].some((n) => n.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه') === clean1);
  if (inSet(NAMES_F)) return 'f';
  if (inSet(NAMES_M)) return 'm';
  if (h) {
    const hl = h.toLowerCase().split(/[._\d]+/)[0];
    if (inSet(NAMES_F) || /^(mariam|maryam|sara|sarah|nour|nora|hoda|mona|dina|rana|salma|yasmin|heba|shaimaa|esraa|aya|malak|jana|habiba|farida|nesma|reem|rowan|mai|may|hania|hanan|amira|eman|omnia|nesreen|shrouk|bosy|basma|aya|nada|neda|ghada|rehab|soha|menna|marwa|nourhan|sherouk|toqa|tasneem|hager|hajar|rokaya|rawan|raghad|shahd|lujain|dana|leena|lena|joud|nada|nour)$/.test(hl)) return 'f';
  }
  const whole = String(name || '').trim();
  if (!/\s/.test(whole) && /[ةه]$/.test(whole)) return 'f';
  if (/^(عبد|ابو|أبو)/.test(first)) return 'm';
  return 'n';
}
function face(name, handle) {
  const s = defaultSex(name, handle);
  const k = s === 'f' ? 'f' : s === 'm' ? 'm' : 'n';
  return `<img class="dFace" src="/av-${k}.jpg" alt="">`;
}

function avBadge(b) { return b ? `<span class="avBadge ab-${b}" title="${b === 'gold' ? 'حساب رسمي' : 'موثّق'}"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="${SEAL}" fill="currentColor"/><path d="M13.4 20.4l4.7 4.9 9-10.6" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>` : ''; }
const ICON = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 10.2 12 3l9 7.2"/><path d="M5.5 9.4V20a1 1 0 0 0 1 1H10v-5.4h4V21h3.5a1 1 0 0 0 1-1V9.4"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.4 16.4 4.1 4.1"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/></svg>',
  inbox: '<svg viewBox="0 0 24 24"><path d="M3.5 12.5 6 5.5h12l2.5 7v6.5h-17z"/><path d="M3.5 12.5h4l1.2 2.2h6.6l1.2-2.2h4"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.2 4.2L19 7"/></svg>',
  thumbsDown: '<svg viewBox="0 0 24 24"><path d="M10.5 3.5h6.8a1.8 1.8 0 0 1 1.8 1.8v6.2a1.8 1.8 0 0 1-1.8 1.8h-1.6l-2.4 5.6a1.4 1.4 0 0 1-2.6-.6v-5h-4a1.8 1.8 0 0 1-1.8-2.1l1-5.9a1.8 1.8 0 0 1 1.8-1.5Z"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.2L5.5 20.5v-16a1 1 0 0 1 1-1Z"/></svg>',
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
  saved: new Set(load('lz:saved', [])),
  rate: load('lz:rate', 1),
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
  applyLang();
  $('#tabbar').innerHTML = `
    <button data-go="feed" class="on" aria-label="${t('nav.home')}">${ICON.home}</button>
    <button data-go="discover" aria-label="${t('nav.discover')}">${ICON.search}</button>
    <button data-go="upload" class="plus" aria-label="${t('nav.upload')}">${ICON.plus}</button>
    <button data-go="inbox" aria-label="${t('nav.inbox')}">${ICON.inbox}<span class="badgeDot" id="tabBadge" hidden>0</span></button>
    <button data-go="profile" aria-label="${t('nav.profile')}">${ICON.user}</button>`;
  $('#tabbar').addEventListener('click', onTab);
  $('#feedSeg').addEventListener('click', onFeedTab);
  $('#authSeg').addEventListener('click', onAuthMode);
  $('#aGo').addEventListener('click', doAuth);
  $('#aPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') doAuth(); });
  $('#soundBtn').addEventListener('click', toggleSound);
  $('#speedBtn').textContent = (S.rate === 1 ? '1x' : S.rate + 'x');
  $('#speedBtn').addEventListener('click', () => {
    const order = [1, 1.5, 2];
    const next = order[(order.indexOf(S.rate) + 1) % order.length] || 1;
    setRate(next);
    toast(t('feed.speed') + ' ' + next + 'x');
  });
  $('#cmSend').addEventListener('click', sendComment);
  $('#cmReplyX').addEventListener('click', () => setReply(null));
  $('#cmClose').addEventListener('click', () => { $('#comments').hidden = true; });
  $('#pAvaFile').addEventListener('change', onAvatarPick);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      $$('.item.isFs').forEach((x) => x.classList.remove('isFs'));
      if (screen.orientation && screen.orientation.unlock) { try { screen.orientation.unlock(); } catch {} }
    }
  });
  $('#cClose').addEventListener('click', closeComposer);
  $('#cChoose').addEventListener('click', () => $('#cFile').click());
  $('#cRecord').addEventListener('click', openRecorder);
  $('#recBtn').addEventListener('click', toggleRec);
  $('#recClose').addEventListener('click', closeRecorder);
  $('#recFlip').addEventListener('click', flipCam);
  $('#cFile').addEventListener('change', onPickFile);
  $('#cGo').addEventListener('click', publish);
  $('#cMusic').addEventListener('change', (e) => { $('#cGo').disabled = !e.target.checked; });
  $('#cTools').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) openTool(b.dataset.tool); });
  $('#sndBack').addEventListener('click', () => go('feed'));
  $('#docBack').addEventListener('click', () => go(S.me ? 'profile' : 'feed'));
  const flip = () => setLang(getLang() === 'ar' ? 'en' : 'ar');
  document.addEventListener('click', (e) => {
    if (e.target.closest('#langBtn') || e.target.closest('#langBtn2')) { e.preventDefault(); flip(); }
  });
  document.addEventListener('langchange', () => {
    if (!S.me) return;
    if (S.view === 'feed') renderFeed();
    else if (S.view === 'profile' && S.profileHandle) openProfile(S.profileHandle);
    else if (S.view === 'inbox') loadInbox();
    else if (S.view === 'doc' && S.docOpen) openDoc(S.docOpen);
  });
  $('#admBack').addEventListener('click', () => go('profile'));
  $('#cTerms').addEventListener('click', () => openDoc('terms'));
  document.addEventListener('click', (e) => {
    const d = e.target.closest('[data-doc]');
    if (d) openDoc(d.dataset.doc);
  });
  $('#q').addEventListener('input', onSearchInput);
  $('#srBack').addEventListener('click', () => go('feed'));
  $('#srClear').addEventListener('click', () => {
    $('#q').value = '';
    $('#searchOut').hidden = true;
    $('#gridDiscover').hidden = false;
    $('#tagList').hidden = false;
    $('#srClear').hidden = true;
    renderDiscover();
  });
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
  const lab = document.querySelector('label.fld span[data-i18n="auth.ident"], label.fld span[data-i18n="auth.handle"]');
  if (lab) { lab.setAttribute('data-i18n', S.authMode === 'up' ? 'auth.ident' : 'auth.ident'); lab.textContent = t('auth.ident'); }
  $('#aGo').textContent = S.authMode === 'up' ? t('auth.doSignup') : t('auth.doLogin');
  $('#aPass').autocomplete = S.authMode === 'up' ? 'new-password' : 'current-password';
  $('#aErr').textContent = '';
}
async function doAuth() {
  const ident = $('#aHandle').value.trim();
  const pass = $('#aPass').value;
  const name = $('#aName').value.trim();
  $('#aErr').textContent = '';
  if (!ident || !pass) return ($('#aErr').textContent = t('auth.need'));
  $('#aGo').disabled = true;
  try {
    const isMail = /@/.test(ident);
    const isNum = /^[+0-9][0-9\s-]{6,18}$/.test(ident);
    const body = S.authMode === 'up'
      ? { pass, name, ...(isMail ? { email: ident } : isNum ? { phone: ident } : { handle: ident.toLowerCase() }) }
      : { id: ident, pass };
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
  askInterests();
  refreshBadge();
  refreshSaved();
  clearInterval(S.badgeTimer);
  S.badgeTimer = setInterval(refreshBadge, 45000);
  const qv = new URLSearchParams(location.search).get('v');
  const qu = new URLSearchParams(location.search).get('u');
  if (qu) openProfile(qu.replace(/^@/, ''));
  else if (qv) focusVideo(qv);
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
  $('#vConns').hidden = view !== 'conns';
  $('#tabbar').hidden = view === 'thread' || view === 'conns';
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
  try { S.ads = (await api('/api/ads')).items || []; } catch (e) { S.ads = S.ads || []; }
  S.items = mergeLocal(r.items || []);
  S.following = new Set(r.following || []);
  S.me = r.user || S.me;
  renderFeed();
}

function ranked() {
  const now = Date.now();
  if (S.tab === 'following') return rankFollowing(S.items, S.following);
  const sig = buildSignals(S.history, S.following, S.me && S.me.int);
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
      ? `<div class="big">${t('feed.emptyFollow')}</div><p>${t('feed.emptyFollowSub')}</p><button class="primary" id="msgGo" style="max-width:220px">${t('feed.goForyou')}</button>`
      : `<div class="big">${t('feed.empty')}</div><p>${t('feed.emptySub')}</p><button class="primary" id="msgGo" style="max-width:220px">${t('feed.upload')}</button>`;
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

const TOPICS = ['رياضة', 'طبخ', 'كوميديا', 'جيمنج', 'موسيقى', 'تقنية', 'موضة', 'سفر', 'سيارات', 'حيوانات', 'دراسة', 'أخبار'];
function askInterests() {
  if (!S.me || S.me.intDone) return;
  if (document.querySelector('#intSheet')) return;
  const wrap = document.createElement('div');
  wrap.className = 'sheetWrap';
  wrap.id = 'intSheet';
  wrap.innerHTML = `<div class="sheet">
    <div class="sheetGrip"></div>
    <h2>${t('int.title')}</h2>
    <p class="fine" style="margin:2px 0 12px">${t('int.sub')}</p>
    <div class="intChips">${TOPICS.map((x) => `<button class="tagChip" data-int="${x}">#${x}</button>`).join('')}</div>
    <button class="primary" id="intGo" style="margin-top:14px">${t('int.go')}</button>
    <button class="ghostX" id="intSkip">${t('int.skip')}</button>
  </div>`;
  document.body.appendChild(wrap);
  const picked = new Set();
  wrap.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-int]');
    if (c) {
      const k = c.dataset.int;
      if (picked.has(k)) { picked.delete(k); c.classList.remove('on'); } else { picked.add(k); c.classList.add('on'); }
      return;
    }
    if (e.target.closest('#intSkip')) {
      try { const r = await api('/api/interests', { method: 'POST', body: JSON.stringify({ tags: [] }) }); S.me = r.user || S.me; } catch {}
      wrap.remove();
      return;
    }
    if (e.target.closest('#intGo')) {
      if (!picked.size) { toast(t('int.pickOne')); return; }
      try {
        const r = await api('/api/interests', { method: 'POST', body: JSON.stringify({ tags: [...picked] }) });
        S.me = r.user || S.me;
      } catch (er) { toast(er.message); }
      wrap.remove();
      renderFeed();
      toast(t('int.done'));
    }
  });
}

function appendItems(n) {
  const feed = $('#feed');
  const list = S.list || [];
  const end = Math.min(list.length, S.rendered + n);
  for (let i = S.rendered; i < end; i++) {
    feed.appendChild(itemEl(list[i], i));
    const ads = S.ads || [];
    if (ads.length) {
      const ad = ads[0];
      const every = Math.max(1, Number(ad.every_n) || 5);
      if ((i + 1) % every === 0) feed.appendChild(adEl(ad));
    }
  }
  S.rendered = end;
}

const AD_SEEN = new Set();

function adEl(ad) {
  const el = document.createElement('article');
  el.className = 'item adItem';
  el.dataset.ad = ad.id;
  const bg = ad.img ? `background-image:url('${ad.img}')` : `background:${ad.color || '#FF0004'}`;
  el.innerHTML = `
    <div class="adBg" style="${bg}"></div>
    <div class="adShade"></div>
    <div class="adCard">
      <span class="adTag">إعلان</span>
      <h3>${escapeHtml(ad.title || '')}</h3>
      ${ad.body ? `<p>${escapeHtml(ad.body)}</p>` : ''}
      <button class="adCta" data-ad-go="${ad.id}" style="background:${ad.color || '#FF0004'}">${escapeHtml(ad.cta || 'اعرف أكتر')}</button>
    </div>
    <button class="adClose" data-ad-close="${ad.id}" aria-label="قفل الإعلان">✕</button>`;
  if (!AD_SEEN.has(ad.id)) {
    AD_SEEN.add(ad.id);
    api('/api/ads/track', { method: 'POST', body: JSON.stringify({ id: ad.id, kind: 'imp' }) }).catch(() => {});
  }
  return el;
}

document.addEventListener('click', (e) => {
  const close = e.target.closest && e.target.closest('[data-ad-close]');
  if (close) { const it = close.closest('.adItem'); if (it) it.remove(); return; }
  const go = e.target.closest && e.target.closest('[data-ad-go]');
  if (go) {
    const id = go.dataset.adGo;
    api('/api/ads/track', { method: 'POST', body: JSON.stringify({ id, kind: 'click' }) }).catch(() => {});
    const ad = (S.ads || []).find((x) => x.id === id);
    if (ad && ad.url) window.open(ad.url, '_blank');
    else toast('الإعلان ده ملهوش لينك لسه');
  }
});

function itemEl(v, i) {
  const el = document.createElement('article');
  el.className = 'item';
  el.dataset.id = v.id;
  el.dataset.i = i;
  if (v.w && v.h && v.w > v.h) el.classList.add('wide');
  if (v.duet) el.classList.add('duetItem');
  const tags = (v.tags || []).map((t) => `<button data-tag="${t}">#${t}</button>`).join('');
  const chipList = (v.sl && v.sl.length ? v.sl : (v.tags || []).slice(0, 2)).slice(0, 5);
  const landscape = !!(v.w && v.h && v.w > v.h);
  const chips = chipList.map((q) => `<button class="chipSearch" data-search="${escapeHtml(q)}"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.4 16.4 4.1 4.1"/></svg>${t('feed.searchChip')} ${escapeHtml(q)}</button>`).join('');
  const photoPost = v.type === 'photo' && Array.isArray(v.imgs) && v.imgs.length;
  if (photoPost) el.classList.add('photoItem');
  const carousel = photoPost ? `<div class="pCar" data-n="${v.imgs.length}">
      <div class="pTrack">${v.imgs.map((im, k) => `<img class="pImg" src="/pimg/${v.id}/${k}" alt="" ${k ? 'loading="lazy"' : ''} decoding="async" data-hide-on-error>`).join('')}</div>
      ${v.imgs.length > 1 ? `<span class="pCount">1/${v.imgs.length}</span><span class="pDots">${v.imgs.map((x, k) => `<i class="${k ? '' : 'on'}"></i>`).join('')}</span>` : ''}
    </div>` : `<div class="poster" style="background-image:url('/poster/${v.id}')"></div>`;
  el.innerHTML = `
    ${carousel}
    ${v.duet ? `<div class="duetTop"><video playsinline muted loop preload="auto" src="/media/${v.duet.id}"></video><span class="duetBy">${v.duet.kind === 'stitch' ? t('duet.stitchTag') : t('duet.tag')} @${escapeHtml(v.duet.handle || '')}</span></div>` : ''}
    <div class="shade"></div>
    <div class="rail">
      <button class="act like${v.liked ? ' liked' : ''}" data-act="like" aria-label="إعجاب">
        ${ICON.heart}<span>${fmt(v.likes)}</span></button>
      <button class="act" data-act="cmt" aria-label="تعليقات">
        ${ICON.cmt}<span>${fmt(v.comments)}</span></button>
      <button class="act save${S.saved.has(v.id) ? ' saved' : ''}" data-act="save" aria-label="${t('feed.save')}">
        ${ICON.bookmark}<span>${fmt(v.saves || 0)}</span></button>
      <button class="act" data-act="share" aria-label="مشاركة">
        ${ICON.share}<span>${t('feed.share')}</span></button>
      <button class="act" data-act="more" aria-label="المزيد">
        <svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" fill="#fff" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="#fff" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="#fff" stroke="none"/></svg></button>
    </div>
    ${chips ? `<div class="chips">${chips}</div>` : ''}
    ${landscape ? `<button class="fsBtn" data-act="fs" aria-label="${t('feed.fullscreen')}">
      <svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 15v5h-5M20 9V4h-5M4 15v5h5"/></svg><span>${t('feed.fullscreen')}</span></button>` : ''}
    <div class="meta">
      <a class="who" data-act="prof"><i class="av avWrap" style="${avStyle(v.handle)}">${v.av ? `<img class="cmFace" src="${v.av}" alt="">` : face(v.name, v.handle)}${avBadge(v.ab)}</i><span dir="ltr">@${escapeHtml(v.handle)}</span>${badgeHtml(v.ab)}${acctChip({ teacher: v.tch, center: v.ctr, senior: v.sr })}${photoPost ? `<span class="pTag"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4.5 17 5-4.5 4 3.5 3-2.5 3 3"/></svg>صورة</span>` : ''}</a>
      ${v.beta || v.tn ? `<div class="tagsRow">${v.beta ? `<span class="betaTag">Beta</span>` : ''}${v.tn ? `<span class="teachTag">${escapeHtml(v.tn)}</span>` : ''}</div>` : ''}
      <p class="cap">${escapeHtml(v.cap)}</p>
      ${tags ? `<div class="tags">${tags}</div>` : ''}
    </div>
    ${v.overlay && v.overlay.text ? `<div class="ovl ${v.overlay.pos || 'bottom'}" style="color:${v.overlay.color || '#fff'}">${escapeHtml(v.overlay.text)}</div>` : ''}
    ${v.sound ? `<div class="sndTag" data-snd="${v.sound.id}">♪ ${escapeHtml(v.sound.title || 'صوت')}</div>` : ''}
    <div class="bar"><i></i></div>`;

  if (!v.mine && !v.followed) {
    const b = document.createElement('button');
    b.className = 'followChip';
    b.textContent = t('feed.follow');
    b.style.cssText = 'margin-top:8px;background:var(--grad);color:#06060a;font-weight:800;font-size:12.5px;padding:5px 12px;border-radius:20px';
    b.addEventListener('click', (ev) => { ev.stopPropagation(); toggleFollow(v, el, b); });
    el.querySelector('.meta').appendChild(b);
  }

  el.addEventListener('click', (e) => onItemClick(e, v, el));
  return el;
}

document.addEventListener('scroll', (e) => {
  const tr = e.target;
  if (!tr || !tr.classList || !tr.classList.contains('pTrack')) return;
  const car = tr.parentElement;
  if (!car || !car.classList.contains('pCar')) return;
  const n = Number(car.dataset.n || 1);
  const w = tr.clientWidth || 1;
  const i = Math.min(n - 1, Math.max(0, Math.round(Math.abs(tr.scrollLeft) / w)));
  const c = car.querySelector('.pCount');
  if (c) c.textContent = (i + 1) + '/' + n;
  car.querySelectorAll('.pDots i').forEach((d, k) => d.classList.toggle('on', k === i));
}, true);

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// بدل onerror="" اللي جوه الـ HTML (الـ CSP بيمنعه): نستخبّي أي صورة باظت
document.addEventListener('error', (e) => {
  const t = e.target;
  if (t && t.tagName === 'IMG' && t.hasAttribute('data-hide-on-error')) t.style.display = 'none';
}, true);

let lastTap = 0, lastTapX = 0, lastTapY = 0;
function onItemClick(e, v, el) {
  const act = e.target.closest('[data-act]');
  const tag = e.target.closest('[data-tag]');
  if (tag) { openTag(tag.dataset.tag); return; }
  const snd = e.target.closest('[data-snd]');
  if (snd) { openSound(snd.dataset.snd); return; }
  const chip = e.target.closest('[data-search]');
  if (chip) { openSearch(chip.dataset.search); return; }
  if (e.target.closest('[data-act="fs"]')) { toggleFullscreen(el); return; }
  if (e.target.closest('.bar')) { seekFromEvent(el, e); return; }
  if (act) {
    const a = act.dataset.act;
    if (a === 'like') return toggleLike(v, el);
    if (a === 'cmt') return openComments(v);
    if (a === 'save') return toggleSave(v, el);
    if (a === 'share') return share(v);
    if (a === 'more') return moreMenu(v);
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
  if (vid) togglePlay(el, vid);
}

function openSearch(q) {
  go('discover');
  $('#q').value = q;
  runSearch(q);
}

async function toggleFullscreen(el) {
  const vid = el.querySelector('video');
  try {
    if (document.fullscreenElement) { await document.exitFullscreen(); return; }
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' });
      const item = (S.items || []).find((x) => x.id === el.dataset.id);
      if (item && item.w && item.h && item.w > item.h && screen.orientation && screen.orientation.lock) {
        try { await screen.orientation.lock('landscape'); } catch {}
      }
      el.classList.add('isFs');
      return;
    }
    if (vid && vid.webkitEnterFullscreen) { vid.webkitEnterFullscreen(); return; }
  } catch (e) {}
  toast(t('feed.fsNo'));
}

function togglePlay(el, vid) {
  if (vid.paused) { vid.play().catch(() => {}); el.classList.remove('paused'); }
  else { vid.pause(); el.classList.add('paused'); }
}

function seekFromEvent(el, e) {
  const bar = el.querySelector('.bar');
  const vid = el.querySelector('video');
  if (!bar || !vid) return;
  const r = bar.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  const item = (S.items || []).find((x) => x.id === el.dataset.id);
  const a = item && item.trim ? item.trim[0] : 0;
  const b2 = item && item.trim ? item.trim[1] : 0;
  const span = b2 && b2 > a ? b2 - a : vid.duration || 0;
  if (!span) return;
  vid.currentTime = a + ratio * span;
  const fill = bar.querySelector('i');
  if (fill) fill.style.width = ratio * 100 + '%';
}

function setRate(r) {
  S.rate = r;
  save('lz:rate', r);
  const btn = $('#speedBtn');
  if (btn) btn.textContent = (r === 1 ? '1x' : r + 'x');
  const el = $$('#feed .item')[S.active];
  const vid = el && el.querySelector('video');
  const item = el && (S.items || []).find((x) => x.id === el.dataset.id);
  if (vid) vid.playbackRate = r * ((item && item.speed) || 1);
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

async function refreshSaved() {
  try {
    const r = await api('/api/saved');
    S.saved = new Set(r.ids || []);
    save('lz:saved', [...S.saved]);
  } catch {}
}

async function toggleSave(v, el) {
  const on = !S.saved.has(v.id);
  try {
    const r = await api('/api/save', { method: 'POST', body: JSON.stringify({ id: v.id, on }) });
    if (on) S.saved.add(v.id); else S.saved.delete(v.id);
    save('lz:saved', [...S.saved]);
    v.saves = r.saves;
    const b = el && el.querySelector('[data-act="save"]');
    if (b) {
      b.classList.toggle('saved', on);
      const sp = b.querySelector('span');
      if (sp) sp.textContent = fmt(r.saves);
    }
    toast(on ? t('feed.saved') : t('feed.unsaved'));
  } catch (e) { toast(e.message); }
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
  btn.textContent = v.followed ? t('feed.followed') : t('feed.follow');
  btn.style.background = v.followed ? 'rgba(255,255,255,.16)' : 'var(--grad)';
  btn.style.color = v.followed ? '#fff' : '#06060a';
  v.followed ? S.following.add(v.uid) : S.following.delete(v.uid);
  try {
    await api('/api/follow', { method: 'POST', body: JSON.stringify({ uid: v.uid, on: v.followed }) });
    toast(v.followed ? t('feed.followingNow') + ' @' + v.handle : t('feed.unfollowed'));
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
  if (el.classList.contains('adItem')) return;
  const itemP = (S.items || []).find((x) => x.id === el.dataset.id);
  if (itemP && itemP.type === 'photo') {
    el.classList.add('ready');
    const barP = el.querySelector('.bar i');
    if (barP) barP.style.width = '0%';
    if (itemP.sound) startSound(el, itemP.sound);
    return;
  }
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
      if (S.rate && S.rate !== 1) v.playbackRate = S.rate * (item.speed || 1);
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
      const tv = el.querySelector('.duetTop video');
      if (tv && !tv.paused) {
        if (item && item.duet && item.duet.kind === 'stitch') {
          const dd = tv.duration || 0;
          if (dd > 5 && tv.currentTime < dd - 5) tv.currentTime = dd - 5;
        } else if (Math.abs(tv.currentTime - v.currentTime) > 0.35) {
          tv.currentTime = v.currentTime % (tv.duration || 1e9);
        }
      }
    });
  }
  const item0 = (S.items || []).find((x) => x.id === el.dataset.id);
  v.muted = S.muted || !!(item0 && item0.sound);
  const topV = el.querySelector('.duetTop video');
  if (topV) {
    topV.muted = S.muted;
    topV.play().catch(() => {});
    if (item0 && item0.duet && item0.duet.kind === 'stitch') {
      const dd = topV.duration || 0;
      if (dd > 5) topV.currentTime = dd - 5;
    }
  }
  if (item0 && item0.speed && item0.speed !== 1) v.playbackRate = item0.speed;
  if (item0 && item0.filter) v.style.filter = filterCss(item0.filter);
  if (item0 && item0.sound) startSound(el, item0.sound);
  if (!el.classList.contains('paused')) {
    const p = v.play();
    if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); });
  }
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
  if (el.classList && el.classList.contains('adItem')) return;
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
let cmReply = null;
async function openComments(v) {
  cmVideo = v;
  setReply(null);
  $('#cmTitle').innerHTML = `${t('comments.title')} (${fmt(v.comments)})` + (v.type === 'photo' ? ' <span class="pTag">صورة</span>' : '');
  $('#cmList').innerHTML = `<p class="empty">${t('comments.loading')}</p>`;
  $('#comments').hidden = false;
  const r = await api('/api/comments?id=' + v.id);
  renderComments(r.items || []);
}
function fmtWhen(ms) {
  const d = Date.now() - (Number(ms) || 0);
  const m = Math.floor(d / 60000);
  if (m < 1) return t('comments.now');
  if (m < 60) return m + ' ' + t('when.min');
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' ' + t('when.hour');
  const days = Math.floor(h / 24);
  if (days < 7) return days + ' ' + t('when.day');
  const dt = new Date(Number(ms));
  return dt.getDate() + '/' + (dt.getMonth() + 1);
}
function cmHtml(c) {
  const likes = (c.lk || []).length;
  const dis = (c.dl || []).length;
  const liked = S.me && (c.lk || []).includes(S.me.id);
  const disliked = S.me && (c.dl || []).includes(S.me.id);
  const byOwner = cmVideo && cmVideo.uid && (c.lk || []).includes(cmVideo.uid);
  const face = c.av
    ? `<i class="av avWrap"><img class="cmFace" src="${c.av}" alt="">${avBadge(c.badge)}</i>`
    : `<i class="av avWrap" style="${avStyle(c.handle)}">${face(c.name, c.handle)}${avBadge(c.badge)}</i>`;
  return `<div class="cm" data-cid="${c.id}" data-ch="${escapeHtml(c.handle)}">
      ${face}
      <div class="txt">
        <div class="nm"><span dir="ltr">@${escapeHtml(c.handle)}</span>${badgeHtml(c.badge)}${acctChip(c)}${byOwner ? ` <span class="cmBadge">${ICON.heart}${t('comments.creator')}</span>` : ''}</div>
        ${c.p ? `<div class="repTo">${t('comments.to')} <span dir="ltr">@${escapeHtml(c.ph || '')}</span></div>` : ''}
        <div class="bd">${escapeHtml(c.text)}</div>
        <div class="cmMeta"><span class="when">${fmtWhen(c.c)}</span><button class="cmReply" data-reply="${c.id}">${t('comments.reply')}</button></div>
      </div>
      <div class="cmActs">
        <button class="cmLike${liked ? ' on' : ''}" data-clike="${c.id}" aria-label="${t('comments.like')}">
          ${ICON.heart}<span>${likes || ''}</span></button>
        <button class="cmDis${disliked ? ' on' : ''}" data-cdis="${c.id}" aria-label="${t('comments.dislike')}">
          ${ICON.thumbsDown}<span>${dis || ''}</span></button>
      </div>
    </div>`;
}
function renderComments(items) {
  const list = $('#cmList');
  if (!items.length) { list.innerHTML = `<p class="empty">${t('comments.empty')}</p>`; return; }
  list.innerHTML = items.map(cmHtml).join('');
  list.onclick = async (e) => {
    const like = e.target.closest('[data-clike]');
    const dis = e.target.closest('[data-cdis]');
    if (like || dis) {
      const btn = like || dis;
      const kind = like ? 'like' : 'dislike';
      const cid = btn.dataset.clike || btn.dataset.cdis;
      const on = !btn.classList.contains('on');
      try {
        const r = await api('/api/clike', { method: 'POST', body: JSON.stringify({ id: cmVideo.id, cid, on, kind }) });
        const row = btn.closest('.cm');
        const lb = row.querySelector('[data-clike]');
        const db = row.querySelector('[data-cdis]');
        lb.classList.toggle('on', kind === 'like' ? on : false);
        db.classList.toggle('on', kind === 'dislike' ? on : false);
        lb.querySelector('span').textContent = r.likes || '';
        db.querySelector('span').textContent = r.dislikes || '';
        if (S.me && S.me.id === cmVideo.uid && kind === 'like') {
          const nm = row.querySelector('.nm');
          const badge = nm.querySelector('.cmBadge');
          if (!on && badge) badge.remove();
          if (on && !badge) nm.insertAdjacentHTML('beforeend', ` <span class="cmBadge">${ICON.heart}${t('comments.creator')}</span>`);
        }
      } catch (er) { toast(er.message); }
      return;
    }
    const rep = e.target.closest('[data-reply]');
    if (rep) {
      const row = rep.closest('.cm');
      setReply({ id: rep.dataset.reply, handle: row.dataset.ch });
      $('#cmInput').focus();
    }
  };
}
function setReply(r) {
  cmReply = r;
  const inp = $('#cmInput');
  if (!inp) return;
  const ph = inp.getAttribute('data-i18n-ph');
  inp.placeholder = r ? `${t('comments.to')} @${r.handle}` : (ph ? t(ph) : '');
  const chip = $('#cmReplyChip');
  if (chip) { chip.hidden = !r; if (r) chip.querySelector('b').textContent = '@' + r.handle; }
}
async function sendComment() {
  if (!cmVideo) return;
  const inp = $('#cmInput');
  const text = inp.value.trim();
  if (!text) return;
  inp.value = '';
  try {
    const r = await api('/api/comment', { method: 'POST', body: JSON.stringify({ id: cmVideo.id, text, to: cmReply ? cmReply.id : undefined }) });
    setReply(null);
    cmVideo.comments = r.comments;
    $('#cmTitle').textContent = `${t('comments.title')} (${fmt(r.comments)})`;
    const list = $('#cmList');
    if (list.querySelector('.empty')) list.innerHTML = '';
    list.insertAdjacentHTML('afterbegin', cmHtml(r.comment));
    const el = $$('#feed .item').find((x) => x.dataset.id === cmVideo.id);
    if (el) el.querySelector('[data-act="cmt"] span').textContent = fmt(r.comments);
  } catch (e) { toast(e.message); }
}

/* ---------- more menu ---------- */
function moreMenu(v) {
  const wrap = document.createElement('div');
  wrap.className = 'sheetWrap';
  wrap.innerHTML = `<div class="sheet">
    <div class="sheetGrip"></div>
    <button class="row" data-x="duet"><span class="t1">${t('duet.make')}</span></button>
    <button class="row" data-x="stitch"><span class="t1">${t('duet.stitch')}</span></button>
    <button class="row" data-x="report"><span class="t1" style="color:#FF7B8F">${t('duet.report')}</span></button>
    <button class="ghostX">${t('composer.cancel')}</button>
  </div>`;
  document.body.appendChild(wrap);
  wrap.addEventListener('click', (e) => {
    const b2 = e.target.closest('[data-x]');
    if (e.target === wrap || e.target.classList.contains('ghostX')) { wrap.remove(); return; }
    if (!b2) return;
    wrap.remove();
    if (b2.dataset.x === 'report') reportVideo(v);
    else startDuet(v, b2.dataset.x);
  });
}

function startDuet(v, kind) {
  S.duet = { id: v.id, handle: v.handle, kind };
  openRecorder();
}

/* ---------- report ---------- */
const REPORT_REASONS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];

function reportVideo(v) {
  document.querySelectorAll('#repSheet').forEach((n) => n.remove());
  const wrap = document.createElement('div');
  wrap.id = 'repSheet';
  wrap.className = 'sheetWrap';
  wrap.innerHTML = `<div class="sheet">
    <div class="sheetGrip"></div>
    <div class="t1" style="font-weight:700;margin:6px 0 10px">${t('report.title')}</div>
    <div class="t2" style="color:var(--dim);margin-bottom:8px">${t('report.why')}</div>
    ${REPORT_REASONS.map((k) => `<button class="row" data-why="${t('report.' + k)}" style="width:100%;text-align:start;background:none;border:0;border-bottom:1px solid var(--line);padding:14px 4px;color:var(--fg);font-size:15px">${t('report.' + k)}</button>`).join('')}
    <button id="repCancel" style="width:100%;margin-top:12px;background:var(--card);border:0;border-radius:14px;padding:14px;color:var(--fg);font-size:15px">${t('report.cancel')}</button>
  </div>`;
  document.body.appendChild(wrap);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  wrap.querySelector('#repCancel').addEventListener('click', () => wrap.remove());
  wrap.querySelectorAll('[data-why]').forEach((b) => b.addEventListener('click', async () => {
    const why = b.dataset.why;
    wrap.remove();
    try {
      await api('/api/report', { method: 'POST', body: JSON.stringify({ vid: v.id, reason: why }) });
      toast(t('report.thanks'));
    } catch (e) { toast(e.message); }
  }));
}

/* ---------- صورة الحساب بحجم كبير ---------- */
function openAvatarViewer(src) {
  if (!src) return;
  document.querySelectorAll('.avViewer').forEach((n) => n.remove());
  const w = document.createElement('div');
  w.className = 'avViewer';
  w.innerHTML = `<div class="card"><img src="${src}" alt=""></div>`;
  w.addEventListener('click', () => w.remove());
  document.body.appendChild(w);
}

document.addEventListener('click', (e) => {
  const el = e.target.closest && e.target.closest('.av, #pAvatar');
  if (!el) return;
  const img = el.querySelector('img');
  if (!img || !img.getAttribute('src')) return;
  e.preventDefault();
  e.stopPropagation();
  openAvatarViewer(img.src);
}, true);

/* ---------- الإعدادات ---------- */
async function openSettings() {
  S.view = 'settings';
  ['vFeed', 'vDiscover', 'vProfile', 'vInbox', 'vThread', 'vSound', 'vDoc', 'vAdmin'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  });
  const v = $('#vSettings');
  if (v) v.hidden = false;
  $('#tabbar').hidden = true;
  const body = $('#setBody');
  body.innerHTML = '<p class="empty">بتحمّل…</p>';
  let st = { priv: false, cmt: 'all', dm: 'all', prefs: {}, phone: '', email: '' };
  let blocked = [];
  try { st = await api('/api/settings'); } catch (e) {}
  try { blocked = (await api('/api/blocked')).items || []; } catch (e) {}

  const seg = (name, val, opts) => `<div class="chips" data-seg="${name}">${opts
    .map(([k, label]) => `<button data-val="${k}" class="${val === k ? 'on' : ''}">${label}</button>`)
    .join('')}</div>`;
  const kws = (st.prefs && Array.isArray(st.prefs.keywords)) ? st.prefs.keywords : [];

  body.innerHTML = `
    <h2 class="setH">إدارة الحساب</h2>
    <label class="fld"><span>الاسم</span><input id="setName" value="${escapeHtml(S.me.name || '')}"></label>
    <label class="fld"><span>اسم المستخدم</span><input id="setHandle" dir="ltr" value="${escapeHtml(S.me.handle || '')}"></label>
    <label class="fld"><span>نبذة</span><input id="setBio" value="${escapeHtml(S.me.bio || '')}" placeholder="اكتب حاجة عنك"></label>
    <label class="fld"><span>الرقم أو البريد الإلكتروني</span>
      <input id="setIdent" dir="ltr" placeholder="01xxxxxxxxx أو you@mail.com" value="${st.phone || st.email || ''}"></label>
    <p class="fine" id="setIdentMsg" hidden></p>
    <div class="chips"><button id="setPhoto">تغيير الصورة</button></div>

    <h2 class="setH">الخصوصية</h2>
    <label class="musicGate"><input type="checkbox" id="setPriv" ${st.priv ? 'checked' : ''}><span>حساب خاص</span></label>
    <p class="fine">مين يقدر يعلّق على فيديوهاتك</p>
    ${seg('cmt', st.cmt, [['all', 'الكل'], ['followers', 'المتابعين'], ['off', 'مقفول']])}
    <p class="fine">مين يقدر يبعتلك رسالة</p>
    ${seg('dm', st.dm, [['all', 'الكل'], ['followers', 'المتابعين'], ['off', 'مقفول']])}
    <p class="fine">الحسابات المحظورة (${blocked.length})</p>
    <div class="chips">${blocked.length ? blocked.map((b) => `<button data-unblock="${b.id}">${escapeHtml(b.name || b.handle)} ✕</button>`).join('') : '<span class="fine">مفيش حد محظور</span>'}</div>

    <h2 class="setH">الإشعارات</h2>
    <label class="musicGate"><input type="checkbox" id="setPush" ${st.prefs && st.prefs.push !== false ? 'checked' : ''}><span>إشعارات المتابعين واللايكات والتعليقات</span></label>

    <h2 class="setH">تفضيلات المحتوى</h2>
    <label class="musicGate"><input type="checkbox" id="setAuto" ${st.prefs && st.prefs.autoplay === false ? '' : 'checked'}><span>تشغيل الفيديو لوحده</span></label>

    <h2 class="setH">الكلمات المحظورة</h2>
    <p class="fine">أي تعليق فيه كلمة من دول مش هيظهر على فيديوهاتك.</p>
    <label class="fld"><span>كلمات مفصولة بفاصلة</span><input id="setKw" value="${escapeHtml(kws.join(', '))}" placeholder="مثال: كلمة, كلمة"></label>

    <h2 class="setH">كلمة السر</h2>
    <label class="fld"><span>الباسورد الحالي</span><input id="setPwCur" type="password" autocomplete="current-password"></label>
    <label class="fld"><span>الباسورد الجديد</span><input id="setPwNew" type="password" autocomplete="new-password" placeholder="٦ حروف على الأقل"></label>
    <label class="fld"><span>تأكيد الباسورد الجديد</span><input id="setPwNew2" type="password" autocomplete="new-password"></label>
    <p class="fine" id="setPwMsg" hidden></p>
    <div class="chips"><button id="setPwGo">غيّر الباسورد</button></div>

    <h2 class="setH">بياناتك</h2>
    <div class="chips"><button id="setExport">حمّل بياناتك</button></div>

    <h2 class="setH">الحساب</h2>
    <div class="chips"><button id="setDelete" style="color:var(--like);border-color:var(--like)">حذف الحساب</button></div>
    <p class="fine">حذف الحساب بيشيل فيديوهاتك وبياناتك نهائي. مفيش رجوع بعد التأكيد.</p>
    <p class="fine">تعطيل الحساب مؤقتًا مش متاح على بلس لحد الآن.</p>
    <button id="setLogout" style="width:100%;margin:22px 0 30px;background:var(--card);border:0;border-radius:14px;padding:15px;color:var(--like);font-size:15px">تسجيل الخروج</button>
  `;

  const save = async (patch) => {
    try {
      const r = await api('/api/settings', { method: 'POST', body: JSON.stringify(patch) });
      if (patch.name !== undefined) S.me.name = patch.name;
      if (patch.handle !== undefined) S.me.handle = patch.handle;
      if (patch.bio !== undefined) S.me.bio = patch.bio;
      return r;
    } catch (e) { toast(e.message); return null; }
  };

  $('#setPriv').addEventListener('change', (e) => save({ priv: e.target.checked }));
  $('#setPush').addEventListener('change', (e) => save({ prefs: { ...(st.prefs || {}), push: e.target.checked } }));
  $('#setAuto').addEventListener('change', (e) => save({ prefs: { ...(st.prefs || {}), autoplay: e.target.checked } }));
  $('#setName').addEventListener('change', (e) => save({ name: e.target.value.trim() }));
  $('#setHandle').addEventListener('change', (e) => save({ handle: e.target.value.trim().toLowerCase() }));
  $('#setBio').addEventListener('change', (e) => save({ bio: e.target.value.trim() }));
  $('#setKw').addEventListener('change', async (e) => {
    const words = e.target.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 30);
    const r = await save({ prefs: { ...(st.prefs || {}), keywords: words } });
    if (r) toast('اتحفظت الكلمات');
  });
  body.querySelectorAll('[data-seg]').forEach((box) => {
    box.querySelectorAll('button').forEach((b) => b.addEventListener('click', async () => {
      box.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      await save({ [box.dataset.seg]: b.dataset.val });
    }));
  });
  $('#setIdent').addEventListener('change', async (e) => {
    const v = e.target.value.trim();
    const isMail = /@/.test(v);
    const r = await save(isMail ? { email: v, phone: '' } : { phone: v, email: '' });
    const msg = $('#setIdentMsg');
    if (r) { msg.hidden = false; msg.textContent = v ? 'اتحفظ. تقدر تدخل بيه من دلوقتي.' : 'اتشال.'; }
  });
  $('#setPwGo').addEventListener('click', async () => {
    const cur = $('#setPwCur').value;
    const nx = $('#setPwNew').value;
    const nx2 = $('#setPwNew2').value;
    const msg = $('#setPwMsg');
    msg.hidden = false;
    if (!cur) { msg.textContent = 'اكتب الباسورد الحالي.'; return; }
    if (nx.length < 6) { msg.textContent = 'الباسورد الجديد لازم 6 حروف على الأقل.'; return; }
    if (nx !== nx2) { msg.textContent = 'الباسورد الجديد والتأكيد مش زي بعض.'; return; }
    try {
      await api('/api/password', { method: 'POST', body: JSON.stringify({ current: cur, next: nx }) });
      msg.textContent = 'اتغيّر. باقي الأجهزة اللي داخلة هتفضل داخلة زي ما هي.';
      $('#setPwCur').value = ''; $('#setPwNew').value = ''; $('#setPwNew2').value = '';
    } catch (e) { msg.textContent = e.message; }
  });
  $('#setPhoto').addEventListener('click', () => $('#pAvaFile').click());
  $('#setExport').addEventListener('click', async () => {
    try {
      const d = await api('/api/export');
      const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'plus-data-' + (S.me.handle || 'me') + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { toast(e.message); }
  });
  $('#setDelete').addEventListener('click', async () => {
    if (!window.confirm('تأكيد حذف الحساب نهائي؟')) return;
    try {
      await api('/api/account', { method: 'DELETE' });
      location.reload();
    } catch (e) { toast(e.message); }
  });
  body.querySelectorAll('[data-unblock]').forEach((b) => b.addEventListener('click', async () => {
    try { await api('/api/block', { method: 'POST', body: JSON.stringify({ uid: b.dataset.unblock, on: false }) }); openSettings(); } catch (e) { toast(e.message); }
  }));
  $('#setLogout').addEventListener('click', async () => {
    try { await api('/api/logout', { method: 'POST' }); } catch (e) {}
    location.reload();
  });
}

document.addEventListener('click', (e) => {
  if (e.target && e.target.id === 'openSettings') openSettings();
  if (e.target && e.target.id === 'setBack') { S.view = 'profile'; go('profile'); }
});

/* ---------- admin queue ---------- */
async function openAdmin() {
  S.view = 'admin';
  $('#vFeed').hidden = true; $('#vDiscover').hidden = true; $('#vProfile').hidden = true;
  $('#vInbox').hidden = true; $('#vThread').hidden = true; $('#vSound').hidden = true; $('#vDoc').hidden = true;
  $('#vAdmin').hidden = false; $('#tabbar').hidden = true;
  $('#admList').innerHTML = '<p class="empty">بتحمّل…</p>';
  $$('#admTabs button').forEach((b) => b.classList.toggle('on', b.dataset.at === (S.admTab || 'reports')));
  $$('#admTabs button').forEach((b) => { b.onclick = () => { S.admTab = b.dataset.at; openAdmin(); }; });
  $('#admList').hidden = (S.admTab || 'reports') !== 'reports';
  $('#admUsers').hidden = (S.admTab || 'reports') !== 'users';
  try {
    const r = await api('/api/admin/queue');
    renderAdmin(r.items || []);
    loadBeta();
    if ((S.admTab || 'reports') === 'users') loadAdmUsers();
  } catch (e) { $('#admList').innerHTML = '<p class="empty">' + escapeHtml(e.message) + '</p>'; }
}

async function loadAdmUsers() {
  const el = $('#admUsers');
  el.innerHTML = '<p class="empty">بتحمّل…</p>';
  let items = [];
  try { items = (await api('/api/admin/users')).items || []; } catch (e) { el.innerHTML = '<p class="empty">' + escapeHtml(e.message) + '</p>'; return; }
  if (!items.length) { el.innerHTML = '<p class="empty">مفيش حسابات.</p>'; return; }
  el.innerHTML = `<button class="primary" id="tgImport" style="margin:4px 0 10px">استورد آخر منشورات قناة السنتر (تيليجرام)</button>` + items.map((u) => `
    <div class="row" style="align-items:flex-start">
      <div class="body">
        <div class="t1">${escapeHtml(u.name || u.handle)} ${badgeHtml(u.bm)}${u.center ? '<span class="tChip cChip">سنتر</span>' : u.rank === 'senior' ? '<span class="tChip sChip">مدرّس مخضرم</span>' : u.teacher ? '<span class="tChip">مدرّس</span>' : ''}
          ${u.banned ? '<span class="tChip" style="background:rgba(255,0,4,.16);color:#ff5a5d;border-color:rgba(255,0,4,.5)">محظور</span>' : ''}</div>
        <div class="t2"><span dir="ltr">@${escapeHtml(u.handle)}</span> · ${u.posts} بوست · إنذارات: ${u.warns || 0}${u.warnsTotal ? ' (إجمالي ' + u.warnsTotal + ')' : ''}</div>
        <div class="chips" style="margin-top:8px">
          <button data-uact="warn" data-uid="${u.id}" data-h="${escapeHtml(u.handle)}">إنذار</button>
          ${u.banned ? `<button data-uact="unban" data-uid="${u.id}">فك الحظر</button>` : `<button data-uact="ban" data-uid="${u.id}" data-h="${escapeHtml(u.handle)}" style="border-color:var(--like);color:var(--like)">حظر</button>`}
          ${(u.warns || u.warnsTotal) ? `<button data-uact="clear" data-uid="${u.id}">مسح الإنذارات</button>` : ''}
        </div>
      </div>
    </div>`).join('');
  const tg = $('#tgImport');
  if (tg) tg.addEventListener('click', async () => {
    tg.disabled = true;
    tg.textContent = 'بيستورد…';
    try {
      const r = await api('/api/admin/tg-import', { method: 'POST', body: JSON.stringify({ limit: 2 }) });
      toast('اتنشر ' + (r.made || []).length + ' منشور من القناة');
      openAdmin();
    } catch (e) { toast(e.message); tg.disabled = false; tg.textContent = 'استورد آخر منشورات قناة السنتر (تيليجرام)'; }
  });
  $$('#admUsers [data-uact]').forEach((b) => b.addEventListener('click', async () => {
    const act = b.dataset.uact;
    const reason = 'محتوى مخالف';
    if (act === 'ban' && !confirm('تحظر @' + (b.dataset.h || '') + '؟ مش هيقدر يدخل تاني.')) return;
    b.disabled = true;
    try {
      if (act === 'warn') {
        const w = await api('/api/admin/warn', { method: 'POST', body: JSON.stringify({ uid: b.dataset.uid, reason: reason || 'محتوى مخالف' }) });
        toast('إنذار ' + w.warns + ' من 3' + (w.banned ? ' — اتحظر' : ''));
      } else {
        await api('/api/admin/user', { method: 'POST', body: JSON.stringify({ uid: b.dataset.uid, action: act }) });
        toast(act === 'ban' ? 'اتحظر' : act === 'unban' ? 'اتفك الحظر' : 'الإنذارات اتمسحت');
      }
      loadAdmUsers();
    } catch (e) { toast(e.message); b.disabled = false; }
  }));
}

function renderAdmin(items) {
  const el = $('#admList');
  if (!items.length) { el.innerHTML = `<p class="empty">${t('admin.empty')}</p>`; return; }
  el.innerHTML = items.map((r) => `
    <div class="row" style="align-items:flex-start">
      <div class="body">
        <div class="t1">${r.type === 'auto' ? 'فحص تلقائي' : 'بلاغ من @' + escapeHtml(r.handle || '')} · <span style="color:${r.verdict === 'block' ? 'var(--like)' : 'var(--dim)'}">${r.verdict === 'block' ? 'مخالف' : 'يحتاج مراجعة'}</span>${r.music ? ' · <span style="color:var(--a1)">مراجعة أغنية</span>' : ''}</div>
        <div class="t2">${escapeHtml(r.reason || '')}${r.aiReason ? ' · ' + escapeHtml(r.aiReason) : ''}</div>
        <div class="t2">${r.video ? '«' + escapeHtml((r.video.cap || '').slice(0, 60)) + '» — @' + escapeHtml(r.video.handle || '') : 'الفيديو اتمسح'}</div>
        <div class="chips" style="margin-top:8px">
          <button data-act="del" data-vid="${r.vid}" style="border-color:var(--like);color:var(--like)">${t('admin.delete')}</button>
          <button data-act="keep" data-vid="${r.vid}">${t('admin.keep')}</button>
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

async function loadBeta() {
  const box = $('#admBeta');
  if (!box) return;
  box.innerHTML = `<p class="empty">بتحمّل…</p>`;
  let items = [];
  try { items = (await api('/api/admin/beta')).items || []; } catch { return; }
  if (!items.length) { box.innerHTML = `<p class="empty">مفيش فيديوهات بيتا دلوقتي.</p>`; return; }
  box.innerHTML = `<h3 style="margin:12px 0 6px;font-size:14px">فيديوهات البيتا (${items.length})</h3>
    <p class="hint" style="text-align:start;margin:0 0 8px">علّم على اللي عايز تسيبه، والباقي يتمسح.</p>
    <div id="betaList">${items.map((v) => `<label class="row" style="gap:10px">
      <input type="checkbox" data-keep="${v.id}" style="width:20px;height:20px;accent-color:var(--a1)">
      <div class="body"><div class="t1"><span dir="ltr">@${escapeHtml(v.handle || '')}</span></div><div class="t2">${escapeHtml((v.cap || '').slice(0, 70))}</div></div>
    </label>`).join('')}</div>
    <button class="primary" id="betaPurge" style="margin-top:10px">امسح البيتا ما عدا المعلّم</button>`;
  $('#betaPurge').addEventListener('click', async () => {
    const keep = $$('#betaList [data-keep]').filter((c) => c.checked).map((c) => c.dataset.keep);
    if (!confirm(`هيتمسح ${items.length - keep.length} فيديو، وهتفضل ${keep.length}. متأكد؟`)) return;
    try {
      const r = await api('/api/admin/beta/purge', { method: 'POST', body: JSON.stringify({ keep }) });
      toast(`اتمسح ${r.removed}، فضل ${r.left} فيديو`);
      loadBeta();
    } catch (e) { toast(e.message); }
  });
}

/* ---------- share ---------- */
async function share(v) {
  const url = location.origin + '/v/' + v.id;
  const data = { title: 'Plus', text: v.cap || `فيديو من @${v.handle}`, url };
  if (navigator.share) {
    try { await navigator.share(data); return; } catch { }
  }
  try { await navigator.clipboard.writeText(url); toast(t('feed.linkCopied')); }
  catch { toast(url); }
}


function openDoc(which) {
  const bag = DOCS[getLang()] || DOCS.ar;
  const d = bag[which] || bag.terms;
  S.view = 'doc';
  $('#vFeed').hidden = true; $('#vDiscover').hidden = true; $('#vProfile').hidden = true;
  $('#vInbox').hidden = true; $('#vThread').hidden = true; $('#vSound').hidden = true;
  $('#vDoc').hidden = false;
  $('#tabbar').hidden = true;
  S.docOpen = which;
  $('#docTitle').textContent = d.title;
  $('#docBody').innerHTML = d.body;
  $('#vDoc').scrollTop = 0;
}

/* ---------- inbox: notifications + dms ---------- */
function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return t('inbox.agoNow');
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
  if (!items.length) { el.innerHTML = `<p class="empty">${t('inbox.noNotifs')}</p>`; return; }
  el.innerHTML = items.map((n) => `
    <button class="row" data-uid="${n.from ? n.from.uid : ''}" data-vid="${n.vid || ''}">
      <i class="av" style="${avStyle(n.from ? n.from.handle : '?')}">${face(n.from ? n.from.name : '', n.from ? n.from.handle : '')}</i>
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
  if (!items.length) { el.innerHTML = `<p class="empty">${t('inbox.noDms')}</p>`; return; }
  el.innerHTML = items.map((t) => `
    <button class="row" data-uid="${t.uid}" data-name="${escapeHtml(t.name || t.handle)}">
      <i class="av" style="${avStyle(t.handle)}">${face(t.name, t.handle)}</i>
      <div class="body"><div class="t1">${escapeHtml(t.name || t.handle)} <span style="color:var(--dim2);font-weight:500" dir="ltr">@${escapeHtml(t.handle)}</span></div>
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
    : `<p class="empty">${t('inbox.startChat')}</p>`;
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
let searchT;
function onSearchInput() {
  const q = $('#q').value.trim();
  const clr = $('#srClear');
  if (clr) clr.hidden = !q;
  clearTimeout(searchT);
  if (!q) {
    $('#searchOut').hidden = true;
    $('#gridDiscover').hidden = false;
    $('#tagList').hidden = false;
    renderDiscover();
    return;
  }
  searchT = setTimeout(() => runSearch(q), 320);
}

let sq = { type: 'all', sort: 'rel', date: 'any', who: 'any', lang: 'any', saved: 0 };
const SR_TYPES = [['all', 'sr.all'], ['people', 'sr.people'], ['videos', 'sr.videos'], ['sounds', 'sr.sounds'], ['tags', 'sr.tags'], ['comments', 'sr.comments'], ['places', 'sr.places'], ['filters', 'sr.filters']];

function srSection(title, inner, cls) {
  if (!inner) return '';
  return `<section class="srSec"><h3>${title}</h3><div class="${cls || 'list'}">${inner}</div></section>`;
}

// البحث بيفهم لوحده: @ للحسابات، # للهاشتاج، وغير كده كل حاجة مرتبة بالأهمية.
async function runSearch(raw) {
  let q = String(raw || '').trim();
  if (!q) return;
  let peopleFirst = false;
  if (q.startsWith('@')) { peopleFirst = true; q = q.slice(1).trim(); }
  if (q.startsWith('#')) { openTag(q.slice(1).trim().toLowerCase()); return; }
  if (!q) return;
  $('#searchOut').hidden = false;
  $('#gridDiscover').hidden = true;
  $('#tagList').hidden = true;
  const body = $('#srBody');
  body.innerHTML = `<p class="empty">${t('comments.loading')}</p>`;
  let r;
  try { r = await api('/api/search?' + new URLSearchParams({ q }).toString()); } catch (e) { body.innerHTML = `<p class="empty">${escapeHtml(e.message)}</p>`; return; }
  const ppl = r.people || [], snds = r.sounds || [], vids = r.videos || [], tgs = r.tags || [], cms = r.comments || [], pls = r.places || [], fls = r.filters || [];
  let html = '';
  if (ppl.length) {
    html += srSection(`${t('sr.people')} (${ppl.length})`, ppl.map((u) => `<button class="row" data-h="${escapeHtml(u.handle)}">
        <i class="av avWrap" style="${avStyle(u.handle)}">${u.av ? `<img class="cmFace" src="${u.av}" alt="">` : face(u.name, u.handle)}${avBadge(u.badge)}</i>
        <div class="body"><div class="t1">${escapeHtml(u.name || u.handle)}${badgeHtml(u.badge)}${acctChip(u)}</div><div class="t2"><span dir="ltr">@${escapeHtml(u.handle)}</span></div></div></button>`).join(''));
  }
  if (!peopleFirst) {
    if (tgs.length) {
      html += srSection(`${t('sr.tags')} (${tgs.length})`, tgs.map((x) => `<button class="tagChip" data-tag="${escapeHtml(x.tag)}">#${escapeHtml(x.tag)}<b>${fmt(x.n)}</b></button>`).join(''), 'tagList');
    }
    if (vids.length) {
      html += srSection(`${t('sr.videos')} (${vids.length})`, vids.map((v) => cellHtml(v)).join(''), 'grid');
    }
    if (snds.length) {
      html += srSection(`${t('sr.sounds')} (${snds.length})`, snds.map((x) => `<button class="row" data-snd="${escapeHtml(x.id)}">
          <i class="av" style="${avStyle(x.title)}">♪</i>
          <div class="body"><div class="t1">${escapeHtml(x.title)}</div><div class="t2">${x.uses || 0} ${t('sound.videosUsing')}</div></div></button>`).join(''));
    }
    if (pls.length) {
      html += srSection(`${t('sr.places')} (${pls.length})`, pls.map((x) => `<button class="row" data-place="${escapeHtml(x.place)}">
          <i class="av" style="${avStyle(x.place)}">◉</i>
          <div class="body"><div class="t1">${escapeHtml(x.place)}</div><div class="t2">${x.n} ${t('sr.videos')}</div></div></button>`).join(''));
    }
    if (fls.length) {
      html += srSection(`${t('sr.filters')} (${fls.length})`, fls.map((x) => `<button class="row" data-flt="${escapeHtml(x.name)}">
          <i class="av" style="${avStyle(x.name)}">◐</i>
          <div class="body"><div class="t1">${escapeHtml(x.name)}</div><div class="t2">${x.n} ${t('sr.videos')}</div></div></button>`).join(''));
    }
    if (cms.length) {
      html += srSection(`${t('sr.comments')} (${cms.length})`, cms.map((x) => `<button class="row" data-cmt="${escapeHtml(x.vid)}">
          <i class="av" style="${avStyle(x.handle)}">${face(x.name, x.handle)}</i>
          <div class="body"><div class="t1">${escapeHtml(x.text)}</div><div class="t2"><span dir="ltr">@${escapeHtml(x.handle)}</span></div></div></button>`).join(''));
    }
  }
  if (!html) html = `<p class="empty">${t('discover.none')}</p>`;
  body.innerHTML = html;
  $$('#srBody [data-h]').forEach((b) => b.addEventListener('click', () => openProfile(b.dataset.h)));
  $$('#srBody [data-tag]').forEach((b) => b.addEventListener('click', () => openTag(b.dataset.tag)));
  $$('#srBody [data-snd]').forEach((b) => b.addEventListener('click', () => openSound(b.dataset.snd)));
  $$('#srBody [data-place]').forEach((b) => b.addEventListener('click', () => { $('#q').value = b.dataset.place; runSearch(b.dataset.place); }));
  $$('#srBody [data-flt]').forEach((b) => b.addEventListener('click', () => { $('#q').value = b.dataset.flt; runSearch(b.dataset.flt); }));
  $$('#srBody [data-cmt]').forEach((b) => b.addEventListener('click', () => focusVideo(b.dataset.cmt)));
  bindCells($('#srBody'));
}

async function loadTrending() {
  try {
    const r = await api('/api/trending-searches');
    const items = (r.items || []).filter((x) => x.n > 0).slice(0, 8);
    const row = $('#trendRow');
    if (!row) return;
    row.innerHTML = items.length
      ? `<span class="srLabel">${t('sr.trending')}</span>` + items.map((x) => `<button class="srChip" data-trend="${escapeHtml(x.q)}">${escapeHtml(x.q)}</button>`).join('')
      : '';
    $$('#trendRow [data-trend]').forEach((b) => b.addEventListener('click', () => { $('#q').value = b.dataset.trend; runSearch(b.dataset.trend); }));
  } catch {}
}

function renderDiscover() {
  if (!discoverCache) return;
  loadTrending();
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
  const photo = v.type === 'photo';
  return `<button class="cell" data-id="${v.id}">
    <img src="/poster/${v.id}" alt="" loading="lazy" decoding="async" data-hide-on-error>
    ${photo ? `<span class="pCell">صورة${Array.isArray(v.imgs) && v.imgs.length > 1 ? ' · ' + v.imgs.length : ''}</span>` : ''}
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
async function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(t('profile.photoBig'))); };
    img.src = url;
  });
}

async function onAvatarPick(e) {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const img = await loadImage(f);
    const side = Math.min(img.width, img.height);
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 128, 128);
    const data = c.toDataURL('image/jpeg', 0.82);
    const r = await api('/api/avatar', { method: 'POST', body: JSON.stringify({ data }) });
    S.me = r.user || S.me;
    $('#pAvatar').innerHTML = `<img class="pFace" src="${r.av}" alt="">`;
    toast(t('profile.photoSaved'));
  } catch (err) { toast(err.message || t('profile.photoBig')); }
}


/* ---------- قوائم المتابعة ---------- */
const CN = { h: '', t: 'followers', items: [], counts: { following: 0, followers: 0, friends: 0 }, sort: 'default', manage: false, q: '' };

async function openConns(handle, tab) {
  CN.h = handle;
  CN.t = tab || 'followers';
  CN.q = '';
  CN.sort = 'default';
  CN.manage = false;
  go('conns');
  $('#cnTitle').textContent = '@' + handle;
  $('#cnTitle').setAttribute('dir', 'ltr');
  $('#cnQ').value = '';
  $('#cnSort').textContent = 'الترتيب حسب الافتراضي ▾';
  $('#cnManage').classList.remove('on');
  $$('#cnTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === CN.t));
  $('#cnBack').onclick = () => openProfile(handle);
  $('#cnDots').onclick = () => { CN.manage = !CN.manage; $('#cnManage').classList.toggle('on', CN.manage); renderConns(); };
  $('#cnManage').onclick = () => { CN.manage = !CN.manage; $('#cnManage').classList.toggle('on', CN.manage); renderConns(); };
  $('#cnSort').onclick = () => {
    CN.sort = CN.sort === 'default' ? 'new' : CN.sort === 'new' ? 'pop' : 'default';
    $('#cnSort').textContent = (CN.sort === 'default' ? 'الترتيب حسب الافتراضي' : CN.sort === 'new' ? 'الترتيب حسب الأحدث' : 'الترتيب حسب المتابعين') + ' ▾';
    renderConns();
  };
  $('#cnQ').oninput = (e) => { CN.q = e.target.value.trim().toLowerCase(); renderConns(); };
  $$('#cnTabs button').forEach((b) => { b.onclick = () => openConns(CN.h, b.dataset.t); });
  const list = $('#cnList');
  list.innerHTML = `<p class="empty">${t('comments.loading')}</p>`;
  let r;
  try { r = await api(`/api/conns?h=${encodeURIComponent(handle)}&t=${CN.t}`); }
  catch (e) { list.innerHTML = `<p class="empty">${escapeHtml(e.message)}</p>`; return; }
  CN.items = r.items || [];
  CN.counts = r.counts || CN.counts;
  $('#cnCfollowing').textContent = fmt(CN.counts.following || 0);
  $('#cnCfollowers').textContent = fmt(CN.counts.followers || 0);
  $('#cnCfriends').textContent = fmt(CN.counts.friends || 0);
  renderConns();
}

function cnBtn(u) {
  if (CN.t === 'friends') return `<button class="cnBtn msg" data-act="msg" data-uid="${u.id}">مراسلة</button>`;
  if (CN.manage && (CN.t === 'followers' || CN.t === 'friends')) return `<button class="cnBtn remove" data-act="remove" data-uid="${u.id}">إزالة</button>`;
  if (u.isMe) return '';
  if (u.following) return `<button class="cnBtn on" data-act="unfollow" data-uid="${u.id}">أتابعه</button>`;
  if (CN.t === 'followers' && u.followsMe) return `<button class="cnBtn" data-act="follow" data-uid="${u.id}">رد المتابعة</button>`;
  return `<button class="cnBtn" data-act="follow" data-uid="${u.id}">متابعة</button>`;
}

function renderConns() {
  const list = $('#cnList');
  let items = CN.items.slice();
  if (CN.q) items = items.filter((u) => (u.name || '').toLowerCase().includes(CN.q) || (u.handle || '').toLowerCase().includes(CN.q));
  if (CN.sort === 'new') items.sort((a, b) => (b.c || 0) - (a.c || 0));
  if (CN.sort === 'pop') items.sort((a, b) => (b.fc || 0) - (a.fc || 0));
  if (!items.length) {
    list.innerHTML = `<p class="empty">${CN.q ? 'مفيش نتيجة بالاسم ده' : CN.t === 'friends' ? 'مفيش أصدقاء لسه' : CN.t === 'following' ? 'مش متابع حد لسه' : CN.t === 'suggested' ? 'مفيش اقتراحات دلوقتي' : 'مفيش متابعين لسه'}</p>`;
    return;
  }
  list.innerHTML = items.map((u) => `<div class="row cnRow" data-h="${escapeHtml(u.handle)}">
      <i class="av avWrap" style="${avStyle(u.handle)}">${u.av ? `<img class="cmFace" src="${u.av}" alt="">` : face(u.name, u.handle)}${avBadge(u.badge)}</i>
      <div class="body"><div class="t1">${escapeHtml(u.name || u.handle)}${badgeHtml(u.badge)}${acctChip(u)}</div><div class="t2"><span dir="ltr">@${escapeHtml(u.handle)}</span></div></div>
      ${cnBtn(u)}
      <button class="cnDots2" data-menu="${u.id}" aria-label="المزيد">⋯</button>
    </div>`).join('');
  $$('#cnList .cnRow').forEach((row) => row.addEventListener('click', (ev) => {
    if (ev.target.closest('button')) return;
    openProfile(row.dataset.h);
  }));
  $$('#cnList [data-menu]').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); openCnMenu(b.dataset.menu); }));
  $$('#cnList .cnBtn').forEach((b) => b.addEventListener('click', async (ev) => {
    ev.stopPropagation();
    const uid = b.dataset.uid;
    const act = b.dataset.act;
    if (act === 'msg') {
      const u = CN.items.find((x) => x.id === uid);
      return openThread(uid, u ? (u.name || u.handle) : '');
    }
    b.disabled = true;
    try {
      if (act === 'remove') {
        if (!confirm('تشيله من متابعينك؟')) { b.disabled = false; return; }
        const r = await api('/api/removefollower', { method: 'POST', body: JSON.stringify({ uid }) });
        CN.items = CN.items.filter((x) => x.id !== uid);
        CN.counts.followers = r.followers;
        $('#cnCfollowers').textContent = fmt(r.followers);
        renderConns();
        return;
      }
      const on = act === 'follow';
      await api('/api/follow', { method: 'POST', body: JSON.stringify({ uid, on }) });
      const u = CN.items.find((x) => x.id === uid);
      if (u) u.following = on;
      renderConns();
    } catch (e) { toast(e.message); }
    b.disabled = false;
  }));
}

function openCnMenu(uid) {
  const u = CN.items.find((x) => x.id === uid);
  const m = $('#cnMenu');
  m.innerHTML = `<button data-m="block">حظر @${escapeHtml(u ? u.handle : '')}</button>
    <button data-m="copy">نسخ رابط الحساب</button>
    <button data-m="close">إلغاء</button>`;
  m.hidden = false;
  m.querySelectorAll('button').forEach((b) => b.addEventListener('click', async () => {
    m.hidden = true;
    if (b.dataset.m === 'close') return;
    if (b.dataset.m === 'copy') {
      try { await navigator.clipboard.writeText(location.origin + '/@' + (u ? u.handle : '')); toast('اتنسخ'); } catch { toast('مش قادر أنسخ'); }
      return;
    }
    if (b.dataset.m === 'block') {
      if (!confirm(`تحظر @${u ? u.handle : ''}؟`)) return;
      try {
        await api('/api/block', { method: 'POST', body: JSON.stringify({ uid, on: true }) });
        CN.items = CN.items.filter((x) => x.id !== uid);
        renderConns();
        toast('اتحظر');
      } catch (e) { toast(e.message); }
    }
  }));
}

// رجوع التطبيق (APK): يقفل الشيت المفتوح، وبعدين يرجع للفيد، وبعدها false يعنى اخرج
window.plusBack = function () {
  try {
    const wraps = [...document.querySelectorAll('.sheetWrap')].filter((w) => !w.hidden);
    if (wraps.length) {
      const w = wraps[wraps.length - 1];
      const x = w.querySelector('.cmX, .sheetX, [data-close]');
      if (x) { x.click(); return true; }
      w.hidden = true;
      return true;
    }
    if (S && S.view && S.view !== 'feed') { go('feed'); return true; }
  } catch (e) {}
  return false;
};

async function openProfile(handle) {
  if (!handle) return;
  if (S.view !== 'profile') {
    S.view = 'profile';
    $('#vFeed').hidden = true;
    $('#vDiscover').hidden = true;
    $('#vConns').hidden = true;
    $('#vInbox').hidden = true;
    $('#vThread').hidden = true;
    $('#vSound').hidden = true;
    $('#vDoc').hidden = true;
    $('#vAdmin').hidden = true;
    $('#tabbar').hidden = false;
    $('#vProfile').hidden = false;
    $$('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.go === 'profile'));
  }
  const r = await api('/api/profile?h=' + encodeURIComponent(handle));
  const u = r.user;
  $('#pAvatar').style.cssText = avStyle(u.handle);
  $('#pAvatar').innerHTML = u.av ? `<img class="pFace" src="${u.av}" alt="">` : `<span class="dFaceWrap">${face(u.name, u.handle)}</span>`;
  $('#pName').innerHTML = escapeHtml(u.name || u.handle) + badgeHtml(u.badge) + acctChip(u);
  $('#pAvatar').insertAdjacentHTML('beforeend', avBadge(u.badge));
  $('#pHandle').textContent = '@' + u.handle;
  $('#pHandle').setAttribute('dir', 'ltr');
  $('#pStats').innerHTML = `
    <div><b>${fmt(r.counts.videos)}</b><span>${t('profile.videos')}</span></div>
    <div class="statTap" data-cn="followers"><b>${fmt(r.counts.followers)}</b><span>${t('profile.followers')}</span></div>
    <div class="statTap" data-cn="following"><b>${fmt(r.counts.following)}</b><span>${t('profile.following')}</span></div>
    <div><b>${fmt(r.counts.likes)}</b><span>${t('profile.likes')}</span></div>`;
  $$('#pStats [data-cn]').forEach((el) => el.addEventListener('click', () => openConns(u.handle, el.dataset.cn)));
  const acts = $('#pActions');
  acts.innerHTML = '';
  if (r.isMe) {
    acts.innerHTML = `<button class="primary" id="pNew">${t('profile.upload')}</button><button class="ghostBtn" id="pOut">${t('profile.logout')}</button>
      <button class="ghostBtn" id="pAva">${t('profile.photo')}</button>`;
    $('#pAva').addEventListener('click', () => $('#pAvaFile').click());
    $('#pNew').addEventListener('click', openComposer);
    $('#pOut').addEventListener('click', async () => {
      await api('/api/logout', { method: 'POST' });
      location.reload();
    });
    const del = document.createElement('button');
    del.className = 'ghostBtn';
    del.style.color = '#FF7B8F';
    del.textContent = t('profile.delete');
    del.addEventListener('click', async () => {
      if (!confirm(t('profile.delete1'))) return;
      if (!confirm(t('profile.delete2'))) return;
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
      adm.textContent = t('profile.review');
      adm.addEventListener('click', openAdmin);
      acts.appendChild(adm);
    }
  } else {
    const b = document.createElement('button');
    b.className = r.following ? 'ghostBtn' : 'primary';
    b.textContent = r.following ? t('feed.followed') : t('feed.follow');
    b.addEventListener('click', async () => {
      try {
        await api('/api/follow', { method: 'POST', body: JSON.stringify({ uid: u.id, on: !r.following }) });
        openProfile(handle);
      } catch (e) { toast(e.message); }
    });
    acts.appendChild(b);
    const dm = document.createElement('button');
    dm.className = 'ghostBtn';
    dm.textContent = t('inbox.msg');
    dm.addEventListener('click', () => openThread(u.id, u.name || u.handle));
    acts.appendChild(dm);
    const blk = document.createElement('button');
    blk.className = 'ghostBtn';
    blk.textContent = t('profile.block');
    blk.addEventListener('click', async () => {
      if (!confirm(t('profile.blockAsk') + u.handle + '?')) return;
      try {
        await api('/api/block', { method: 'POST', body: JSON.stringify({ uid: u.id, on: true }) });
        toast(t('profile.blocked')); go('feed'); loadFeed();
      } catch (e) { toast(e.message); }
    });
    acts.appendChild(blk);
  }
  const g = $('#pGrid');
  const renderGrid = (list, deletable, emptyKey) => {
    g.innerHTML = list.map((v) => cellHtml(v)).join('');
    $('#pEmpty').textContent = t(emptyKey || 'profile.empty');
    $('#pEmpty').hidden = list.length > 0;
    bindCells(g);
    if (!deletable) return;
    $$('.cell', g).forEach((c) => {
      let tm;
      c.addEventListener('pointerdown', () => { tm = setTimeout(async () => {
        if (!confirm('تمسح الفيديو ده؟')) return;
        try { await api('/api/video/' + c.dataset.id, { method: 'DELETE' }); toast('اتمسح'); openProfile(handle); }
        catch (e) { toast(e.message); }
      }, 650); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => c.addEventListener(ev, () => clearTimeout(tm)));
    });
  };
  if (r.isMe) {
    let seg = $('#pSeg');
    if (!seg) { seg = document.createElement('div'); seg.id = 'pSeg'; seg.className = 'pSeg'; g.parentNode.insertBefore(seg, g); }
    seg.hidden = false;
    seg.innerHTML = `<button data-pt="vids" class="on">${t('profile.tabVideos')}</button><button data-pt="saved">${t('profile.tabSaved')}</button>`;
    seg.onclick = async (e) => {
      const b = e.target.closest('[data-pt]');
      if (!b) return;
      $$('button', seg).forEach((x) => x.classList.toggle('on', x === b));
      if (b.dataset.pt === 'vids') return renderGrid(mergeLocal(r.videos), true, 'profile.empty');
      try {
        const s2 = await api('/api/saved');
        S.saved = new Set(s2.ids || []);
        save('lz:saved', [...S.saved]);
        renderGrid(s2.items || [], false, 'profile.savedEmpty');
      } catch { renderGrid([], false, 'profile.savedEmpty'); }
    };
    renderGrid(mergeLocal(r.videos), true, 'profile.empty');
  } else {
    const seg = $('#pSeg');
    if (seg) seg.hidden = true;
    renderGrid(r.videos, false, 'profile.empty');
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
  clearComposerNote();
  $('#cMusic').checked = false;
  $('#cGo').disabled = true;
  $('#cPick').hidden = false;
  $('#cEdit').hidden = true;
  $('#cFile').value = '';
  const pi0 = $('#cPrevImg');
  if (pi0) { pi0.hidden = true; pi0.removeAttribute('src'); }
  if ($('#cTitle')) $('#cTitle').textContent = 'فيديو جديد';
  $('#cCap').value = '';
  $('#cHint').textContent = t('composer.hint');
  S.pending = null;
  S.edit = { trim: null, speed: 1, filter: '', overlay: null, sound: null };
  S.duet = null;
  $('#cPanel').hidden = true;
}
function closeComposer() {
  $('#composer').hidden = true;
  const v = $('#cPrev');
  if (v) { v.pause && v.pause(); v.removeAttribute('src'); }
  S.pending = null;
}

async function onPickFile(e) {
  const files = Array.from((e.target.files || []));
  if (!files.length) return;
  const images = files.filter((f) => /^image\//.test(f.type));
  if (images.length === files.length) return usePhotos(images);
  await useFile(files[0]);
}

// ---------- بوست صور ----------
const PHOTO_MAX = 35;
const PHOTO_EDGE = 1440;

function photoBlob(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        const scale = Math.min(1, PHOTO_EDGE / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        cv.toBlob((b) => {
          URL.revokeObjectURL(url);
          if (b) resolve({ blob: b, w, h });
          else reject(new Error('bad image'));
        }, 'image/jpeg', 0.9);
      } catch (err) { URL.revokeObjectURL(url); reject(err); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

async function usePhotos(files) {
  $('#composer').hidden = false;
  if (files.length > PHOTO_MAX) {
    $('#cHint').textContent = 'أقصى عدد صور في البوست ' + PHOTO_MAX + ' صورة.';
    return;
  }
  $('#cHint').textContent = t('composer.uploading');
  try {
    const photos = [];
    for (const f of files) {
      if (f.size > 20 * 1024 * 1024) { $('#cHint').textContent = 'فيه صورة أكبر من ٢٠ ميجا.'; return; }
      const o = await photoBlob(f);
      photos.push({ ...o, url: URL.createObjectURL(o.blob) });
    }
    S.pending = { kind: 'photo', photos };
    const pv = $('#cPrev');
    pv.hidden = true;
    pv.removeAttribute('src');
    const pi = $('#cPrevImg');
    pi.src = photos[0].url;
    pi.hidden = false;
    if ($('#cTitle')) $('#cTitle').textContent = 'بوست صور';
    $('#cDur').textContent = photos.length + ' صور';
    $('#cPick').hidden = true;
    $('#cEdit').hidden = false;
    $('#cHint').textContent = '';
    S.edit = { trim: null, speed: 1, filter: '', overlay: null, sound: null };
    $('#cPanel').hidden = true;
    $$('#cTools button').forEach((b) => b.classList.remove('on'));
  } catch (err) {
    $('#cHint').textContent = 'الصور ما اتقريتش، جرّب صور تانية.';
  }
}

async function useFile(file) {
  $('#composer').hidden = false;
  const MAX = 95 * 1024 * 1024;
  if (file.size > MAX) {
    $('#cHint').textContent = t('composer.tooBig');
    return;
  }
  $('#cHint').textContent = t('composer.uploading');
  try {
    const meta = await probe(file);
    if (meta.dur > 3600) { $('#cHint').textContent = t('composer.tooLong'); return; }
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
    $('#cHint').textContent = t('composer.badFile');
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
      <label><span>${t('tool.from')}</span><b id="tStartV">${t[0].toFixed(1)} ث</b></label>
      <input type="range" id="tStart" min="0" max="${dur.toFixed(1)}" step="0.1" value="${t[0]}">
      <label><span>${t('tool.to')}</span><b id="tEndV">${t[1].toFixed(1)} ث</b></label>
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
    panel.innerHTML = `<label><span>حرّك واختار الكادر</span><b id="cvV">0.0 ث</b></label>
      <input type="range" id="cvRange" min="0" max="${dur.toFixed(1)}" step="0.1" value="0">
      <button class="primary sm" id="cvTake">${t('tool.takeCover')}</button>`;
    const r = $('#cvRange');
    r.addEventListener('input', () => { if (v) v.currentTime = Number(r.value); $('#cvV').textContent = Number(r.value).toFixed(1) + ' ث'; });
    $('#cvTake').addEventListener('click', async () => {
      const blob = await grabFrame(v);
      if (blob) { S.pending.poster = blob; toast(t('tool.coverTaken')); }
    });
  }

  if (tool === 'text') {
    const o = S.edit.overlay || { text: '', pos: 'bottom', color: '#ffffff' };
    panel.innerHTML = `<input id="txIn" placeholder="${t('tool.textPh')}" value="${escapeHtml(o.text)}" maxlength="90"
        style="background:#0a0a12;border:1px solid var(--line);border-radius:12px;padding:11px;outline:none">
      <div class="chips" id="txPos">
        <button data-pos="top" class="${o.pos === 'top' ? 'on' : ''}">${t('tool.top')}</button>
        <button data-pos="mid" class="${o.pos === 'mid' ? 'on' : ''}">${t('tool.mid')}</button>
        <button data-pos="bottom" class="${o.pos === 'bottom' ? 'on' : ''}">${t('tool.bottom')}</button>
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
      <button class="ghostBtn" id="sndUp" style="border-radius:12px;padding:10px;font-weight:800">${t('tool.uploadSound')}</button>
      <p class="hint" style="text-align:start">${t('tool.soundNote')}</p>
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
  box.innerHTML = `<div class="sndRow" data-id=""><span class="t">${t('tool.noSound')}</span>${cur ? '' : '<span class="u">مختار</span>'}</div>` +
    (SOUNDS || []).map((s2) => `<div class="sndRow" data-id="${s2.id}"><span class="t">${escapeHtml(s2.title)}</span><span class="u">${s2.id === cur ? 'مختار' : (s2.uses || 0) + ' فيديو'}</span></div>`).join('');
  $$('#sndList .sndRow').forEach((row) => row.addEventListener('click', () => {
    const id = row.dataset.id;
    S.edit.sound = id ? ((SOUNDS || []).find((x) => x.id === id) || null) : null;
    renderSounds();
    toast(id ? t('tool.soundPicked') : t('tool.soundNone'));
  }));
}

async function uploadSound(e) {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  if (f.size > 8 * 1024 * 1024) return toast(t('tool.soundBig'));
  const title = (window.prompt('اسم الصوت؟', f.name.replace(/\.[^.]+$/, '')) || 'صوت').slice(0, 60);
  try {
    const init = await api('/api/sound/init', { method: 'POST', body: JSON.stringify({ size: f.size, title }) });
    await put('/api/sound/' + init.id + '/file', f, f.type || 'audio/mpeg');
    const snd = { id: init.id, title, uses: 0 };
    SOUNDS = [snd, ...(SOUNDS || []).filter((x) => x.id !== init.id)];
    S.edit.sound = snd;
    renderSounds();
    toast(t('tool.soundUploaded'));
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

function put(url, blob, type, onProgress, headers) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    x.setRequestHeader('Content-Type', type);
    if (headers) for (const k of Object.keys(headers)) x.setRequestHeader(k, headers[k]);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? res(JSON.parse(x.responseText || '{}')) : rej(new Error(safeErr(x))));
    x.onerror = () => rej(new Error(t('err.network')));
    x.send(blob);
  });
}
function showComposerNote(msg) {
  const n = $('#cDaily');
  if (!n) { toast(msg); return; }
  n.textContent = msg;
  n.hidden = false;
  n.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function clearComposerNote() {
  const n = $('#cDaily');
  if (n) { n.hidden = true; n.textContent = ''; }
}

function safeErr(x) { try { return JSON.parse(x.responseText).error || t('err.upload'); } catch { return t('err.upload'); } }


async function publishPhotos(p, btn, fill, label) {
  const init = await api('/api/photo/init', { method: 'POST', body: JSON.stringify({ count: p.photos.length }) });
  let done = 0;
  const total = p.photos.length;
  label.textContent = '٠٪';
  for (let i = 0; i < total; i++) {
    const ph = p.photos[i];
    await put('/api/photo/' + init.id + '/' + i, ph.blob, 'image/jpeg', (f) => {
      const pct = (done + f) / total;
      fill.style.width = pct * 100 + '%';
      label.textContent = Math.round(pct * 100) + '٪';
    }, { 'x-img-w': String(ph.w), 'x-img-h': String(ph.h) });
    done += 1;
    fill.style.width = (done / total) * 100 + '%';
    label.textContent = Math.round((done / total) * 100) + '٪';
  }
  label.textContent = t('composer.publishing');
  const pubRes = await api('/api/photo/' + init.id + '/publish', {
    method: 'POST',
    body: JSON.stringify({
      caption: $('#cCap').value,
      labels: ($('#cLabels') && $('#cLabels').value) || '',
      place: ($('#cPlace') && $('#cPlace').value) || '',
      teacher: ($('#cTeacher') && $('#cTeacher').value) || '',
      soundId: S.edit && S.edit.sound ? S.edit.sound.id : null,
    }),
  });
  const review = pubRes.review || 'ok';
  closeComposer();
  toast(review === 'review' ? t('composer.publishedReview') : t('composer.published'));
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
}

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
    if (p.kind === 'photo') return await publishPhotos(p, btn, fill, label);
    const init = await api('/api/video/init', {
      method: 'POST',
      body: JSON.stringify({ size: p.file.size, d: Math.round(p.dur), w: p.w, h: p.h }),
    });
    label.textContent = '٠٪';
    const size = p.file.size;
    const partSize = init.partSize || 40 * 1024 * 1024;
    if (init.chunked || size > partSize) {
      // رفع مجزّأ: الملف الكبير بيتقسم أجزاء 40 ميجا، كل جزء بيتبعت لوحده
      const count = Math.ceil(size / partSize);
      let done = 0;
      for (let i = 0; i < count; i++) {
        const blob = p.file.slice(i * partSize, Math.min(size, (i + 1) * partSize));
        let ok = false;
        for (let attempt = 0; attempt < 3 && !ok; attempt++) {
          try {
            await put('/api/video/' + init.id + '/part/' + i, blob, 'video/mp4', (f) => {
              const pct = (done + f * blob.size) / size;
              fill.style.width = pct * 100 + '%';
              label.textContent = Math.round(pct * 100) + '٪';
            });
            ok = true;
          } catch (e) {
            if (attempt === 2) throw e;
            await new Promise((r) => setTimeout(r, 1200));
          }
        }
        done += blob.size;
        fill.style.width = (done / size) * 100 + '%';
        label.textContent = Math.round((done / size) * 100) + '٪';
      }
    } else {
      await put('/api/video/' + init.id + '/file', p.file, p.file.type || 'video/mp4', (f) => {
        fill.style.width = f * 100 + '%';
        label.textContent = Math.round(f * 100) + '٪';
      });
    }
    if (p.poster) await put('/api/video/' + init.id + '/poster', p.poster, 'image/jpeg');
    label.textContent = t('composer.publishing');
    let review = 'ok';
    const pubRes = await api('/api/video/' + init.id + '/publish', {
      method: 'POST',
      body: JSON.stringify({
        caption: $('#cCap').value,
        labels: ($('#cLabels') && $('#cLabels').value) || '',
        place: ($('#cPlace') && $('#cPlace').value) || '',
        teacher: ($('#cTeacher') && $('#cTeacher').value) || '',
        trim: S.edit.trim,
        speed: S.edit.speed,
        filter: S.edit.filter,
        overlay: S.edit.overlay && S.edit.overlay.text ? S.edit.overlay : null,
        soundId: S.edit.sound ? S.edit.sound.id : null,
        duetOf: S.duet ? S.duet.id : null,
        duetKind: S.duet ? S.duet.kind : null,
      }),
    });
    review = pubRes.review || 'ok';
    closeComposer();
    toast(review === 'review' ? t('composer.publishedReview') : t('composer.published'));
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
    if (e.code === 'DAILY_LIMIT' || e.code === 'STORAGE') showComposerNote(e.message);
    else toast(e.message);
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
  $('#recHint').textContent = t('rec.hint');
  $('#recTime').textContent = '٠٠:٠٠';
  let banner = $('#recDuet');
  if (S.duet) {
    if (!banner) { banner = document.createElement('div'); banner.id = 'recDuet'; banner.className = 'recDuet'; $('#recorder').appendChild(banner); }
    banner.textContent = (S.duet.kind === 'stitch' ? t('duet.stitchWith') : t('duet.with')) + ' @' + S.duet.handle;
    banner.hidden = false;
  } else if (banner) banner.hidden = true;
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
    $('#recHint').textContent = t('rec.noCam');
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
    $('#recHint').textContent = t('rec.noSupport');
    return;
  }
  REC.rec.ondataavailable = (e) => { if (e.data && e.data.size) REC.chunks.push(e.data); };
  REC.rec.onstop = onRecStopped;
  REC.rec.start(1000);
  REC.on = true;
  REC.t0 = Date.now();
  $('#recBtn').classList.add('on');
  $('#recHint').textContent = t('rec.recording');
  REC.timer = setInterval(() => {
    const ms = Date.now() - REC.t0;
    $('#recTime').textContent = fmtTime(ms);
    if (ms > 600000) stopRec();
  }, 250);
}

function stopRec() {
  if (!REC.rec || REC.rec.state !== 'recording') return;
  REC.on = false;
  clearInterval(REC.timer);
  $('#recBtn').classList.remove('on');
  $('#recHint').textContent = t('rec.preparing');
  REC.rec.stop();
}

async function onRecStopped() {
  const type = REC.rec && REC.rec.mimeType ? REC.rec.mimeType.split(';')[0] : 'video/webm';
  const blob = new Blob(REC.chunks, { type });
  stopCam();
  $('#recorder').hidden = true;
  if (!blob.size) { toast(t('rec.empty')); return; }
  const ext = type.includes('mp4') ? 'mp4' : 'webm';
  const file = new File([blob], 'rec.' + ext, { type });
  if (blob.size > 95 * 1024 * 1024) { toast(t('composer.tooBig')); return; }
  await useFile(file);
}

/* ---------- sheets close on backdrop ---------- */
for (const id of ['comments', 'composer']) {
  document.addEventListener('click', (e) => {
    if (e.target.id === id) $(`#${id}`).hidden = true;
  });
}
