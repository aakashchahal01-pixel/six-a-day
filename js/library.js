// General library: downloaded beside the current one, checked in full, and only then switched.
// Two parts: the main library (written and checked by hand) and new picks from the scheduled job. Neither can touch history.
import { S, file } from './store.js';
const KINDS = ['film', 'episode', 'video', 'article', 'album', 'podcast'];

// a long series arrives as one short line an episode, and is opened out here
export function unpack(l) {
  for (const s of l?.series || []) if (s?.pk) { const { e, lines, asks, next, matter, warn, ...p } = s.pk; s.eps = [];
    e.forEach(([a, n, t, min], x) => { const id = `e-${s.id}-${a}-${n}`; l.items[id] = { id, k: 'episode', t: /^Episode \d+$/.test(t) ? `${s.t}, episode ${n}` : t, by: `${s.t}, season ${a}, episode ${n}`, series: s.id, s: a, n, min, at: s.at, ...p, why: lines[x % lines.length], warn: x ? '' : warn, matter, fact: '', next: e[x + 1] ? `The next one: ${e[x + 1][2]}.` : next, ask: asks[x % asks.length] }; s.eps.push(id); }); delete s.pk; }
  return l;
}
export function check(l) {
  if (l?.schema !== 1 || !l.items || !Array.isArray(l.weeks) || !Array.isArray(l.series) || !Array.isArray(l.spares) || !Array.isArray(l.taste)) throw Error('The library file has the wrong shape');
  unpack(l); const ids = Object.keys(l.items); if (ids.length < 100) throw Error('The library file is too small');
  for (const id of ids) { const i = l.items[id]; if (i.id !== id || !KINDS.includes(i.k) || !i.t || !i.why || !(i.min > 0) || !/^https:\/\//.test(i.url)) throw Error('Bad item: ' + id); }
  const used = new Set();
  for (const id of [...l.weeks.flatMap(w => w.days.flat()), ...l.spares, ...l.series.flatMap(s => s.eps)]) { if (!l.items[id]) throw Error('Missing item: ' + id); if (used.has(id)) throw Error('Repeated item: ' + id); used.add(id); }
  return l;
}

// ---- new picks ----
const str = (v, n = 400) => v === undefined || (typeof v === 'string' && v.length <= n);
const plainId = id => typeof id === 'string' && /^[\w-]{1,90}$/.test(id);
export const okItem = i => !!i && plainId(i.id) && KINDS.includes(i.k) && typeof i.t === 'string' && !!i.t.trim() && typeof i.why === 'string' && !!i.why && typeof i.by === 'string' && Number.isFinite(i.min) && i.min > 0 && i.min <= 400 && typeof i.url === 'string' && /^https:\/\/[^\s"'<>]+$/.test(i.url) && Array.isArray(i.tags) && i.tags.every(t => typeof t === 'string') && ['t', 'by', 'why', 'at', 'lang', 'warn', 'warn2', 'matter', 'fact', 'next', 'ask', 'chk', 'on'].every(k => str(i[k])) && (!i.art || /^https:\/\/[^\s"'<>]+$/.test(i.art)) && (i.y === undefined || Number.isInteger(i.y)) && (i.k !== 'episode' || (plainId(i.series) && i.s >= 0 && i.n > 0));
const name = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/^(the|a|an) /, '').replace(/[^\p{L}\p{N}]+/gu, '');
export function readNew(n, base) { // one bad item is left out; a bad file is refused
  if (n?.schema !== 1 || !n.items || typeof n.items !== 'object' || !Array.isArray(n.series) || !Number.isFinite(Date.parse(n.ran))) throw Error('The new picks file has the wrong shape');
  const have = new Set(Object.values(base.items).filter(i => i.k !== 'episode').map(i => i.k + name(i.t))), items = {}; let skipped = 0;
  for (const [id, i] of Object.entries(n.items)) { const key = i?.k + name(i?.t); if (!okItem(i) || i.id !== id || base.items[id] || (i.k !== 'episode' && have.has(key))) { skipped++; continue; } if (i.k !== 'episode') have.add(key); items[id] = i; }
  const mine = new Set(base.series.flatMap(s => [s.id, name(s.t)])), series = n.series.filter(s => s && plainId(s.id) && typeof s.t === 'string' && Array.isArray(s.eps) && s.eps.length && !mine.has(s.id) && !mine.has(name(s.t)) && s.eps.every(e => items[e]?.series === s.id) && mine.add(s.id) && mine.add(name(s.t)));
  const eps = new Set(series.flatMap(s => s.eps)); for (const i of Object.values(items)) if (i.k === 'episode' && !eps.has(i.id)) { delete items[i.id]; skipped++; }
  return { ran: n.ran, added: n.added || null, items, series, skipped, keep: {} };
}
const needed = () => [...Object.values(S.days).flatMap(d => d.picks), ...(S.kv.pause?.queue || []).flatMap(d => d.picks)].map(p => p.id);
let base = null;
function compose(b, f) { base = b; S.fresh = f || null; S.lib = f ? { ...b, items: { ...f.keep, ...f.items, ...b.items }, series: [...b.series, ...f.series.filter(s => !b.series.some(x => x.id === s.id))] } : b; }

export async function load() {
  const [kept, fresh] = await Promise.all([file.get('library').catch(() => null), file.get('fresh').catch(() => null)]); let b;
  if (kept) try { b = check(kept.lib); S.libInfo = kept.info; } catch { b = null; await file.del('library').catch(() => {}); }
  if (!b) {
    const [x, y] = await Promise.all([fetch('library/library.json'), fetch('library/manifest.json')]);
    if (!x.ok || !y.ok) throw Error('The library could not be opened');
    b = check(await x.json()); S.libInfo = await y.json();
  }
  let f = null; if (fresh) try { f = { ...readNew({ schema: 1, ...fresh }, b), keep: fresh.keep || {} }; } catch { await file.del('fresh').catch(() => {}); }
  compose(b, f);
}
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function updateMain() { // returns 'same' or 'new'; throws without changing anything
  const m = await (await fetch('library/manifest.json?fresh=' + Date.now(), { cache: 'no-store' })).json();
  if (!m.version || m.version <= S.libInfo.version) return 'same';
  const body = await (await fetch('library/library.json?v=' + encodeURIComponent(m.version), { cache: 'no-store' })).text();
  if (hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))) !== m.sha256) throw Error('The new library did not arrive whole');
  const next = check(JSON.parse(body));
  // anything already planned or logged stays available even if the new library dropped it
  for (const id of needed()) if (!next.items[id] && base.items[id]) next.items[id] = base.items[id];
  await file.set('library', { lib: next, info: m });
  S.libInfo = m; compose(next, S.fresh); return 'new';
}
export function second(loc = location) { const u = /^([\w-]+)\.github\.io$/.exec(loc.hostname), p = loc.pathname.split('/')[1]; return u && p ? `https://raw.githubusercontent.com/${u[1]}/${p}/main/library/new.json` : ''; } // the same file straight from the project, in case the page wasn't republished
async function fetchNew(u) { const r = await fetch(u + '?fresh=' + Date.now(), { cache: 'no-store' }); if (r.status === 404) return null; if (!r.ok) throw Error('The new picks could not be fetched'); return readNew(await r.json(), base); }
async function updateNew() {
  let f = null, bad = null; try { f = await fetchNew('library/new.json'); } catch (e) { bad = e; }
  const two = second(); if (two && (!f || Date.now() - Date.parse(f.ran) > 5 * 864e5)) try { const g = await fetchNew(two); if (g && (!f || g.ran > f.ran)) f = g; } catch { /* the first copy is enough */ }
  if (!f) { if (bad) throw bad; return 'same'; }
  const had = S.fresh; if (had && f.ran <= had.ran) return 'same';
  for (const id of needed()) { const i = had?.items[id] || had?.keep[id]; if (i && !f.items[id] && !base.items[id]) f.keep[id] = i; }
  await file.set('fresh', f); const before = had ? new Set(Object.keys(had.items)) : new Set(), more = Object.keys(f.items).some(id => !before.has(id)); compose(base, f); return more ? 'new' : 'same';
}
export async function update() { // both parts are tried, and a problem with one never blocks the other
  const [a, b] = [await updateMain().catch(e => e), await updateNew().catch(e => e)]; if (!(b instanceof Error)) S.kv.checked = new Date().toISOString();
  if (a === 'new' || b === 'new') return 'new'; if (a instanceof Error || b instanceof Error) throw a instanceof Error ? a : b; return 'same';
}
export function health() { // how the automatic updates are doing, judged only from checks that reached the internet
  const f = S.fresh, seen = S.kv.checked ? Date.parse(S.kv.checked) : 0; if (!f) return { state: 'none' };
  const gap = (seen - Date.parse(f.ran)) / 864e5; return { state: gap > 10 ? 'stopped' : 'ok', ran: f.ran, added: f.added, n: Object.values(f.items).filter(i => i.on === f.added && i.k !== 'episode').length };
}
export const arrivals = now => { const f = S.fresh, cut = new Set(S.lib.cut || []); return f ? Object.values(f.items).filter(i => !cut.has(i.id) && i.k !== 'episode' && i.on >= now).sort((a, b) => a.on < b.on ? 1 : a.on > b.on ? -1 : 0) : []; };
