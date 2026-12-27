// Plus — ترتيب «لك»: بيرتب على حسب اللي اتفرجت عليه وكمّلته، مش بس الأحدث.

const HALF_LIFE_H = 72;

export function buildSignals(history, followingIds, interests) {
  const tagW = new Map();
  const authorW = new Map();
  const seen = new Set();
  for (const h of history) {
    if (!h || !h.id) continue;
    const pct = Math.max(0, Math.min(1, h.pct || 0));
    if (pct >= 0.35) seen.add(h.id);
    const w = pct * (h.done ? 1.3 : 1);
    if (w <= 0.05) continue;
    for (const t of h.tags || []) tagW.set(t, (tagW.get(t) || 0) + w);
    authorW.set(h.uid, (authorW.get(h.uid) || 0) + w);
  }
  const maxTag = Math.max(1, ...tagW.values());
  const maxAuth = Math.max(1, ...authorW.values());
  const following = new Set(followingIds || []);
  const ints = new Set((interests || []).map((x) => String(x).toLowerCase()));
  return {
    seen: (id) => seen.has(id),
    tag: (t) => (tagW.get(t) || 0) / maxTag,
    author: (u) => (authorW.get(u) || 0) / maxAuth,
    following: (u) => following.has(u),
    interest: (t) => ints.has(String(t).toLowerCase()),
    known: history.length,
  };
}

export function score(v, sig, now) {
  const ageH = Math.max(0, (now - v.c) / 3.6e6);
  const recency = Math.exp(-ageH / HALF_LIFE_H);
  const views = Math.max(1, v.views || 0);
  const likeRate = Math.min(1, (v.likes || 0) / views);
  const compRate = Math.min(1, (v.views ? (v.completes || 0) / views : 0));
  const cmRate = Math.min(1, (v.comments || 0) / views);
  const quality = likeRate * 2.4 + compRate * 2.0 + cmRate * 3.0;
  let s = recency * 1.6 + quality;
  if (sig) {
    const tagAff = (v.tags || []).reduce((m, t) => Math.max(m, sig.tag(t)), 0);
    s += tagAff * 2.6;
    s += sig.author(v.uid) * 1.8;
    if (sig.following(v.uid)) s += 0.9;
    if (sig.interest && (v.tags || []).some((t) => sig.interest(t))) s += 1.5;
    if (sig.seen(v.id)) s -= 5.5;
  }
  if (v.mine) s += 0.15;
  return s;
}

function orderGroup(arr, sig, now) {
  const scored = arr.map((v) => ({ v, s: score(v, sig, now) }));
  scored.sort((a, b) => b.s - a.s);
  const out = [];
  const rest = [];
  const perAuthor = new Map();
  for (const { v } of scored) {
    const c = perAuthor.get(v.uid) || 0;
    if (c >= 3) { rest.push(v); continue; }
    perAuthor.set(v.uid, c + 1);
    out.push(v);
  }
  return out.concat(rest);
}

// الجديد الأول دايمًا، واللي اتفرجت عليه بيرجع بس لما الجديد يخلص.
export function rankForYou(items, sig, now = Date.now()) {
  const fresh = [];
  const seen = [];
  for (const v of items) (sig && sig.seen(v.id) ? seen : fresh).push(v);
  return orderGroup(fresh, sig, now).concat(orderGroup(seen, sig, now));
}

export function rankFollowing(items, followingIds) {
  const f = new Set(followingIds || []);
  return items.filter((v) => f.has(v.uid)).sort((a, b) => b.c - a.c);
}
