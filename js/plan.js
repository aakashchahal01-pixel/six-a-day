// Planner. Works on S only, touches no screen, so it can be tested alone.
import { S } from './store.js';
export const KINDS = ['film', 'episode', 'video', 'article', 'album', 'podcast'];
export const EAR = new Set(['album', 'podcast']);
export const START = '2027-01-04'; // Day 1. Anything before it stays in the history, but no count looks at it
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const asDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const plus = (s, n) => { const d = asDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const live = (d = today()) => d < START ? START : d; // the first day that can still be planned
const weekend = s => [0, 6].includes(asDate(s).getDay());
const normed = new Map(), plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/^(the|a|an) /, '').replace(/[^\p{L}\p{N}]+/gu, '');
export const norm = s => { let n = normed.get(s); if (n === undefined) { if (normed.size > 9000) normed.clear(); normed.set(s, n = plain(s)); } return n; };

export const item = id => S.lib.items[id] || S.recs[id];
const kv = () => S.kv;
export function defaults() {
  const k = S.kv;
  k.settings ??= { setup: false, services: ['Netflix', 'Prime Video', 'JioHotstar', 'Apple TV', 'SonyLIV', 'ZEE5', 'MUBI', 'Apple Music'], kinds: [...KINDS] };
  k.taste ??= {}; k.no ??= []; k.skips ??= {}; k.dropped ??= []; k.cursor ??= 0; k.pause ??= null; k.later ??= []; k.first ??= [];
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

// ---- what goes before what ----
let holding = new Set(); // moved picks waiting for a place while new days are being planned
let cutSet = new Set(), cutOf; export const retired = id => { if (cutOf !== S.lib) { cutOf = S.lib; cutSet = new Set(S.lib.cut || []); } return cutSet.has(id); }; // still readable where it was planned or finished, never offered again
let ord = { prev: {}, next: {}, after: {} }, ordOf; const order = () => { // film series in order, and films that make a later one better
  if (ordOf === S.paths) return ord; ordOf = S.paths; ord = { prev: {}, next: {}, after: {} };
  for (const p of S.paths?.paths || []) if (p.g === 'saga') p.f.forEach(([id], n) => { if (n) { ord.prev[id] = p.f[n - 1][0]; ord.next[p.f[n - 1][0]] = id; } });
  for (const [a, b, why] of S.paths?.pairs || []) (ord.after[b] ??= []).push({ id: a, why }); return ord;
};
export const canGet = i => !!i && (hasService(i) || (!!i.far && !!kv().settings.far)); // far: a great film that may not be on their services. Planned only once they say so
const over = id => !!logFor(id) || isSeen(item(id)) || kv().no.includes(id), before = (id, date) => Object.values(S.days).some(x => x.date < date && x.picks.some(p => p.id === id));
const waits = (i, date) => { const a = order().prev[i.id]; return !!a && canGet(item(a)) && !over(a) && !before(a, date); }; // the one before it hasn't been seen yet
export const better = i => (order().after[i?.id] || []).filter(x => item(x.id)).map(x => ({ ...x, seen: !!logFor(x.id) || isSeen(item(x.id)) })); // films that make this one better
export const sequel = id => { const n = order().next[id]; return n && item(n) && !over(n) ? n : null; };
export const prequel = id => { const n = order().prev[id]; return n && item(n) ? n : null; };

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
const planned = (from) => { const s = new Set(); for (const [d, x] of Object.entries(S.days)) if (!from || d >= from) x.picks.forEach(p => s.add(p.id)); (kv().pause?.queue || []).forEach(q => q.picks.forEach(p => s.add(p.id))); (kv().later || []).forEach(p => s.add(p.id)); holding.forEach(id => s.add(id)); return s; };
const reserved = () => new Set(S.lib.weeks.slice(kv().cursor).flatMap(w => w.days.flat()));

export const candidates = (...a) => hold(() => rank(...a));
function rank(k, date, len, near = [], lean = null, far = false) {
  // an unfinished title can only come back after three weeks, and only once fresh spares have run out
  const now = today(), busy = planned(plus(now, -21)), old = planned(), res = reserved(), w = taste(), out = [];
  const nearTags = new Set(near.flatMap(i => i?.tags || []));
  for (const i of [...Object.values(S.lib.items), ...Object.values(S.recs).filter(r => r.top)]) {
    if (i.k !== k || busy.has(i.id) || retired(i.id) || kv().no.includes(i.id) || (far ? !i.far : !hasService(i)) || isSeen(i) || (k === 'film' && waits(i, date))) continue;
    let s = (i.tags || []).reduce((a, t) => a + Math.max(-2, Math.min(2, w[t] || 0)), 0) / Math.max(1, i.tags?.length || 1);
    s -= Math.abs((i.min || len || 0) - (len || i.min || 0)) / (k === 'film' ? 45 : 25);
    s -= (kv().skips[i.id] || 0) * 3; if (res.has(i.id)) s -= 50; if (old.has(i.id)) s -= 30;
    s -= (i.tags || []).filter(t => nearTags.has(t)).length * 0.15; if (i.top) s += 1; /* chosen for them with Claude */ if (i.auto && k !== 'film') s -= 9; /* found by a machine, so only once everything chosen by hand is used up */ if (i.star) s += .7; /* among the very best of its kind */ if (k === 'film') for (const x of order().after[i.id] || []) if (canGet(item(x.id)) && !over(x.id) && !before(x.id, date)) s -= 1.5; /* better after another one */ if (lean?.(i)) s += 4; // it belongs to the week's theme
    out.push([s, i]);
  }
  return out.sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1)).map(x => x[1]);
}

export const best = (k, date, len, near, lean) => candidates(k, date, len, near, lean)[0] || (k === 'film' && kv().settings.far ? candidates(k, date, len, near, lean, true)[0] : undefined);

export const shelfOrder = () => [...kv().first.map(id => S.lib.series.find(s => s.id === id)).filter(Boolean), ...S.lib.series.filter(s => !kv().first.includes(s.id))];
function* episodes() {
  for (const s of shelfOrder()) {
    if (kv().dropped.includes(s.id) || kv().taste[s.t + '|series'] || seen().has('series' + norm(s.t)) || (!kv().settings.services.includes(s.at) && !kv().first.includes(s.id))) continue;
    for (const id of s.eps) if (!logFor(id)) yield id;
  }
}
export const left = k => hold(() => leftOf(k));
function leftOf(k) { // everything of one kind that hasn't been finished, seen or turned down
  if (k === 'series') return shelfOrder().filter(s => !kv().dropped.includes(s.id) && !kv().taste[s.t + '|series'] && !seen().has('series' + norm(s.t)) && (kv().settings.services.includes(s.at) || kv().first.includes(s.id)) && s.eps.some(id => !logFor(id)));
  return [...Object.values(S.recs), ...Object.values(S.lib.items)].filter(i => i.k === k && !i.own && !retired(i.id) && !kv().no.includes(i.id) && !isSeen(i) && hasService(i)).filter((i, n, a) => a.findIndex(x => norm(x.t) === norm(i.t) && x.y === i.y) === n);
}
export const doneOn = (d, id) => { // its entry, if this is the day it was finished for. A pick that moved on is ticked only where it was finished
  const l = logFor(id); if (!l || (l.status === 'seen' && d < live())) return; const ds = dates().filter(x => S.days[x].picks.some(p => p.id === id)); return (ds.filter(x => !l.date || x <= l.date).at(-1) || ds[0]) === d ? l : undefined;
};
export const movedFrom = (id, d) => dates().find(x => x < d && x < live() && S.days[x].mode !== 'paused' && S.days[x].picks.some(p => p.id === id)); // the first day it was planned for
export const dayOf = (id, now = live()) => dates().find(d => d >= now && S.days[d].mode !== 'paused' && S.days[d].picks.some(p => p.id === id)); // the day it's on, if any
export const nextEpisode = () => hold(() => episodes().next().value);
export const relay = (now = live()) => hold(() => lay(now));
function lay(now) { // always the next unfinished episode, in order
  if (kv().pause) return;
  const g = episodes(), used = new Set();
  const next = () => { for (let r = g.next(); !r.done; r = g.next()) if (!used.has(r.value)) return r.value; };
  for (const d of dates()) if (d >= now) {
    const day = S.days[d]; if (day.mode === 'paused') continue;
    let p = day.picks.find(x => x.k === 'episode');
    const l = p && logFor(p.id); if (l?.status === 'done' && l.date === d) { used.add(p.id); continue; } // finished on another day: this day gets the next one
    if (p?.mine && item(p.id)) continue; // something of their own that day. The next episode waits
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
  const ds = Array.from({ length: 7 }, (_, i) => plus(start, i)), wait = {}; for (const p of kv().later.splice(0)) { const i = item(p.id); if (i && !over(p.id) && (p.mine || canGet(i)) && !planned(live()).has(p.id)) { (wait[p.k] ??= []).push(p); holding.add(p.id); } }
  const c = kv().cursor, full = (wait.film || []).length > 3, week = full ? null : S.lib.weeks[c]; if (!full) kv().cursor = c + 1; // a whole week was moved on, so the next one waits its turn
  let sets = week ? week.days.map(d => [...d]) : ds.map(() => [null, null, null, null, null]);
  if (week) {
    const len = b => item(b[0])?.min || 0, long = [...sets].sort((a, b) => len(b) - len(a)).slice(0, 2), rest = sets.filter(b => !long.includes(b));
    const lw = long.sort((a, b) => sets.indexOf(a) - sets.indexOf(b));
    sets = ds.map(d => weekend(d) ? lw.shift() : rest.shift());
  }
  const ks = ['film', 'video', 'article', 'album', 'podcast'];
  const own = week ? null : full && wait.film[0].t ? { t: wait.film[0].t, s: wait.film[0].s } : nextTheme(start); if (own?.fits) kv().themes = [...(kv().themes || []), own.t].slice(-12);
  ds.forEach((d, n) => {
    S.days[d] = { date: d, theme: week?.t || own?.t || 'Your pick of the rest', about: week?.s || own?.s || 'Unseen titles from earlier weeks, chosen from your ratings.', mode: 'normal', must: 'film', picks: [] };
    sets[n].forEach((id, j) => {
      const k = ks[j], w = wait[k]; if (w?.length) { const p = w.shift(); S.days[d].picks.push({ k, id: p.id, ...(p.mine ? { mine: 1 } : {}) }); if (id && !over(id) && !planned().has(id) && hasService(item(id)) && holding.add(id)) w.push({ k, id, t: week?.t || '', s: week?.s || '' }); return; }
      const old = item(id);
      let i = old && !kv().no.includes(id) && !isSeen(old) && hasService(old) && !planned().has(id) && !(k === 'film' && waits(old, d)) ? old : null;
      if (!i) i = best(k, d, old?.min || (k === 'film' ? own && weekend(d) ? 125 : 100 : 20), [], own?.fits);
      if (i) S.days[d].picks.push({ k, id: i.id });
    });
    if (!S.days[d].picks.some(p => p.k === 'film')) S.days[d].must = S.days[d].picks[0]?.k;
  });
  holding = new Set(); kv().later.push(...Object.values(wait).flat()); follow(ds);
}
function follow(ds) { // the next part comes the next day, and a film that makes another one better comes first
  const slots = ds.map(d => S.days[d].picks.find(p => p.k === 'film')).filter(Boolean), list = slots.map(p => ({ ...p })), o = order(), loose = id => !o.prev[id] && !o.next[id];
  for (let n = 0; n < list.length && n < 30; n++) {
    const nx = sequel(list[n].id); if (!nx || !canGet(item(nx)) || list[n + 1]?.id === nx) continue; const at = list.findIndex(p => p.id === nx); if (at < 0 && planned().has(nx)) { const z = kv().later.findIndex(p => p.id === nx); if (z < 0) continue; kv().later.splice(z, 1); }
    if (at >= 0) { list.splice(at, 1); if (at < n) n--; } list.splice(n + 1, 0, { k: 'film', id: nx });
  }
  for (let g = 0, moved = true; moved && g < 6; g++) { moved = false; for (let n = 0; n < list.length && !moved; n++) for (const x of o.after[list[n].id] || []) { const m = list.findIndex(p => p.id === x.id); if (m > n && loose(list[n].id) && loose(x.id)) { [list[n], list[m]] = [list[m], list[n]]; moved = true; break; } } }
  slots.forEach((p, n) => { delete p.mine; Object.assign(p, list[n]); }); const day = S.days[ds[0]]; kv().later.unshift(...list.slice(slots.length).map(p => ({ ...p, t: day.theme, s: day.about })));
}
function unfinished(now) { // picks left on days that have passed since the last look, oldest first. Each day is read once
  const since = kv().rolled || '', out = {}; if (now <= since) return out;
  for (const d of dates()) if (d >= since && d < now && S.days[d].mode !== 'paused') for (const p of S.days[d].picks) {
    if (!item(p.id) || !k0(p.k) || over(p.id) || (p.k === 'episode' ? !p.mine : !p.mine && !canGet(item(p.id)))) continue; // other episodes follow by themselves, in relay()
    if (!(out[p.k] ??= []).some(x => x.id === p.id)) out[p.k].push({ ...p });
  }
  kv().rolled = now; return out;
}
function carry(out, now) { // they go to the front of the line, and everything else moves later
  for (const [k, ps] of Object.entries(out)) {
    if (k !== 'episode') { insert(k, ps, now); continue; }
    reach(plus(now, ps.length + 14)); const q = ps.map(p => p.id);
    for (const d of openDays(k, now)) { if (!q.length) break; const p = pick(d, k); if (p?.mine && !q.includes(p.id)) q.push(p.id); const id = q.shift(); if (p) { p.id = id; p.mine = 1; } else S.days[d].picks.splice(1, 0, { k, id, mine: 1 }); }
  }
}
export function ensure(now = today()) {
  defaults(); now = live(now);
  const p = kv().pause;
  if (p && p.until && now > p.until) resume(plus(p.until, 1), now);
  if (kv().pause) return;
  const left = unfinished(now);
  for (let g = 0; g < 4; g++) {
    const last = dates().at(-1);
    if (last && last >= plus(now, 7)) break;
    block(last && last >= now ? plus(last, 1) : now);
  }
  carry(left, now); relay(now);
}
export function reach(d) { for (let g = 0; g < 5 && (dates().at(-1) || d) < d; g++) block(plus(dates().at(-1), 1)); relay(); } // plans far enough ahead to include a date
export const shown = day => day ? day.picks.filter(p => item(p.id) && (kv().settings.kinds.includes(p.k) || doneOn(day.date, p.id)) && (day.mode !== 'busy' || p.k === day.must || doneOn(day.date, p.id))) : [];
export const total = ps => ps.reduce((a, p) => { const i = item(p.id); a[EAR.has(p.k) ? 'ear' : 'eye'] += i?.min || 0; return a; }, { eye: 0, ear: 0 });

// ---- actions ----
const pick = (d, k) => S.days[d]?.picks.find(p => p.k === k);
export function swap(d, k, mode) { // mode: swap | seen | no
  if (d < live()) d = dayOf(pick(d, k)?.id) || d; /* it has moved on, so that's where it changes */ const p = pick(d, k), old = item(p?.id); if (!old || logFor(p.id)) return null;
  if (k === 'episode') { if (mode === 'seen') { addLog(old, null, 'seen'); relay(); return item(pick(d, k)?.id) || true; } return null; }
  const next = best(k, d, old.min, S.days[d].picks.filter(x => x !== p).map(x => item(x.id)));
  if (mode === 'seen') addLog(old, null, 'seen');
  if (mode === 'no') kv().no.push(old.id);
  if (!next) { if (mode !== 'swap') S.days[d].picks = S.days[d].picks.filter(x => x !== p); return null; }
  if (mode === 'swap') kv().skips[old.id] = (kv().skips[old.id] || 0) + 1;
  p.id = next.id; delete p.mine; return next;
}
export function move(d, k, to) { // trades places with the same kind of pick on the other day
  const a = pick(d, k), day = S.days[to]; if (!a || !day || k === 'episode' || day.mode === 'paused' || logFor(a.id)) return false;
  const b = pick(to, k); if (b && logFor(b.id)) return false;
  if (b) { [a.id, b.id] = [b.id, a.id]; [a.mine, b.mine] = [b.mine, a.mine]; }
  else { day.picks.push(a); S.days[d].picks = S.days[d].picks.filter(x => x !== a); }
  return true;
}
export function place(id, d) { // puts a friend's tip on a day; the pick it replaces returns to the pool
  const i = item(id), day = S.days[d]; if (!i || !day || day.mode === 'paused') return false;
  const k = slotOf(i), p = pick(d, k); if (p && logFor(p.id)) return false; insert(k, [id], d); return true;
}
export const slotOf = i => i.k === 'series' ? i.own ? 'episode' : 'film' : i.k;
const openDays = (k, from) => dates().filter(d => d >= live(from) && S.days[d].mode !== 'paused' && !logFor(pick(d, k)?.id));
const fromLater = k => kv().later.splice(kv().later.findIndex(p => p.k === k), 1)[0], more = k => kv().later.some(p => p.k === k);
function write(k, ds, list) { // puts a list of picks onto days. Whatever doesn't fit waits for the next days to be planned
  ds.forEach((d, n) => { const p = pick(d, k), x = list[n]; if (!x) { if (p) S.days[d].picks = S.days[d].picks.filter(y => y !== p); } else if (p) { p.id = x.id; if (x.mine) p.mine = 1; else delete p.mine; } else S.days[d].picks.push({ k, id: x.id, ...(x.mine ? { mine: 1 } : {}) }); });
  const last = S.days[ds.at(-1)]; kv().later.unshift(...list.slice(ds.length).filter(Boolean).map(x => ({ t: last?.theme || '', s: last?.about || '', ...x, k })));
  for (const d of ds) if (!pick(d, k)) { const n = best(k, d, k === 'film' ? 110 : 20); if (n) S.days[d].picks.push({ k, id: n.id }); }
  for (const d of ds) { const day = S.days[d]; if (!day.picks.some(p => p.k === day.must) && day.must !== 'book') day.must = day.picks[0]?.k; }
}
export function insert(k, ids, from) { // ids, or whole picks. These take the slot from that day on. What was there moves later, and nothing is lost
  if (k === 'episode') { const p = pick(from, k); if (p) { p.id = ids[0]; p.mine = 1; } else S.days[from].picks.splice(1, 0, { k, id: ids[0], mine: 1 }); return relay(); }
  const add = ids.map(x => x.id ? { ...x } : { k, id: x, mine: 1 }); ids = add.map(p => p.id); const now = live(), ds = openDays(k, now < from ? now : from), at = Math.max(0, ds.findIndex(d => d >= from)); kv().later = kv().later.filter(p => !ids.includes(p.id));
  const rest = ds.map(d => pick(d, k)).map(p => p ? { ...p } : null).filter(p => !p || !ids.includes(p.id)); rest.splice(at, 0, ...add);
  const list = rest.filter((p, n) => p || n < at); while (list.length < ds.length && more(k)) list.push(fromLater(k)); write(k, ds, list);
}
export function pull(id, k) { // takes a title off the plan, and everything after it moves up a day
  kv().later = kv().later.filter(p => p.id !== id); if (k === 'episode') { for (const x of Object.values(S.days)) if (x.date >= live()) for (const p of x.picks) if (p.id === id) { delete p.mine; p.id = ''; } return relay(); }
  const ds = dates().filter(d => d >= live() && S.days[d].mode !== 'paused' && (pick(d, k)?.id === id || !logFor(pick(d, k)?.id))), list = ds.map(d => pick(d, k)).filter(p => p && p.id !== id).map(p => ({ ...p })); while (list.length < ds.length && more(k)) list.push(fromLater(k)); write(k, ds, list);
}
export function ownTitle(o) { // something from outside the library. It lives with their own entries, never in anything shared
  const r = { id: 'r-' + uid(), own: 1, from: '', by: '', y: null, url: '', at: '', min: null, tags: [], art: '', why: 'You chose this one yourself.', created: new Date().toISOString(), ...o }; S.recs[r.id] = r; return r;
}
export function settle(l) { // finished for an earlier day: it leaves the coming days and the gap closes
  const d = l.lib && l.date < live() && dayOf(l.lib), p = d && S.days[d].picks.find(x => x.id === l.lib); if (!p) return;
  l.off = { d, k: p.k, ...(p.mine ? { mine: 1 } : {}) }; pull(l.lib, p.k);
}
export function take(l) { // what they watched counts as that day's pick. The planned one moves to another day
  settle(l); if (l.date < START) return null; const d = l.date, day = S.days[d]; if (!day || day.mode === 'paused' || l.k === 'book') return null; const k = l.k === 'series' ? 'episode' : l.k, p = pick(d, k);
  if (!p || p.id === l.lib || logFor(p.id) || day.picks.some(x => x.id === l.lib)) return null; const was = p.id;
  if (!l.lib) l.lib = ownTitle({ k: l.k, t: l.t, by: l.by, y: l.y, min: l.min, tags: l.tags || [], art: l.art || '', url: l.url || '' }).id; l.took = { d, k, was };
  if (d >= live()) insert(k, [l.lib], d);
  else { // an earlier day. The one it replaces gets the next free day, unless it's already on one
    p.id = l.lib; p.mine = 1; if (k === 'episode') relay();
    else if (item(was) && !over(was) && !Object.values(S.days).some(x => x.date >= live() && x.picks.some(y => y.id === was))) { const open = firstOpen(k); if (open) { insert(k, [was], open); for (const x of Object.values(S.days)) for (const y of x.picks) if (y.id === was) delete y.mine; } }
  }
  return item(was);
}
export function giveBack(l) { // call it once the entry is gone: the planned one returns to its day
  const t = l.took, p = t && pick(t.d, t.k); if (p?.id === l.lib) {
    if (t.k === 'episode' && t.d >= live()) { delete p.mine; p.id = t.was; relay(); } else if (t.d >= live()) pull(l.lib, t.k);
    else { delete p.mine; p.id = t.was; if (t.k === 'episode') relay(); } // that day has passed, so the planned one stays on the coming day it moved to
  }
  const o = l.off, i = item(l.lib); if (!i || i.series || over(l.lib) || kv().pause || dayOf(l.lib) || kv().later.some(x => x.id === l.lib)) return;
  const was = dates().find(d => d < live() && S.days[d].mode !== 'paused' && S.days[d].picks.some(x => x.id === l.lib)), q = o || (was && S.days[was].picks.find(x => x.id === l.lib)); // unfinished again, so it's back in the line
  if (q && (o || k0(q.k))) insert(q.k, [{ k: q.k, id: l.lib, ...(q.mine ? { mine: 1 } : {}) }], live(o?.d));
}
export function myWeek(k, ids, from, name = '', about = '') { // up to seven in a row, in the order given
  reach(plus(from, ids.length)); const ds = openDays(k, from).slice(0, ids.length); if (!ds.length) return null; insert(k, ids, ds[0]); if (k === 'film' && name) for (const d of ds) { S.days[d].theme = name; S.days[d].about = about; } return ds[0];
}
export function arrange(ids) { // the same titles, with each part after the one before it, and the next part straight after
  const out = [], put = id => { if (out.includes(id)) return; const a = order().prev[id]; if (a && canGet(item(a)) && !over(a)) put(a); for (const x of order().after[id] || []) if (ids.includes(x.id)) put(x.id); if (out.includes(id)) return; out.push(id); const n = sequel(id); if (n && canGet(item(n))) put(n); };
  ids.forEach(put); return out;
}
export const firstOpen = (k, from = live()) => openDays(k, from)[0];
export const watchNext = id => { kv().first = [id, ...kv().first.filter(x => x !== id)]; kv().dropped = kv().dropped.filter(x => x !== id); relay(); };
export function drop(series) { kv().dropped.push(series); relay(); }
export function busy(d, k) { const x = S.days[d]; if (k) { x.mode = 'busy'; x.must = k; } else { x.mode = 'normal'; if (x.must === 'book') x.must = x.picks[0]?.k; } }
export function pause(now = today(), until = null) {
  now = live(now); const queue = [];
  for (const d of dates()) if (d >= now) {
    const day = S.days[d], done = day.picks.filter(p => logFor(p.id));
    if (day.picks.length > done.length) queue.push({ ...day, picks: day.picks.filter(p => !logFor(p.id)) });
    if (done.length) S.days[d] = { ...day, picks: done, mode: 'paused' }; else delete S.days[d];
  }
  kv().pause = { from: now, until, queue };
}
export function resume(on = today(), now = on) {
  const p = kv().pause; if (!p) return; kv().pause = null; on = live(on); now = live(now);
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
  const active = new Set([...logs().filter(l => l.date && l.status === 'done').map(l => l.date), ...Object.values(S.books || {}).flatMap(b => b.reads.map(r => r.d))].filter(d => d >= START));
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
  const ds = dates().filter(d => d >= START && d < now && S.days[d].mode === 'normal').slice(-14);
  if (ds.length < 14 || (kv().paceAsked && plus(kv().paceAsked, 14) > now)) return null;
  const c = {}; for (const k of kv().settings.kinds) c[k] = 0;
  let done = 0, all = 0;
  for (const d of ds) for (const p of S.days[d].picks) if (k0(p.k)) { all++; if (doneOn(d, p.id)?.status === 'done') { done++; c[p.k]++; } }
  const per = done / 14, want = Math.min(kv().settings.kinds.length, Math.max(1, Math.round(per + 0.5)));
  const keep = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, want).map(x => x[0]);
  return { per: Math.round(per * 10) / 10, of: kv().settings.kinds.length, keep: KINDS.filter(k => keep.includes(k)), lighter: want < kv().settings.kinds.length };
}
const k0 = k => kv().settings.kinds.includes(k);
