// Planner. Works on S only, touches no screen, so it can be tested alone.
import { S } from './store.js';
export const KINDS = ['film', 'episode', 'video', 'article', 'album', 'podcast'];
export const EAR = new Set(['album', 'podcast']);
export const START = '2027-01-01';
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const asDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const plus = (s, n) => { const d = asDate(s); d.setDate(d.getDate() + n); return iso(d); };
const weekend = s => [0, 6].includes(asDate(s).getDay());
const normed = new Map(), plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/^(the|a|an) /, '').replace(/[^\p{L}\p{N}]+/gu, '');
export const norm = s => { let n = normed.get(s); if (n === undefined) { if (normed.size > 9000) normed.clear(); normed.set(s, n = plain(s)); } return n; };

export const item = id => S.lib.items[id] || S.recs[id];
const kv = () => S.kv;
export function defaults() {
  const k = S.kv;
  k.settings ??= { setup: false, services: ['Netflix', 'Prime Video', 'JioHotstar', 'Apple TV', 'SonyLIV', 'ZEE5', 'MUBI', 'Apple Music'], kinds: [...KINDS] };
  k.taste ??= {}; k.no ??= []; k.skips ??= {}; k.dropped ??= []; k.cursor ??= 0; k.pause ??= null;
}

// ---- what has been seen ----
export const logs = () => Object.values(S.log);
let held = null; // while planning, the history is read once instead of once for every title. Nothing inside may add or remove an entry
const hold = f => { if (held) return f(); const m = new Map(); for (const l of logs()) if (l.lib && !m.has(l.lib)) m.set(l.lib, l); const idx = seen(); held = { m, idx }; try { return f(); } finally { held = null; } };
export const logFor = id => id && (held ? held.m.get(id) : logs().find(l => l.lib === id));
let seenKey = '', seenIdx;
function seen() { // title index, rebuilt when anything relevant changes
  if (held) return held.idx;
  const key = logs().map(l => l.id + l.t + l.k + l.y).join('|') + JSON.stringify(kv().taste);
  if (key === seenKey) return seenIdx;
  const m = new Map(), add = (k, t, y) => { const n = k + norm(t); if (norm(t)) m.set(n, [...(m.get(n) || []), y || 0]); };
  for (const l of logs()) add(l.k, l.t, l.y);
  for (const t of S.lib.taste) if (kv().taste[t.t + '|' + t.k]) add(t.k, t.t, +(/\d{4}/.exec(t.by) || [0])[0]);
  seenKey = key; return seenIdx = m;
}
export function isSeen(i) {
  if (!i) return true;
  if (logFor(i.id)) return true;
  if (i.k === 'episode') return false;
  const ys = seen().get(i.k + norm(i.t));
  return !!ys && ys.some(y => !y || !i.y || Math.abs(y - i.y) <= 1);
}
const FREE = new Set(['Internet Archive']); // needs no subscription, so it's never switched off
export const hasService = i => !i.at || !['film', 'episode'].includes(i.k) || FREE.has(i.at) || kv().settings.services.includes(i.at);

// ---- taste ----
export function taste() {
  const w = {}, add = (tags, n) => (tags || []).forEach(t => w[t] = (w[t] || 0) + n);
  for (const t of S.lib.taste) add(t.tags, { loved: 1, fine: 0.1, disliked: -1 }[kv().taste[t.t + '|' + t.k]] || 0);
  for (const l of logs()) if (l.rating) add(l.tags, (l.rating - 3) * 0.4);
  for (const id of kv().no) add(item(id)?.tags, -0.8);
  return w;
}
export function why(i) { // a personal line, only when their own answers support it
  const w = taste(), t = (i.tags || []).filter(x => w[x] >= 1.5).sort((a, b) => w[b] - w[a])[0];
  return t ? `Close to things you rated highly (${LABEL[t] || t}).` : '';
}
const LABEL = { mind: 'mind-bending', scifi: 'sci-fi', world: 'world cinema', india: 'Indian stories', dhh: 'Indian hip hop', hiphop: 'hip hop', doc: 'documentaries', psych: 'psychology', comm: 'communication', anim: 'animation' };

// ---- days ----
export const dates = () => Object.keys(S.days).sort();
const planned = (from) => { const s = new Set(); for (const [d, x] of Object.entries(S.days)) if (!from || d >= from) x.picks.forEach(p => s.add(p.id)); (kv().pause?.queue || []).forEach(q => q.picks.forEach(p => s.add(p.id))); return s; };
const reserved = () => new Set(S.lib.weeks.slice(kv().cursor).flatMap(w => w.days.flat()));

export const candidates = (...a) => hold(() => rank(...a));
function rank(k, date, len, near = [], lean = null) {
  // an unfinished title can only come back after three weeks, and only once fresh spares have run out
  const now = today(), busy = planned(plus(now, -21)), old = planned(), res = reserved(), w = taste(), out = [];
  const nearTags = new Set(near.flatMap(i => i?.tags || []));
  for (const i of [...Object.values(S.lib.items), ...Object.values(S.recs).filter(r => r.top)]) {
    if (i.k !== k || busy.has(i.id) || kv().no.includes(i.id) || isSeen(i) || !hasService(i)) continue;
    let s = (i.tags || []).reduce((a, t) => a + Math.max(-2, Math.min(2, w[t] || 0)), 0) / Math.max(1, i.tags?.length || 1);
    s -= Math.abs((i.min || len || 0) - (len || i.min || 0)) / (k === 'film' ? 45 : 25);
    s -= (kv().skips[i.id] || 0) * 3; if (res.has(i.id)) s -= 50; if (old.has(i.id)) s -= 30;
    s -= (i.tags || []).filter(t => nearTags.has(t)).length * 0.15; if (i.top) s += 1; /* chosen for them with Claude */ if (lean?.(i)) s += 4; // it belongs to the week's theme
    out.push([s, i]);
  }
  return out.sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1)).map(x => x[1]);
}

function* episodes() {
  for (const s of S.lib.series) {
    if (kv().dropped.includes(s.id) || kv().taste[s.t + '|series'] || seen().has('series' + norm(s.t)) || !kv().settings.services.includes(s.at)) continue;
    for (const id of s.eps) if (!logFor(id)) yield id;
  }
}
export const left = k => hold(() => leftOf(k));
function leftOf(k) { // everything of one kind that hasn't been finished, seen or turned down
  if (k === 'series') return S.lib.series.filter(s => !kv().dropped.includes(s.id) && !kv().taste[s.t + '|series'] && !seen().has('series' + norm(s.t)) && kv().settings.services.includes(s.at) && s.eps.some(id => !logFor(id)));
  return [...Object.values(S.recs), ...Object.values(S.lib.items)].filter(i => i.k === k && !kv().no.includes(i.id) && !isSeen(i) && hasService(i)).filter((i, n, a) => a.findIndex(x => norm(x.t) === norm(i.t) && x.y === i.y) === n);
}
export const dayOf = (id, now = today()) => dates().find(d => d >= now && S.days[d].mode !== 'paused' && S.days[d].picks.some(p => p.id === id)); // the day it's on, if any
export const relay = (now = today()) => hold(() => lay(now));
function lay(now) { // always the next unfinished episode, in order
  if (kv().pause) return;
  const g = episodes(), used = new Set();
  const next = () => { for (let r = g.next(); !r.done; r = g.next()) if (!used.has(r.value)) return r.value; };
  for (const d of dates()) if (d >= now) {
    const day = S.days[d]; if (day.mode === 'paused') continue;
    let p = day.picks.find(x => x.k === 'episode');
    if (p && logFor(p.id)?.status === 'done') { used.add(p.id); continue; }
    const id = next();
    if (!id) { day.picks = day.picks.filter(x => x.k !== 'episode'); if (day.must === 'episode') day.must = day.picks[0]?.k; continue; }
    if (p) p.id = id; else day.picks.splice(1, 0, { k: 'episode', id });
  }
}

// Themes for the weeks after the prepared ones. A theme only runs when enough unseen titles really fit it.
const THEMES = [['Crime and its clean-up', 'Plans, slips and the people who come to ask questions.', 'crime,thriller,mystery'], ['Laugh first', 'Comedies, and a few things funnier than they meant to be.', 'comedy,satire'], ['It really happened', 'True stories and the people who were there.', 'doc,story,history'], ['Close to home', 'Indian stories, voices and music.', 'india,dhh,qawwali'], ['Love, mostly', 'People getting close, and getting it wrong.', 'romance,soul'], ['Far from home', 'Other countries, other rules.', 'world,global,afrobeat,latin,japan'], ['Lights on, please', 'Dread, nerves and minds that play tricks.', 'horror,mind,psych'], ['Tomorrow, probably', 'Machines, space and what we do with them.', 'scifi,tech,space,electronic'], ['Money talks', 'Deals, power and what they cost.', 'money,business,politics'], ['Turn it up', 'Music, and the people who make it.', 'music,hiphop,rock,jazz,soundtrack'], ['Older and still better', 'Things that outlived their critics.', 'classic,classical'], ['Made by hand', 'Animation, design and people with patience.', 'anim,design,creative'], ['Under the surface', 'Family, memory and why people do what they do.', 'drama,psych']];
const tagged = s => { const t = new Set(s.split(',')); return i => (i.tags || []).some(x => t.has(x)); };
export const nextTheme = (date = today()) => hold(() => themeFor(date));
function themeFor(date) { // { t, s, fits } or null
  const used = (kv().themes || []).slice(-6), pool = {}; for (const k of KINDS) if (k !== 'episode') pool[k] = candidates(k, date).filter(i => !planned().has(i.id)); const w = taste(), films = pool.film, groups = (f, least, make) => Object.entries(films.reduce((o, i) => { const x = f(i); if (x) o[x] = (o[x] || 0) + 1; return o; }, {})).filter(x => x[1] >= least).map(([x]) => ({ ...make(x), fits: i => i.k === 'film' && f(i) === x, few: 1 }));
  const all = [...THEMES.map(([t, s, tags]) => ({ t, s, fits: tagged(tags), like: tags.split(',').reduce((n, x) => n + Math.max(-2, Math.min(2, w[x] || 0)), 0) })), ...groups(i => i.by, 3, x => ({ t: 'A week with ' + x, s: 'One director, a few films, and what keeps coming back.', like: 3 })), ...groups(i => /^English|^Silent|^Hindi/.test(i.lang || '') ? '' : (i.lang || '').split(',')[0], 4, x => ({ t: 'Cinema in ' + x, s: 'One language, several ways of seeing.', like: 2 }))];
  return all.filter(a => !used.includes(a.t)).map(a => { const f = Math.min(7, films.filter(a.fits).length), o = ['video', 'article', 'album', 'podcast'].reduce((n, k) => n + Math.min(7, pool[k].filter(a.fits).length), 0); return { ...a, f, o, score: f * 2 + o * .5 + (a.like || 0) }; }).filter(a => a.f >= 3 && (a.few || a.o >= 3)).sort((a, b) => b.score - a.score || (a.t < b.t ? -1 : 1))[0] || null;
}
const block = start => hold(() => build(start));
function build(start) { // one themed week: longest films on the weekend, the rest in order
  const c = kv().cursor, week = S.lib.weeks[c], ds = Array.from({ length: 7 }, (_, i) => plus(start, i));
  kv().cursor = c + 1;
  let sets = week ? week.days.map(d => [...d]) : ds.map(() => [null, null, null, null, null]);
  if (week) {
    const len = b => item(b[0])?.min || 0, long = [...sets].sort((a, b) => len(b) - len(a)).slice(0, 2), rest = sets.filter(b => !long.includes(b));
    const lw = long.sort((a, b) => sets.indexOf(a) - sets.indexOf(b));
    sets = ds.map(d => weekend(d) ? lw.shift() : rest.shift());
  }
  const ks = ['film', 'video', 'article', 'album', 'podcast'];
  const own = week ? null : nextTheme(start); if (own) kv().themes = [...(kv().themes || []), own.t].slice(-12);
  ds.forEach((d, n) => {
    S.days[d] = { date: d, theme: week?.t || own?.t || 'Your pick of the rest', about: week?.s || own?.s || 'Unseen titles from earlier weeks, chosen from your ratings.', mode: 'normal', must: 'film', picks: [] };
    sets[n].forEach((id, j) => {
      const k = ks[j], old = item(id);
      let i = old && !kv().no.includes(id) && !isSeen(old) && hasService(old) && !planned().has(id) ? old : null;
      if (!i) i = candidates(k, d, old?.min || (k === 'film' ? own && weekend(d) ? 125 : 100 : 20), [], own?.fits)[0];
      if (i) S.days[d].picks.push({ k, id: i.id });
    });
    if (!S.days[d].picks.some(p => p.k === 'film')) S.days[d].must = S.days[d].picks[0]?.k;
  });
}
export function ensure(now = today()) {
  defaults();
  const p = kv().pause;
  if (p && p.until && now > p.until) resume(plus(p.until, 1), now);
  if (kv().pause) return;
  const from = now < START ? START : now;
  for (let g = 0; g < 4; g++) {
    const last = dates().at(-1);
    if (last && last >= plus(from, 7)) break;
    block(last && last >= from ? plus(last, 1) : from);
  }
  relay(now);
}
export const shown = day => day ? day.picks.filter(p => item(p.id) && (kv().settings.kinds.includes(p.k) || logFor(p.id)) && (day.mode !== 'busy' || p.k === day.must || logFor(p.id))) : [];
export const total = ps => ps.reduce((a, p) => { const i = item(p.id); a[EAR.has(p.k) ? 'ear' : 'eye'] += i?.min || 0; return a; }, { eye: 0, ear: 0 });

// ---- actions ----
const pick = (d, k) => S.days[d]?.picks.find(p => p.k === k);
export function swap(d, k, mode) { // mode: swap | seen | no
  const p = pick(d, k), old = item(p?.id); if (!old || logFor(p.id)) return null;
  if (k === 'episode') { if (mode === 'seen') { addLog(old, null, 'seen'); relay(); return item(pick(d, k)?.id) || true; } return null; }
  const next = candidates(k, d, old.min, S.days[d].picks.filter(x => x !== p).map(x => item(x.id)))[0];
  if (mode === 'seen') addLog(old, null, 'seen');
  if (mode === 'no') kv().no.push(old.id);
  if (!next) { if (mode !== 'swap') S.days[d].picks = S.days[d].picks.filter(x => x !== p); return null; }
  if (mode === 'swap') kv().skips[old.id] = (kv().skips[old.id] || 0) + 1;
  p.id = next.id; return next;
}
export function move(d, k, to) { // trades places with the same kind of pick on the other day
  const a = pick(d, k), day = S.days[to]; if (!a || !day || k === 'episode' || day.mode === 'paused' || logFor(a.id)) return false;
  const b = pick(to, k); if (b && logFor(b.id)) return false;
  if (b) [a.id, b.id] = [b.id, a.id];
  else { day.picks.push(a); S.days[d].picks = S.days[d].picks.filter(x => x !== a); }
  return true;
}
export function place(id, d) { // puts a friend's tip on a day; the pick it replaces returns to the pool
  const i = item(id), day = S.days[d]; if (!i || !day || day.mode === 'paused') return false;
  const k = i.k === 'series' ? 'film' : i.k, p = pick(d, k); if (p && logFor(p.id)) return false;
  for (const x of Object.values(S.days)) if (x !== day && x.date >= today()) for (const y of x.picks) if (y.id === id) { const n = candidates(k, x.date, i.min)[0]; if (n) y.id = n.id; else x.picks = x.picks.filter(z => z !== y); }
  if (p) p.id = id; else day.picks.push({ k, id });
  return true;
}
export function drop(series) { kv().dropped.push(series); relay(); }
export function busy(d, k) { const x = S.days[d]; if (k) { x.mode = 'busy'; x.must = k; } else { x.mode = 'normal'; if (x.must === 'book') x.must = x.picks[0]?.k; } }
export function pause(now = today(), until = null) {
  const queue = [];
  for (const d of dates()) if (d >= now) {
    const day = S.days[d], done = day.picks.filter(p => logFor(p.id));
    if (day.picks.length > done.length) queue.push({ ...day, picks: day.picks.filter(p => !logFor(p.id)) });
    if (done.length) S.days[d] = { ...day, picks: done, mode: 'paused' }; else delete S.days[d];
  }
  kv().pause = { from: now, until, queue };
}
export function resume(on = today(), now = on) {
  const p = kv().pause; if (!p) return; kv().pause = null;
  for (let d = p.from; d < on; d = plus(d, 1)) S.days[d] ??= { date: d, theme: '', mode: 'paused', picks: [] };
  if (on < now) on = now;
  let d = on; if (S.days[d]?.picks.length) d = S.days[d].picks.some(x => logFor(x.id)) ? plus(d, 1) : d;
  // same idea as block(): long films go to the weekend, in each run of seven days
  for (let i = 0; i < p.queue.length; i += 7) {
    const q = p.queue.slice(i, i + 7), ds = q.map((_, n) => plus(d, i + n)), film = x => item(x.picks.find(y => y.k === 'film')?.id)?.min || 0;
    const we = ds.filter(weekend).length, long = [...q].sort((a, b) => film(b) - film(a)).slice(0, we), rest = q.filter(x => !long.includes(x));
    ds.forEach(x => { const day = weekend(x) ? long.shift() : rest.shift(); S.days[x] = { ...day, date: x, mode: 'normal' }; });
  }
  ensure(now);
}

// ---- log ----
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export function addLog(i, date, status = 'done', extra = {}) {
  const l = { id: 'l-' + uid(), lib: S.lib.items[i.id] || S.recs[i.id] ? i.id : null, k: i.k, t: i.t, by: i.by || '', y: i.y || null, min: i.min || null, at: i.at || '', url: i.url || '', art: i.art || '', tags: i.tags || [], ids: i.ids, series: i.series, from: i.from, date, status, rating: null, answers: {}, review: '', created: new Date().toISOString(), ...extra };
  l.updated = l.created; S.log[l.id] = l; if (i.series) relay(); return l;
}
export function streak(now = today()) {
  const active = new Set([...logs().filter(l => l.date && l.status === 'done').map(l => l.date), ...Object.values(S.books || {}).flatMap(b => b.reads.map(r => r.d))]);
  let n = active.has(now) ? 1 : 0, first = [...active].sort()[0];
  if (!first) return 0;
  for (let d = plus(now, -1); d >= first; d = plus(d, -1)) {
    if (active.has(d)) { n++; continue; }
    const m = S.days[d]?.mode, p = kv().pause;
    if (m === 'busy' || m === 'paused' || (p && d >= p.from)) continue;
    break;
  }
  return n;
}
export function pace(now = today()) { // after two weeks: compare planned with finished, only ever suggest
  const ds = dates().filter(d => d < now && S.days[d].mode === 'normal').slice(-14);
  if (ds.length < 14 || (kv().paceAsked && plus(kv().paceAsked, 14) > now)) return null;
  const c = {}; for (const k of kv().settings.kinds) c[k] = 0;
  let done = 0, all = 0;
  for (const d of ds) for (const p of S.days[d].picks) if (k0(p.k)) { all++; if (logFor(p.id)?.status === 'done') { done++; c[p.k]++; } }
  const per = done / 14, want = Math.min(kv().settings.kinds.length, Math.max(1, Math.round(per + 0.5)));
  const keep = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, want).map(x => x[0]);
  return { per: Math.round(per * 10) / 10, of: kv().settings.kinds.length, keep: KINDS.filter(k => keep.includes(k)), lighter: want < kv().settings.kinds.length };
}
const k0 = k => kv().settings.kinds.includes(k);
