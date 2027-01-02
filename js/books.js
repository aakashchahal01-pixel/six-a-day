// Books: progress, pace, goal, lists and matching. Works on S only, touches no screen, so it can be tested alone.
// A book: { id, t, by, y, p pages, c cover, key, st: unread|reading|finished|dropped, slot 1 main 2 second, page, start,
//           reads: [{ d, from, to, min, tp }], notes: [{ id, k, p, t, at }], mem: [3], due, round, m: ok|wait|ask|typed, cand }
import { S } from './store.js';
import { norm, today, plus, uid, logs, addLog, START } from './plan.js';
export const all = () => Object.values(S.books);
export const cfg = () => S.kv.reading ??= { goal: 15 };
export const reading = () => all().filter(b => b.st === 'reading').sort((a, b) => a.slot - b.slot);
const touch = b => { b.updated = new Date().toISOString(); return b; };
const num = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

// ---- which book is it? ----
const memo = f => { const m = new Map(); return s => { let v = m.get(s); if (v === undefined) { if (m.size > 9000) m.clear(); m.set(s, v = f(s)); } return v; }; }, nm = memo(norm); // 500 books are compared often
const head = memo(t => norm(String(t || '').split(/[:(]/)[0]) || norm(t));
const last = memo(by => norm(String(by || '').split(/,| and | & /)[0].trim().split(/\s+/).at(-1)));
const byOk = (a, b) => !a || !b ? null : nm(a).includes(last(b)) || nm(b).includes(last(a)); // null: can't tell
// other names of a book. A copy in another language is its own book, so its other names only count for suggestions
const names = (x, any) => x.aka?.length && (any || !x.lang) ? [x.t, ...x.aka] : [x.t];
const titled = (a, b, any) => names(a, any).some(t => names(b, any).some(u => head(t) === head(u)));
export const same = (a, b) => (a.key && a.key === b.key) || (titled(a, b) && byOk(a.by, b.by) !== false);
export const alike = (a, b) => same(a, b) || (titled(a, b, true) && byOk(a.by, b.by) !== false); // the same work, in any language
export const owns = x => have(x) || all().find(b => alike(b, x));
export const have = (x, not) => all().find(b => b !== not && same(b, x));
export const mine = b => b.owned !== false || b.st !== 'unread' || b.page > 0; // the others are on the to-buy list
export const year = y => !y ? '' : y < 0 ? `about ${-y} BCE` : y < 1000 ? `${y} CE` : String(y);
export function refresh() { // newer library text reaches books already on the shelf. Nothing the person wrote is touched
  for (const b of all()) { const x = b.m === 'ok' && inLibrary(b); if (x) { for (const [k, v] of Object.entries({ lib: x.id, d: x.d, why: x.why, note: x.note, warn: x.warn, tr: x.tr })) if (v) b[k] = v; else delete b[k]; b.g ||= x.g; } }
}
export const inLibrary = x => { const l = (S.bl || []).filter(b => titled(b, x) && byOk(b.by, x.by) !== false); return l.length > 1 ? l.find(b => byOk(b.by, x.by)) : l[0]; }; // two books can share a title
export const isbn = s => { const x = String(s || '').replace(/[^\dXx]/g, '').toUpperCase(); return /^(97[89]\d{10}|\d{9}[\dX])$/.test(x) ? x : ''; };
export function readings(line) { // every way a typed line could split into title and author
  const s = line.trim(), out = [], put = (t, by) => t.trim() && out.push({ t: t.trim(), by: (by || '').trim() });
  let i = s.toLowerCase().lastIndexOf(' by '); if (i > 0 && s.length - i > 6) put(s.slice(0, i), s.slice(i + 4));
  let m = /^(.+?)\s+[-–—|]\s+(.+)$/.exec(s) || /^(.+?)\t+(.+)$/.exec(s); if (m) { put(m[1], m[2]); put(m[2], m[1]); }
  i = s.lastIndexOf(','); if (i > 0) put(s.slice(0, i), s.slice(i + 1));
  put(s); return out;
}
const latin = s => /[a-z]/i.test(s || '');
const roman = d => { // the most common spelling of a name the catalogue keeps in another alphabet
  const names = (d.author_alternative_name || []).filter(a => latin(a) && !/[^\u0000-\u024f’]/.test(a)), sur = a => norm(a.includes(',') ? a.split(',')[0] : a.trim().split(/\s+/).at(-1)), c = {}; names.forEach(a => { c[sur(a)] = (c[sur(a)] || 0) + 1; });
  return names.filter(a => /^\p{Lu}[\p{L}'’-]+(?: \p{L}[\p{L}.'’-]*){1,2}$/u.test(a)).sort((a, b) => c[sur(b)] - c[sur(a)] || a.split(' ').length - b.split(' ').length || a.length - b.length)[0] || d.author_name[0];
};
export function choices(docs) { // Open Library's answer, in our words, English edition first
  return (docs || []).map(d => {
    const e = d.editions?.docs?.[0], en = e && (!e.language || e.language.includes('eng')) ? e : null, clean = s => String(s || '').replace(/\s+/g, ' ').trim();
    return { t: clean(en?.title || d.title), alt: clean(d.title), by: clean((d.author_name || []).slice(0, 2).map((a, i) => latin(a) || i ? a : roman(d)).join(' and ')), also: (d.author_alternative_name || []).filter(latin).map(norm).join('|').slice(0, 1500), y: num(d.first_publish_year, -3000, 2100), p: num(d.number_of_pages_median, 1, 9999), c: num(en?.cover_i || d.cover_i, 1, 1e12), key: /^\/works\/OL\d+W$/.test(d.key) ? d.key : '', n: d.edition_count || 1 };
  }).filter(x => x.t);
}
export function match(ways, list, code) { // { sure } or { ask: up to five }
  if (code) return list.length === 1 ? { sure: list[0] } : { ask: list.slice(0, 5) };
  const title = (w, x) => [head(x.t), head(x.alt)].includes(head(w.t)), by = (w, x) => (x.also && last(w.by).length > 2 && x.also.includes(last(w.by))) || (latin(x.by) ? byOk(w.by, x.by) : null);
  const good = list.filter(x => ways.some(w => w.by && title(w, x) && by(w, x))).sort((a, b) => b.n - a.n);
  if (good.length) return { sure: good[0] };
  const foreign = list.filter(x => !latin(x.by) && x.n >= 20 && ways.some(w => title(w, x))).sort((a, b) => b.n - a.n)[0];
  if (foreign) { const w = ways.find(w => w.by && title(w, foreign)); return { sure: { ...foreign, by: w?.by || foreign.by } }; }
  const plain = list.filter(x => title(ways.at(-1), x)).sort((a, b) => b.n - a.n), rival = plain.find(x => byOk(x.by, plain[0].by) === false);
  if (plain[0]?.n >= 8 && (!rival || plain[0].n >= rival.n * 4)) return { sure: plain[0] };
  return { ask: [...new Set([...plain, ...list])].slice(0, 5) };
}
export async function lookup(raw) { // tries the whole line, then the title alone
  const code = isbn(raw), ways = readings(raw); let list = await search(raw.replace(/ by /i, ' ')), m = match(ways, list, code); if (m.sure || code) return m;
  for (const t of [...new Set(ways.filter(w => w.by).map(w => w.t))].slice(0, 2)) { await new Promise(r => setTimeout(r, 1000)); list = [...list, ...(await search(t)).filter(x => !list.some(y => y.key === x.key))]; m = match(ways, list); if (m.sure) return m; }
  return m;
}
export async function search(q) { // asks the public catalogue. Only the words being looked up are sent
  const code = isbn(q), f = 'key,title,author_name,first_publish_year,number_of_pages_median,cover_i,edition_count,author_alternative_name,editions,editions.title,editions.cover_i,editions.language';
  const r = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(code ? 'isbn:' + code : q.replace(/[:"“”()[\]{}~^*?!+&|\\/]|(^|\s)[-–—]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim())}&fields=${f}&lang=en&limit=8`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(15000) });
  if (!r.ok) throw Error('busy'); return choices((await r.json()).docs);
}

// ---- adding ----
export function enrich(b) { // adds the library's reason, difficulty and best translation when it knows the book
  const x = inLibrary(b); if (!x) return b;
  Object.assign(b, { lib: x.id, g: b.g || x.g, d: x.d, why: x.why, note: x.note, warn: x.warn, tr: x.tr, from: x.from, y: x.y, by: x.by, t: x.t }); b.p ||= x.p; b.c ||= x.c; return b;
}
export function add(x, st = 'unread') {
  const now = new Date().toISOString(), b = { id: 'b-' + uid(), t: x.t, by: x.by || '', y: x.y || null, p: x.p || null, c: x.c || null, key: x.key || '', st: 'unread', slot: null, page: 0, start: null, reads: [], notes: [], mem: ['', '', ''], due: null, round: 0, m: x.m || 'ok', raw: x.raw, owned: x.owned !== false, created: now, updated: now };
  S.books[b.id] = enrich(b); if (st === 'finished') markRead(b, x); return b;
}
export function markRead(b, x = {}) { // read before the app knew about it
  b.st = 'finished'; b.slot = null; touch(b); b.page = b.p || b.page;
  return addLog({ k: 'book', t: b.t, by: b.by, y: b.y }, x.date || null, x.date ? 'done' : 'seen', { book: b.id, c: b.c, rating: x.rating || null, review: x.review || '' });
}
export function settle(b, x) { // fills a typed entry with the matched book. Returns false when it turned out to be a copy
  const twin = have(x, b);
  if (twin && !b.notes.length && !b.page && !logs().some(l => l.book === b.id)) { delete S.books[b.id]; return false; }
  Object.assign(b, { t: x.t, by: latin(x.by) ? x.by : b.by || x.by, y: x.y || b.y, c: x.c || b.c, key: x.key || '', m: 'ok' }); b.p ||= x.p || null; if (b.cand) delete b.aka; delete b.cand; delete b.raw; sync(touch(enrich(b))); return true;
}
export const sync = b => { for (const l of logs()) if (l.book === b.id) Object.assign(l, { t: b.t, by: b.by, y: b.y, c: b.c }); };
export function addLines(text) { // one book per line. "(read)" at the end marks one as read
  let added = 0, dup = 0;
  for (let s of text.split(/\r?\n/)) {
    s = s.trim().replace(/^(?:\d{1,3}[.)]\s+|[-*•–—]\s+|\[[ x]?\]\s*)/i, '').replace(/^["“](.*)["”]$/, '$1').trim(); if (!s) continue;
    const r = /\s*[([]\s*(?:already\s+)?(?:read|finished)\s*[)\]]\s*$|\s+[-–—]\s+(?:already\s+)?(?:read|finished)\s*$/i.exec(s); if (r) s = s.slice(0, r.index).trim(); if (!s) continue;
    const ways = readings(s), known = ways.map(inLibrary).find(Boolean), code = isbn(s), t = known || ways[0];
    const old = ways.map(w => have(w)).find(Boolean) || (known && have(known)) || (code && all().find(b => b.raw === code)); if (old) { if (mine(old)) dup++; else { old.owned = true; if (r) markRead(old); touch(old); added++; } continue; }
    add(known ? { ...known, key: '' } : { t: code ? 'ISBN ' + code : t.t, by: code ? '' : t.by, m: 'wait', raw: code || s }, r ? 'finished' : 'unread'); added++;
  }
  return { added, dup };
}
export const SAID = { loved: 'Loved it', okay: 'It was okay', no: 'Not for me' };
export function readShelf(text) { // a private list made for this person: { app: 'marque-books', books: [...] }
  let x; try { x = JSON.parse(text); } catch { return null; } if (x?.app !== 'marque-books' || !Array.isArray(x.books)) return null;
  const s = (v, n = 200) => typeof v === 'string' ? v.trim().slice(0, n) : '', many = v => Array.isArray(v) ? v : [], n = b => ({ t: s(b.t), by: s(b.by), y: b.y ? num(b.y, -3000, 2100) : null, p: num(b.p, 1, 9999), c: num(b.c, 1, 1e12) });
  return x.books.filter(b => s(b?.t)).map(b => ({ ...n(b), g: s(b.g), lang: s(b.lang, 30), aka: many(b.aka).map(a => s(a)).filter(Boolean), op: SAID[b.op] ? b.op : '', st: ['finished', 'dropped'].includes(b.st) ? b.st : 'unread', ask: many(b.ask).filter(a => s(a?.t)).map(a => ({ ...n(a), key: '' })) }));
}
export function addShelf(list) { // owned books with a status. They're tracked, and never used to guess what the person likes
  const r = { added: 0, dup: 0, filled: 0 }, set = (b, st) => { if (st === 'finished') markRead(b); else if (st === 'dropped') { drop(b); b.quiet = true; } };
  for (const x of list) {
    const old = have(x);
    if (old) { // what's already here stays. Only a book nobody has touched takes the status from the list
      const blank = old.st === 'unread' && !old.page && !old.notes.length && !logs().some(l => l.book === old.id), wish = !mine(old); if (wish) old.owned = true;
      for (const k of ['p', 'c', 'op', 'lang']) if (!old[k] && x[k]) old[k] = x[k]; if (!old.aka?.length && x.aka.length) old.aka = x.aka;
      if (blank && x.st !== 'unread') { set(old, x.st); r.filled++; } else if (wish) r.added++; else r.dup++; sync(touch(old)); continue;
    }
    const b = add({ ...x, key: '', m: x.ask.length ? 'ask' : 'ok' }); Object.assign(b, { t: x.t, by: x.by || b.by, y: x.y || b.y, g: x.g || b.g });
    for (const k of ['lang', 'op']) if (x[k]) b[k] = x[k]; if (x.aka.length) b.aka = x.aka; if (x.ask.length) { b.cand = x.ask; b.raw = x.t; }
    set(b, x.st); r.added++;
  }
  return r;
}
export async function covers(b) { // pictures of other editions, to choose from
  const q = [b.lang && b.aka?.[0] || b.t, (b.by || '').split(/,| and /)[0]].join(' '), r = (await search(q)).filter(x => alike({ ...b, by: '' }, x)).slice(0, 3), ids = r.map(x => x.c);
  if (r[0]?.key) try { const e = await fetch(`https://openlibrary.org${r[0].key}/editions.json?limit=100`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(15000) }).then(x => x.json()); ids.push(...(e.entries || []).filter(x => !x.languages || x.languages.some(l => /eng|hin/.test(l.key))).map(x => x.covers?.[0])); } catch { /* the first ones will do */ }
  return [...new Set(ids.filter(x => Number.isInteger(x) && x > 0))].slice(0, 12);
}
export function addRows(rows) { // a spreadsheet, including Goodreads' own export
  let added = 0, dup = 0;
  for (const r of rows) {
    const t = (r.title || r.name || r.book || '').replace(/\s*\([^()]*#[^()]*\)\s*$/, '').trim(); if (!t) continue;
    const by = (r.author || r.authors || r.by || '').trim(), shelf = (r.exclusiveshelf || r.status || r.shelf || '').toLowerCase(), code = isbn(r.isbn13) || isbn(r.isbn);
    const old = have({ t, by }); if (old && (mine(old) || /to-read|want/.test(shelf))) { dup++; continue; }
    const date = (r.dateread || r.datefinished || '').replace(/\//g, '-'), rate = +(r.myrating || r.rating), read = /^(read|finished|completed|done)$/.test(shelf.trim()), known = inLibrary({ t, by });
    const ok = /^\d{4}-\d\d-\d\d$/.test(date) && date <= today(); if (old) { old.owned = true; if (read) markRead(old, { date: ok ? date : null, rating: rate >= .5 && rate <= 5 ? rate : null, review: r.myreview || '' }); touch(old); added++; continue; }
    add({ ...(known || { t, by, m: 'wait', raw: code || [t, by].filter(Boolean).join(' by ') }), key: '', p: num(r.numberofpages || r.pages, 1, 9999) || known?.p, y: known?.y || num(r.originalpublicationyear || r.year || r.yearpublished, -3000, 2100), owned: !/to-read|want/.test(shelf), date: ok ? date : null, rating: rate >= .5 && rate <= 5 ? rate : null, review: r.myreview || '' }, read ? 'finished' : 'unread'); added++;
  }
  return { added, dup };
}

// ---- reading ----
export function start(b, page = 0, slot) {
  const cur = reading().filter(x => x !== b); slot ||= cur.some(x => x.slot === 1) ? 2 : 1;
  for (const x of cur) if (x.slot === slot) setAside(x);
  if (b.st !== 'reading') { b.start = today(); if (b.st === 'finished') { b.page = 0; b.due = null; } }
  b.st = 'reading'; b.owned = true; b.slot = slot; b.page = num(page, 0, b.p || 9999) ?? 0; touch(b);
}
export function setAside(b) { b.st = 'unread'; b.slot = null; stopTimer(b); tidy(); touch(b); } // the page is kept
export function swapMain(b) { for (const x of reading()) x.slot = x === b ? 1 : 2; }
export function drop(b) { delete b.quiet; b.st = 'dropped'; b.slot = null; stopTimer(b); tidy(); touch(b); }
function tidy() { const r = reading(); r.forEach((b, i) => { if (i > 1) { b.st = 'unread'; b.slot = null; } else b.slot = i + 1; }); }
export function repair() { // after joining a backup: never more than one main and one second book
  const r = reading().sort((a, b) => (a.slot || 9) - (b.slot || 9) || (a.updated > b.updated ? -1 : 1)); r.forEach((b, i) => { if (i > 1) { b.st = 'unread'; b.slot = null; } else b.slot = i + 1; });
  if (S.kv.timer && S.books[S.kv.timer.b]?.st !== 'reading') S.kv.timer = null;
}
const stopTimer = b => { if (S.kv.timer?.b === b.id) S.kv.timer = null; };
export function setPage(b, page, min = 0) { // one line a day for each book. Going back is a correction
  page = num(page, 0, b.p || 9999); if (page === null) return false; min = num(min, 0, 1440) || 0;
  const d = today(), was = b.page; let e = b.reads.find(x => x.d === d);
  if (!e && (page > was || min)) b.reads.push(e = { d, from: was, to: was, min: 0, tp: 0 });
  if (e) { e.to = page; if (e.to < e.from) e.from = e.to; if (min) { e.min += min; e.tp += Math.max(0, page - was); } e.tp = Math.min(e.tp, e.to - e.from); if (e.to === e.from && !e.min) b.reads = b.reads.filter(x => x !== e); }
  b.page = page; touch(b); return true;
}
export function finish(b) {
  if (b.p) setPage(b, b.p); const again = logs().some(l => l.book === b.id);
  b.st = 'finished'; b.slot = null; stopTimer(b); tidy(); touch(b);
  return addLog({ k: 'book', t: b.t, by: b.by, y: b.y }, today(), 'done', { book: b.id, c: b.c, rewatch: again || undefined });
}
export function unfinish(l) { // its history entry was removed
  const b = S.books[l.book]; if (!b || b.st !== 'finished' || logs().some(x => x.book === b.id)) return;
  if (l.status === 'done' && b.start && reading().length < 2) { b.st = 'reading'; b.slot = reading().some(x => x !== b && x.slot === 1) ? 2 : 1; } else b.st = 'unread'; touch(b);
}

// ---- pace ----
const GUESS = { Easy: 1.1, Medium: 1.3, Demanding: 1.9 };
export function perPage(b) { // minutes a page takes: measured once the timer has enough to go on
  const t = b.reads.reduce((a, e) => e.min && e.tp ? [a[0] + e.min, a[1] + e.tp] : a, [0, 0]);
  return t[0] >= 20 && t[1] >= 10 ? Math.min(8, Math.max(.3, t[0] / t[1])) : GUESS[b.d] || 1.3;
}
const minutes = (b, e) => e.min + Math.max(0, e.to - e.from - e.tp) * perPage(b);
export const minutesOn = d => Math.round(all().reduce((a, b) => a + b.reads.filter(e => e.d === d).reduce((x, e) => x + minutes(b, e), 0), 0));
export const goalPages = b => Math.max(1, Math.round(cfg().goal / perPage(b)));
export const resting = d => ['busy', 'paused'].includes(S.days[d]?.mode) && S.days[d].must !== 'book' || S.days[d]?.mode === 'paused' || !!(S.kv.pause && d >= S.kv.pause.from);
export const left = (d = today()) => reading().length && !resting(d) ? Math.max(0, cfg().goal - minutesOn(d)) : 0; // minutes still to read today
function counted(from, now, hit) { let n = 0; for (let d = from; d <= now; d = plus(d, 1)) if (hit.has(d) || (d !== now && !resting(d))) n++; return n; }
export function pace(b, now = today()) { // missed days count, so the finish date moves. Busy and paused days don't
  const from = [b.start || now, plus(now, -20)].sort().at(-1), rs = b.reads.filter(e => e.d >= from && e.d <= now && e.to > e.from), hit = new Set(rs.map(e => e.d));
  if (hit.size < 3) return { per: goalPages(b), real: false };
  return { per: Math.max(.5, rs.reduce((a, e) => a + e.to - e.from, 0) / counted(from, now, hit)), real: true };
}
export function ends(b, now = today()) {
  if (!b.p || b.page >= b.p) return null; const p = S.kv.pause; if (p && !p.until) return null;
  const read = b.reads.some(e => e.d === now && e.to > e.from), n = Math.ceil((b.p - b.page) / pace(b, now).per);
  return plus(p?.until ? p.until : read || resting(now) ? now : plus(now, -1), n);
}
export function newGoal(now = today()) { // only ever a suggestion, at most every two weeks
  const c = cfg(); if (S.kv.pause || (c.asked && plus(c.asked, 14) > now)) return null;
  const from = plus(now, -13), days = [...new Set(all().flatMap(b => b.reads.filter(e => e.d >= from && e.d <= now).map(e => e.d)))].sort();
  if (days.length < 4 || days[0] > plus(now, -6)) return null;
  const avg = days.reduce((a, d) => a + minutesOn(d), 0) / days.length, to = Math.min(90, Math.max(5, Math.round(avg / 5) * 5));
  return avg > c.goal * 1.35 || avg < c.goal * .65 ? (to === c.goal ? null : to) : null;
}
export const reads = () => all().flatMap(b => b.reads).filter(r => r.d >= START); // the ones that count, from Day 1
export const pagesRead = () => reads().reduce((x, e) => x + e.to - e.from, 0);

// ---- remembering ----
export function setMem(b, i, text) { b.mem[i] = text; if (b.mem.some(x => x.trim())) { if (!b.due && !b.round) b.due = plus(today(), 21); } else b.due = null; touch(b); }
export const due = (now = today()) => all().filter(b => b.st === 'finished' && b.due && b.due <= now && b.mem.some(x => x.trim())).sort((a, b) => a.due < b.due ? -1 : 1)[0];
export function recalled(b) { b.round++; b.due = b.round === 1 ? plus(today(), 60) : null; touch(b); } // three weeks, then two months later

// ---- joining a backup ----
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
export const valid = b => b && typeof b.t === 'string' && b.t && ['unread', 'reading', 'finished', 'dropped'].includes(b.st) && Number.isInteger(b.page) && b.page >= 0 && (b.p === null || (Number.isInteger(b.p) && b.p > 0)) && Array.isArray(b.reads) && b.reads.every(e => /^\d{4}-\d\d-\d\d$/.test(e?.d) && Number.isFinite(e.from) && Number.isFinite(e.to) && Number.isFinite(e.min) && Number.isFinite(e.tp)) && Array.isArray(b.notes) && b.notes.every(n => n?.id && typeof n.t === 'string') && Array.isArray(b.mem) && b.mem.length === 3 && b.mem.every(x => typeof x === 'string') && (b.aka === undefined || (Array.isArray(b.aka) && b.aka.every(x => typeof x === 'string'))) && (b.img === undefined || PHOTO.test(b.img));
export function merge(theirs) { // returns old id -> kept id. The newer copy wins; notes and reading days from both are kept
  const ids = {};
  for (const x of Object.values(theirs)) {
    const mine = S.books[x.id] || have(x); if (!mine) { S.books[x.id] = x; ids[x.id] = x.id; continue; }
    const [a, b] = (x.updated || '') > (mine.updated || '') ? [x, mine] : [mine, x], join = (k, by) => [...a[k], ...b[k].filter(q => !a[k].some(r => r[by] === q[by]))];
    S.books[mine.id] = { ...a, id: mine.id, notes: join('notes', 'id'), reads: join('reads', 'd').sort((p, q) => p.d < q.d ? -1 : 1), mem: a.mem.some(Boolean) ? a.mem : b.mem }; ids[x.id] = mine.id;
  }
  return ids;
}
