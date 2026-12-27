import { buildSignals, rankForYou, score } from '../public/rank.js';

const now = Date.now();
const H = 3.6e6;
const V = (id, uid, tags, o = {}) => ({
  id, uid, handle: uid, name: uid, tags, c: now - (o.ageH ?? 1) * H,
  likes: o.likes ?? 0, comments: o.comments ?? 0, views: o.views ?? 10, completes: o.completes ?? 0,
  cap: '', mine: false,
});

const items = [
  V('s1', 'sports', ['رياضة'], { likes: 6, views: 10, completes: 8 }),
  V('s2', 'sports', ['رياضة', 'جيم'], { likes: 2, views: 10 }),
  V('c1', 'cook', ['طبخ'], { likes: 1, views: 10 }),
  V('c2', 'cook', ['طبخ'], { likes: 0, views: 10 }),
  V('g1', 'game', ['جيمنج'], { likes: 3, views: 10 }),
  V('s3', 'other', ['رياضة'], { likes: 1, views: 10 }),
];

let fails = 0;
const ok = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
  if (!cond) fails++;
};

let sig = buildSignals([], []);
let order = rankForYou(items, sig, now).map((v) => v.id);
ok('من غير تاريخ: الفيديو الأقوى تفاعلًا الأول', order[0] === 's1', order.join(','));

const hist = [
  { id: 's1', uid: 'sports', tags: ['رياضة'], pct: 1, done: true, ts: now },
  { id: 's2', uid: 'sports', tags: ['رياضة', 'جيم'], pct: 1, done: true, ts: now },
];
sig = buildSignals(hist, []);
order = rankForYou(items, sig, now).map((v) => v.id);
ok('بعد ما تفرجت على الرياضة: مش هي الأول تاني', order[0] !== 's1' && order[0] !== 's2', order.join(','));
ok('اللي خلصته بيتأخر', order.indexOf('s1') > order.indexOf('c1'), order.join(','));

const hist2 = [{ id: 'c1', uid: 'cook', tags: ['طبخ'], pct: 1, done: true, ts: now }];
const sig2 = buildSignals(hist2, []);
ok('مشاهدة صانع بترفع باقي فيديوهاته', score(items[3], sig2, now) > score(items[3], buildSignals([], []), now));

const sig3 = buildSignals([], ['game']);
ok('المتابَع بياخد دفعة', score(items[4], sig3, now) > score(items[4], buildSignals([], []), now));

const half = buildSignals([{ id: 'x', uid: 'u', tags: ['t'], pct: 0.3, done: false, ts: now }], []);
const full = buildSignals([{ id: 'x', uid: 'u', tags: ['t'], pct: 1, done: true, ts: now }], []);
const probe = { ...V('p', 'u', ['t']) };
ok('اللي كملته بيأثر أكتر من اللي سيبته في النص', score(probe, full, now) > score(probe, half, now));

const many = Array.from({ length: 8 }, (_, i) => V('a' + i, 'one', [], { likes: 9 }));
many.push(V('b1', 'two', []));
const div = rankForYou(many, buildSignals([], []), now).slice(0, 4).map((v) => v.uid);
ok('تنويع: مش أكتر من 3 ورا بعض لنفس الصانع', div.filter((u) => u === 'one').length === 3, div.join(','));

console.log(fails ? `\n${fails} فشل` : '\nكله نجح');
process.exit(fails ? 1 : 0);
