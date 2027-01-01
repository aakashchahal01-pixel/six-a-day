// The recommended library and Read next. Works on S only, touches no screen.
// A library book: { id, g genre, t, by, y, p, c, d level, why, note, tr, warn, tags, e essential, start, life 1-25 }
import { S } from './store.js';
import * as P from './plan.js'; import * as B from './books.js';
export const genres = () => [...new Set((S.bl || []).map(b => b.g))];
export const byId = id => (S.bl || []).find(b => b.id === id);
export const life = () => (S.bl || []).filter(b => b.life).sort((a, b) => a.life - b.life);
export const nope = () => B.cfg().nope ??= {};
export const wishes = () => B.all().filter(b => !B.mine(b)).sort((a, b) => a.created > b.created ? -1 : 1);
export function status(x) { const h = B.owns(x); return h ? B.mine(h) ? h.st : 'want' : nope()[x.id] ? 'nope' : ''; }
export function genre(g) { // the best first, then the other essentials, then the rest. "Not for me" goes last
  const all = S.bl.filter(b => b.g === g), no = nope(), ok = all.filter(b => !no[b.id]);
  return { start: ok.filter(b => b.start), five: ok.filter(b => b.e && !b.start), rest: ok.filter(b => !b.e && !b.start), no: all.filter(b => no[b.id]), n: all.length, known: all.filter(b => { const h = B.owns(b); return h && B.mine(h); }).length };
}
export const find = q => { const k = P.norm(q); return k.length < 2 ? [] : S.bl.filter(b => P.norm(b.t + b.by + b.g + (b.tags || []).join('')).includes(k)).slice(0, 30); };

// ---- Read next ----
export const MOODS = [['any', 'Anything'], ['twist', 'Blow my mind'], ['think', 'Teach me something'], ['feel', 'Make me feel'], ['dark', 'Something dark'], ['short', 'Something short']];
const FICTION = new Set(['World literature', 'Science fiction', 'Horror', 'Mind-bending thrillers', 'Indian literature']), has = (x, ...t) => (x.tags || []).some(k => t.includes(k));
const FIT = { any: () => true, twist: x => x.g === 'Mind-bending thrillers' || has(x, 'Mind-bending', 'Twist', 'Reality', 'Unreliable narrator', 'Consciousness'), think: x => !!x.g && !FICTION.has(x.g) && !!x.lib, feel: x => has(x, 'Love', 'Family', 'Friendship', 'Memoir', 'Emotional', 'Grief', 'Childhood', 'Women'), dark: x => x.g === 'Horror' || has(x, 'Crime', 'Noir', 'Serial killer', 'Dystopia', 'Guilt', 'Apocalypse'), short: x => x.p && x.p <= 220 };
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };
function liked() { // what each genre and tag has earned so far, from ratings and dropped books
  const w = {}; for (const b of B.all()) { const l = P.logs().filter(l => l.book === b.id && l.rating).at(-1), v = l ? l.rating - 3 : b.st === 'dropped' && !b.quiet ? -.8 : null; if (v === null) continue; const x = B.inLibrary(b) || b; for (const k of [x.g, ...(x.tags || [])].filter(Boolean)) (w[k] ??= []).push({ v, b, r: l?.rating }); } return w;
}
const mean = a => a.reduce((s, x) => s + x.v, 0) / (a.length + 1); // one book is only a hint
function reason(x, w, own) {
  const near = {}; for (const k of [x.g, ...(x.tags || [])]) for (const h of w[k] || []) if (h.r >= 4) { const n = near[h.b.id] ??= { ...h, k: [] }; n.k.push(k); }
  const best = Object.values(near).sort((a, b) => b.k.length - a.k.length || b.r - a.r)[0], tags = best?.k.filter(k => k !== x.g).slice(0, 2);
  if (best && tags.length) return `You gave ${best.b.t} ${best.r} stars, and both are tagged ${tags.join(' and ')}.`;
  if (best) return `You gave ${best.b.t} ${best.r} stars, and this is ${x.g} too.`;
  if (x.life) return 'It\'s one of the 25 to read if you only had time for 25.'; if (x.start) return `It's the best place to start with ${x.g}.`; if (x.e) return `It's one of the five essentials in ${x.g}.`;
  if (x.p && x.p <= 220) return `It's short, at ${x.p} pages.`; return own ? 'It\'s already on your shelf, waiting.' : `It's on the ${x.g} list.`;
}
export function next(mood = 'any', turn = 0) { // three books, no two from one genre, yours and new ones mixed
  const w = liked(), fit = FIT[mood] || FIT.any, no = nope(), hard = B.all().some(b => b.d === 'Demanding' && P.logs().some(l => l.book === b.id && l.rating >= 4)), seed = P.today().slice(0, 7) + mood + turn;
  const score = x => (w[x.g] ? mean(w[x.g]) : 0) + (x.tags || []).reduce((s, k) => s + (w[k] ? mean(w[k]) * .8 : 0), 0) + (x.life ? .7 : 0) + (x.start ? .5 : 0) + (x.e ? .5 : 0) - (x.d === 'Demanding' && !hard ? 1.3 : 0) + hash(seed + x.t) * 1.2;
  const rank = a => a.filter(c => fit(c.x)).map(c => ({ ...c, s: score(c.x) })).sort((a, b) => b.s - a.s);
  const over = B.all().filter(b => b.st === 'finished' || b.st === 'dropped'); // read or dropped in one language is over in every language
  const own = rank(B.all().filter(b => b.st === 'unread' && !over.some(o => B.alike(o, b)) && b.m !== 'ask' && b.m !== 'wait').map(b => ({ own: B.mine(b), id: b.id, x: { ...b, ...(B.inLibrary(b) && (({ tags, e, start, life }) => ({ tags, e, start, life }))(B.inLibrary(b))) } })));
  const fresh = rank(S.bl.filter(x => !no[x.id] && !B.owns(x)).map(x => ({ own: false, lib: x.id, x: { ...x, lib: x.id } }))), out = [];
  const take = list => { const c = list.find(c => !out.includes(c) && !out.some(o => o.x.g && o.x.g === c.x.g)) || list.find(c => !out.includes(c)); if (c) out.push(c); };
  const mineOnly = own.filter(c => c.own), others = [...own.filter(c => !c.own), ...fresh].sort((a, b) => b.s - a.s);
  take(mineOnly); take(others); take([...mineOnly, ...others].sort((a, b) => b.s - a.s)); while (out.length < 3 && [...mineOnly, ...others].some(c => !out.includes(c))) take([...others, ...mineOnly]);
  return out.slice(0, 3).map(c => ({ own: c.own, id: c.id, lib: c.lib, x: c.x, why: reason(c.x, w, c.own) }));
}

// ---- where to get it, in India. Links only: the shops don't allow apps to read their prices ----
export function shops(b) {
  const q = encodeURIComponent([b.t.split(/[:(]/)[0].trim(), (b.by || '').split(/,| and /)[0]].filter(Boolean).join(' '));
  return [['Amazon', `https://www.amazon.in/s?k=${q}&i=stripbooks`], ['Flipkart', `https://www.flipkart.com/search?q=${q}%20book`], ['Bookswagon', `https://www.bookswagon.com/search-books/${q}`], ['Crossword', `https://www.crossword.in/search?q=${q}`],
    ...(b.y && b.y <= 1930 ? [['Project Gutenberg', `https://www.gutenberg.org/ebooks/search/?query=${q}`, 'Free']] : [])];
}
