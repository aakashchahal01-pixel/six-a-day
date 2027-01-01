// Counts things in the history: periods, habits and taste. Touches no screen and changes nothing, so it can be tested alone.
import { S } from './store.js';
import { logs, item, iso, asDate, plus, today, taste, KINDS, START } from './plan.js';
import { all, minutesOn } from './books.js';
export const TAG = { mind: 'Mind-bending', scifi: 'Sci-fi', world: 'World cinema', india: 'Indian stories', dhh: 'Indian hip hop', hiphop: 'Hip hop', doc: 'Documentaries', psych: 'Psychology', comm: 'Communication', anim: 'Animation', film: 'Film craft', classic: 'Classics', qawwali: 'Qawwali', maths: 'Maths', soul: 'Soul', story: 'True stories' };
export const tagName = t => TAG[t] || t[0].toUpperCase() + t.slice(1);
const EYE = new Set(['film', 'series', 'episode', 'video', 'article']), monday = d => plus(d, -((asDate(d).getDay() + 6) % 7)), day = (d, o) => asDate(d).toLocaleDateString('en-IN', o);

export function period(kind, d) { // the week (Monday to Sunday), month or year that holds this date
  if (kind === 'week') { const from = monday(d), to = plus(from, 6), same = from.slice(0, 7) === to.slice(0, 7); return { kind, from, to, name: `${day(from, same ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} to ${day(to, { day: 'numeric', month: 'short' })}` }; }
  if (kind === 'month') { const from = d.slice(0, 7) + '-01', e = asDate(from); e.setMonth(e.getMonth() + 1, 0); return { kind, from, to: iso(e), name: day(from, { month: 'long', year: 'numeric' }) }; }
  return { kind: 'year', from: d.slice(0, 4) + '-01-01', to: d.slice(0, 4) + '-12-31', name: d.slice(0, 4) };
}
export const shift = (p, n) => period(p.kind, n < 0 ? plus(p.from, -1) : plus(p.to, 1));
export const done = () => logs().filter(l => l.date && l.status === 'done');
export const first = () => [...done().map(l => l.date), ...all().flatMap(b => b.reads.map(r => r.d))].sort()[0] || null;
const byRating = (a, b) => b.rating - a.rating || (a.date < b.date ? 1 : a.date > b.date ? -1 : a.created < b.created ? 1 : -1);
const tally = xs => Object.entries(xs.reduce((o, x) => (o[x] = (o[x] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));

export function recap(p) {
  const ls = done().filter(l => l.date >= p.from && l.date <= p.to).sort((a, b) => a.date + a.created < b.date + b.created ? -1 : 1), reads = all().flatMap(b => b.reads).filter(r => r.d >= p.from && r.d <= p.to), perDay = {};
  for (const l of ls) perDay[l.date] = (perDay[l.date] || 0) + 1;
  const active = [...new Set([...Object.keys(perDay), ...reads.map(r => r.d)])].sort(), sum = f => ls.filter(f).reduce((n, l) => n + (l.min || 0), 0), kinds = {}, rated = ls.filter(l => l.rating).sort(byRating);
  for (const l of ls) kinds[l.k] = (kinds[l.k] || 0) + 1;
  let run = 0, best = 0, prev = ''; for (const d of active) { run = prev && plus(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  const wd = Array(7).fill(0), mon = Array(12).fill(0); for (const l of ls) { wd[(asDate(l.date).getDay() + 6) % 7]++; mon[+l.date.slice(5, 7) - 1]++; }
  const lean = {}; for (const l of ls) if (l.k !== 'book') for (const t of l.tags || []) lean[t] = (lean[t] || 0) + (l.rating ? l.rating / 3 : .6);
  return { p, n: ls.length, ls, perDay, active: active.length, run: best, kinds, rated, avg: rated.length ? rated.reduce((n, l) => n + l.rating, 0) / rated.length : 0,
    watch: sum(l => EYE.has(l.k)), hear: sum(l => l.k === 'album' || l.k === 'podcast'), read: [...new Set(reads.map(r => r.d))].reduce((n, d) => n + minutesOn(d), 0), pages: reads.reduce((n, r) => n + r.to - r.from, 0), books: ls.filter(l => l.k === 'book'),
    wd, mon, top: Object.entries(perDay).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] || null, lean: Object.entries(lean).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(x => x[0]),
    langs: tally(ls.map(l => (item(l.lib)?.lang || '').split(/, ?/)[0]).filter(x => x && !/^silent/i.test(x))), makers: tally(ls.filter(l => l.k === 'film' || l.k === 'album').map(l => l.by).filter(Boolean)).filter(x => x[1] > 1), reviews: ls.filter(l => l.review?.trim()).length };
}

export function longest() { // the longest run ever. Busy and paused days don't break it, the same as the streak on Me
  const on = new Set([...done().map(l => l.date), ...all().flatMap(b => b.reads.map(r => r.d))]), f = first(); if (!f) return 0; let n = 0, best = 0;
  for (let d = f, e = today(); d <= e; d = plus(d, 1)) { if (on.has(d)) best = Math.max(best, ++n); else if (!['busy', 'paused'].includes(S.days[d]?.mode) && !(S.kv.pause && d >= S.kv.pause.from) && d !== e) n = 0; }
  return best;
}
export function habits(now = today(), weeks = 16) {
  const from = plus(monday(now), -7 * (weeks - 1)), count = {}; for (const l of done()) if (l.date >= from) count[l.date] = (count[l.date] || 0) + 1; for (const b of all()) for (const r of b.reads) if (r.d >= from) count[r.d] = (count[r.d] || 0) + 1;
  const grid = Array.from({ length: weeks * 7 }, (_, i) => { const d = plus(from, i); return { d, n: d > now ? -1 : count[d] || 0 }; });
  const since = [plus(now, -27), START].sort()[1], kinds = KINDS.map(k => { let of = 0, did = 0; for (const [d, x] of Object.entries(S.days)) if (d >= since && d <= now && x.mode === 'normal') for (const p of x.picks) if (p.k === k) { of++; if (logs().some(l => l.lib === p.id && l.status === 'done')) did++; } return { k, of, did }; }).filter(x => x.of);
  const ls = done(), wd = Array(7).fill(0); for (const l of ls) wd[(asDate(l.date).getDay() + 6) % 7]++;
  return { grid, kinds, wd, sure: new Set(ls.map(l => l.date)).size >= 14, n: grid.reduce((a, x) => a + Math.max(0, x.n), 0) };
}
export function leanings() {
  const w = Object.entries(taste()).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), r = logs().filter(l => l.rating && l.k !== 'book'), group = f => { const o = {}; for (const l of r) { const k = f(l); if (k) (o[k] ??= []).push(l.rating); } return Object.entries(o).map(([k, v]) => ({ k, n: v.length, avg: v.reduce((a, b) => a + b, 0) / v.length })); };
  return { more: w.filter(x => x[1] >= .5).slice(0, 8), less: w.filter(x => x[1] <= -.5).slice(-5).reverse(), rated: r.length, kinds: group(l => l.k).sort((a, b) => b.avg - a.avg), makers: group(l => l.k === 'film' || l.k === 'album' ? l.by : '').filter(x => x.n > 1 && x.avg >= 3.5).sort((a, b) => b.avg - a.avg || b.n - a.n).slice(0, 5), decades: group(l => (l.k === 'film' || l.k === 'album') && l.y ? Math.floor(l.y / 10) * 10 + 's' : '').sort((a, b) => a.k < b.k ? -1 : 1) };
}
export function ready(now = today()) { // a finished week, month or year worth showing once, newest and biggest first
  const seen = S.kv.recapSeen || {}, md = now.slice(5), y = md >= '12-26' ? now : md <= '01-15' ? plus(now.slice(0, 4) + '-01-01', -1) : null;
  for (const [kind, d, least, fresh] of [['year', y, 10, true], ['month', plus(now.slice(0, 8) + '01', -1), 4, +now.slice(8) <= 5], ['week', plus(monday(now), -1), 2, (asDate(now).getDay() + 6) % 7 <= 2]]) {
    if (!d || !fresh) continue; const p = period(kind, d); if (seen[kind] >= p.from) continue; if (recap(p).n >= least) return p;
  }
  return null;
}
