// Remembering and retelling: which questions to ask, when they come back, and what to talk about. Touches no screen, so it can be tested alone.
import { S } from './store.js';
import { logs, item, plus, today, asDate } from './plan.js';
const mix = (a, r = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const words = s => String(s || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x => x.length > 3), cut = s => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > 130 ? s.slice(0, 128).trimEnd() + '…' : s; };
const notes = l => [l.answers?.friend, l.answers?.own, l.answers?.feel, l.review].map(x => x?.trim()).filter(Boolean);
export const opinion = l => l.review?.trim() || l.answers?.friend?.trim() || l.answers?.feel?.trim() || l.answers?.own?.trim() || '';
const state = () => S.kv.mind ??= {};

// ---- questions. A choice has one right answer; an open one is said aloud, then checked ----
const lastOf = l => { const s = S.lib.series.find(x => x.id === l.series); return !!s && s.eps.at(-1) === l.lib; }; // a series is asked about once, when it ends
const choice = (q, right, wrong, r) => ({ q, right, all: mix([right, ...mix(wrong, r).slice(0, 2)], r) });
function written(l, r) { return (S.quiz?.[l.k === 'episode' ? (lastOf(l) ? 's:' + l.series : '') : l.lib] || []).map(([q, a, b, c]) => choice(q, a, [b, c], r)); }
function plain(l, r) { // from the title's own details, so they work for new arrivals too
  const i = item(l.lib), out = [], same = Object.values(S.lib.items).filter(x => x.k === l.k && x.id !== l.lib), by = i?.by || ''; if (!i || l.k === 'episode') return out;
  const parts = new Set(by.toLowerCase().split(/, | and | & /)), others = [...new Set(same.map(x => x.by))].filter(b => b && !b.toLowerCase().split(/, | and | & /).some(x => parts.has(x)) && !words(i.t).some(w => words(b).includes(w)));
  if (by && others.length > 1 && !words(by).some(w => words(i.t).includes(w)) && i.t !== by) out.push(choice({ film: 'Who directed it?', album: 'Whose album is it?', podcast: 'Which show was it on?', article: 'Who wrote it?', video: 'Who is it by?' }[l.k] || 'Who made it?', by, others, r));
  if (l.k === 'film' && i.lang && !/,|^Silent|^English/.test(i.lang)) { const ls = [...new Set(same.map(x => x.lang))].filter(x => x && !/,|^Silent/.test(x) && x !== i.lang); if (ls.length > 1) out.push(choice('Which language is it in?', i.lang, ls, r)); }
  if ((l.k === 'film' || l.k === 'album') && i.y) { const now = +today().slice(0, 4), ys = [-17, -11, -6, 6, 11, 17].map(n => i.y + n).filter(y => y <= now && y > 1900), a = mix(ys, r); if (a.length > 1) out.push(choice('When did it come out?', String(i.y), a.map(String), r)); }
  return out;
}
const memory = l => { const n = notes(l); return n.length ? { q: 'What stayed with you? Say it out loud first.', open: [{ h: 'You wrote', t: n[0] }] } : null; };
const idea = l => { const i = item(l.lib); return i?.why ? { q: 'What was it about? Say it in one sentence.', open: [{ h: 'How I described it', t: i.why }, ...(i.matter ? [{ h: 'Why it matters', t: i.matter }] : [])] } : null; };
function own(l, r) { // their own words, among things they wrote about other titles
  const mine = notes(l).find(t => t.length > 11 && !words(l.t).some(w => words(t).includes(w))); if (!mine) return null;
  const rest = [...new Set(logs().filter(x => x.id !== l.id && x.t !== l.t).flatMap(x => notes(x).filter(t => t.length > 11 && !words(x.t).some(w => words(t).includes(w))).slice(0, 1)).map(cut))].filter(t => t !== cut(mine)); return rest.length > 1 ? choice('What did you say about it?', cut(mine), rest, r) : null;
}
export function quiz(l, r) { // three questions on one title, straight after finishing or from your history. null when there isn't enough to ask
  if (!l || l.k === 'book') return null; const q = [...written(l, r), ...plain(l, r)].slice(0, 3); if (q.length < 3) { const o = idea(l); if (o) q.push(o); } return q.length === 3 ? q.map(x => ({ ...x, id: l.id })) : null;
}
function one(l, r) { // the single question a title comes back with. It changes each time
  const o = own(l, r), a = [...written(l, r), o, memory(l), ...plain(l, r)].filter(Boolean); return a.length ? { ...a[(l.quiz?.n || 0) % Math.min(3, a.length)], id: l.id } : null;
}

// ---- coming back: after three weeks, then two months later. A miss returns sooner ----
export const GAP = 21;
export function due(now = today()) {
  return logs().filter(l => l.status === 'done' && l.date && !l.src && l.k !== 'book' && (l.quiz ? l.quiz.due && l.quiz.due <= now : plus(l.date, GAP) <= now && plus(l.date, 120) >= now) && (l.k !== 'episode' || lastOf(l)))
    .map(l => ({ l, s: (l.quiz?.miss ? 4 : 0) + (notes(l).length ? 2 : 0) + (l.rating || 2.5) / 2 })).sort((a, b) => b.s - a.s || (a.l.date < b.l.date ? -1 : a.l.date > b.l.date ? 1 : a.l.id < b.l.id ? -1 : 1)).map(x => x.l);
}
export function back(now = today(), r) { // three titles, of different kinds where possible
  const out = []; for (const fresh of [true, false]) for (const l of due(now)) if (out.length < 3 && !out.some(x => x.id === l.id) && (!fresh || !out.some(x => S.log[x.id].k === l.k))) { const q = one(l, r); if (q) out.push(q); }
  return out.length === 3 ? out : null;
}
export function answer(q, ok, again, now = today()) { // saved at once, on the title's own entry
  const l = S.log[q.id]; if (!l) return; const z = l.quiz ??= { ok: 0, of: 0, n: 0, due: null, miss: false }, m = state(); z.of++; m.of = (m.of || 0) + 1; if (ok) { z.ok++; m.ok = (m.ok || 0) + 1; }
  if (again) { z.n++; z.miss = !ok; z.due = !ok ? plus(now, 7) : z.n === 1 ? plus(now, 60) : null; m.last = now; }
  else { z.miss ||= !ok; const d = plus(now, z.miss ? 14 : GAP); if (!z.due || z.miss) z.due = d; } l.updated = new Date().toISOString();
}

// ---- sixty seconds ----
export const PARTS = [{ to: 10, h: 'Hook them', s: 'Start with the strangest thing. Not the title.' }, { to: 45, h: 'Tell it', s: 'Who, what they want, what goes wrong. Keep the ending to yourself.' }, { to: 60, h: 'Land it', s: 'Say what you made of it, in one line.' }];
const IDEA = [{ to: 10, h: 'Hook them', s: 'Ask a question it answers.' }, { to: 45, h: 'Explain it', s: 'The main idea, as if to a twelve-year-old. One example.' }, { to: 60, h: 'Land it', s: 'Say whether you believe it.' }], SOUND = [{ to: 10, h: 'Hook them', s: 'Say where you\'d play it.' }, { to: 45, h: 'Describe it', s: 'The sound, the mood, and the one track to start with.' }, { to: 60, h: 'Land it', s: 'Say who it\'s for, and who it isn\'t for.' }];
export const parts = l => l.k === 'album' ? SOUND : ['video', 'article', 'podcast'].includes(l.k) ? IDEA : PARTS;
const recent = (days, now) => logs().filter(l => l.status === 'done' && l.date && !l.src && l.date > plus(now, -days) && l.date <= now);
export function tell(now = today(), skip = []) { // the next title to practise on: liked, recent, not told yet
  return recent(45, now).filter(l => !l.told && !skip.includes(l.id) && (l.k !== 'episode' || lastOf(l)) && (l.rating || 3) >= 2.5).sort((a, b) => score(b, now) - score(a, now) || (a.id < b.id ? -1 : 1))[0] || null;
}
export function told(l, how, now = today()) { const m = state(); l.told = { n: (l.told?.n || 0) + 1, on: now, how }; l.updated = new Date().toISOString(); m.told = (m.told || 0) + 1; m.lastTold = now; }

// ---- what Today may offer: one at a time, never daily ----
const ago = (d, now) => d ? Math.round((asDate(now) - asDate(d)) / 864e5) : 99;
export function offer(now = today()) {
  const m = S.kv.mind || {}; if (m.later > now || m.last === now || m.lastTold === now) return null;
  if (ago(m.last, now) >= 3) { const b = back(now); if (b) return { kind: 'quiz' }; }
  if (ago(m.lastTold, now) >= 6 && recent(14, now).length >= 4) { const l = tell(now); if (l) return { kind: 'tell', l }; } return null;
}
export const later = (now = today()) => { state().later = plus(now, 3); };

// ---- five to talk about ----
const factOf = l => item(l.lib)?.fact?.trim() || '';
const score = (l, now) => (l.rating || 2.5) * 1.2 + (opinion(l) ? 3 : 0) + (factOf(l) ? 2 : 0) - (l.rating && l.rating < 3 ? 6 : 0) - ago(l.date, now) / 20; // something disliked only fills a gap
export function talk(now = today(), turn = 0) { // best recent titles first: liked, with an opinion and a fact, no more than two of a kind
  let pool = []; for (const d of [30, 60, 120, 400]) { pool = recent(d, now); if (new Set(pool.map(l => l.series || l.id)).size >= 5) break; }
  const seen = new Set(), all = pool.sort((a, b) => score(b, now) - score(a, now) || (a.id < b.id ? -1 : 1)).filter(l => { const k = l.series || l.k + l.t; return !seen.has(k) && seen.add(k); }), lists = [];
  for (let rest = all; rest.length && lists.length < 4;) { const five = [], n = {}; for (const cap of [2, 9]) for (const l of rest) if (five.length < 5 && !five.includes(l) && (n[l.k] || 0) < cap) { five.push(l); n[l.k] = (n[l.k] || 0) + 1; } lists.push(five); rest = rest.filter(l => !five.includes(l)); }
  const list = lists[turn % Math.max(1, lists.length)] || [];
  return { more: lists.length > 1, list: list.map(l => { const i = item(l.lib); return { l, say: opinion(l), story: !l.review?.trim() && !l.answers?.friend?.trim() && !l.answers?.feel?.trim() && ['film', 'series', 'episode', 'book'].includes(l.k), fact: factOf(l), matter: i?.matter || '', claude: !!i?.top }; }) };
}
export const tally = () => ({ ok: S.kv.mind?.ok || 0, of: S.kv.mind?.of || 0, told: S.kv.mind?.told || 0 });
