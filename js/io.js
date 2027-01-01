// Backup, restore, spreadsheet, Letterboxd in and out. Everything happens on the device.
import { S, SCHEMA, copy, put, commit, snapshot } from './store.js';
import { logs, norm, today, uid, defaults, ensure } from './plan.js';
import { valid, merge, repair, all } from './books.js';

export async function give(name, text, type) { // share sheet on iPhone, download elsewhere
  const f = text instanceof Blob ? new File([text], name, { type }) : new File([text], name, { type });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) {
    try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true;
}
export const backup = () => JSON.stringify({ app: 'six-a-day', schema: SCHEMA, exported: new Date().toISOString(), library: S.libInfo?.version, ...copy() }, null, 1);

const obj = x => x && typeof x === 'object' && !Array.isArray(x);
const day = d => /^\d{4}-\d\d-\d\d$/.test(d);
export function readBackup(text) {
  let b; try { b = JSON.parse(text); } catch { throw Error('That file isn\'t a backup from this app.'); }
  if (b?.app === 'marque-books') throw Error('That\'s your list of books. Add it in Books: My books, Add a list, Choose a file.');
  if (b?.app !== 'six-a-day' || !obj(b.log) || !obj(b.kv) || !obj(b.days) || !obj(b.recs)) throw Error('That file isn\'t a backup from this app.');
  if (b.schema > SCHEMA) throw Error('That backup is from a newer version. Update the app first.');
  for (const [id, l] of Object.entries(b.log)) if (l?.id !== id || !l.t || !l.k || (l.date && !day(l.date)) || (l.rating != null && !(l.rating >= 0.5 && l.rating <= 5))) throw Error('One entry in that backup is damaged, so nothing was changed.');
  for (const [d, x] of Object.entries(b.days)) if (!day(d) || !Array.isArray(x?.picks)) throw Error('One day in that backup is damaged, so nothing was changed.');
  if (b.books !== undefined && !obj(b.books)) throw Error('The books in that backup are damaged, so nothing was changed.');
  for (const [id, x] of Object.entries(b.books || {})) if (x?.id !== id || !valid(x)) throw Error('One book in that backup is damaged, so nothing was changed.');
  return b;
}
export async function restore(b, mode) {
  await snapshot('Before restoring a backup');
  const old = copy();
  try {
    if (mode === 'replace') put({ kv: b.kv, log: b.log, days: b.days, recs: b.recs, books: b.books });
    else {
      const libs = new Map(logs().filter(l => l.lib).map(l => [l.lib, l]));
      const ids = merge(b.books || {}); for (const l of Object.values(b.log)) if (l.book) l.book = ids[l.book] || l.book;
      for (const l of Object.values(b.log)) {
        if (l.book && !S.log[l.id] && logs().some(x => x.book === l.book && x.date === l.date)) continue;
        const mine = S.log[l.id] || (l.lib && libs.get(l.lib));
        if (!mine) S.log[l.id] = l;
        else if ((l.updated || '') > (mine.updated || '')) { delete S.log[mine.id]; S.log[l.id] = l; }
      }
      for (const [k, v] of Object.entries(b.recs)) S.recs[k] ??= v;
      for (const [k, v] of Object.entries(b.days)) if (k < today()) S.days[k] ??= v;
      S.kv.taste = { ...b.kv.taste, ...S.kv.taste }; S.kv.no = [...new Set([...(S.kv.no || []), ...(b.kv.no || [])])];
      if (b.kv.settings?.setup) S.kv.settings.setup = true;
    }
    defaults(); repair(); tidyPasted(); ensure(); await commit();
  } catch (e) { put(old); await commit().catch(() => {}); throw e; }
}

const cell = v => { v = v == null ? '' : String(v); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
export const sheet = () => '\ufeff' + [['Date', 'Kind', 'Title', 'By', 'Year', 'Minutes', 'Status', 'Rating', 'Review', 'Notes', 'Recommended by', 'Link'], ...logs().sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1).map(l => [l.date, l.k, l.t, l.by, l.y, l.min, l.status === 'seen' ? 'Seen before' : 'Finished', l.rating, l.review, Object.values(l.answers || {}).filter(Boolean).join(' | '), l.from, l.url]), ...all().filter(b => b.st !== 'finished').map(b => ['', 'book', b.t, b.by, b.y, '', { unread: 'Not read yet', reading: `Reading, page ${b.page}${b.p ? ' of ' + b.p : ''}`, dropped: 'Dropped' }[b.st], '', '', b.notes.map(n => (n.p ? 'p. ' + n.p + ': ' : '') + n.t).join(' | '), '', ''])].map(r => r.map(cell).join(',')).join('\r\n');

// Letterboxd wants quotes inside a quoted field escaped with a backslash.
const lb = v => { v = v == null ? '' : String(v).replace(/\r\n?/g, '\n'); return /[",\n\\]/.test(v) ? '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"' : v; };
export const films = () => logs().filter(l => l.k === 'film' && l.status === 'done');
export const letterboxd = () => [['tmdbID', 'imdbID', 'Title', 'Year', 'Directors', 'Rating', 'WatchedDate', 'Rewatch', 'Review'], ...films().map(l => [l.ids?.tmdb, l.ids?.imdb, l.t, l.y, /,.*\d{4}/.test(l.by) ? '' : l.by.replace(/ and /g, ', '), l.rating, l.date, l.rewatch ? 'true' : '', l.review])].map(r => r.map(lb).join(',')).join('\n');

export function csv(text) { // accepts "" and \" escapes
  const rows = []; let row = [], c = '', q = false; text = text.replace(/^\ufeff/, '');
  for (let i = 0; i < text.length; i++) {
    const x = text[i];
    if (q) { if (x === '"' && text[i + 1] === '"') { c += '"'; i++; } else if (x === '\\' && text[i + 1] === '"') { c += '"'; i++; } else if (x === '"') q = false; else c += x; }
    else if (x === '"') q = true; else if (x === ',') { row.push(c); c = ''; } else if (x === '\n' || x === '\r') { if (x === '\r' && text[i + 1] === '\n') i++; row.push(c); c = ''; if (row.length > 1 || row[0]) rows.push(row); row = []; } else c += x;
  }
  row.push(c); if (row.length > 1 || row[0]) rows.push(row);
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/[^a-z0-9]/g, ''));
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}
async function unzip(buf) {
  const v = new DataView(buf), out = {}, dec = new TextDecoder(); let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('That ZIP file can\'t be read.');
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n--;) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true), name = dec.decode(new Uint8Array(buf, p + 46, nl));
    if (/^(watched|ratings|diary|reviews)\.csv$/.test(name)) {
      const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = new Uint8Array(buf, s, size);
      out[name] = how === 0 ? dec.decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    p += 46 + nl + xl + cl;
  }
  return out;
}
export async function readLetterboxd(f) {
  const buf = await f.arrayBuffer(), zip = new Uint8Array(buf, 0, Math.min(2, buf.byteLength)).join() === '80,75';
  const files = zip ? await unzip(buf) : { [f.name]: new TextDecoder().decode(buf) };
  if (!Object.keys(files).length) throw Error('I couldn\'t find watched, diary, ratings or reviews files in there.');
  const m = new Map(), order = ['watched.csv', 'ratings.csv', 'diary.csv', 'reviews.csv'];
  for (const n of Object.keys(files).sort((a, b) => order.indexOf(a) - order.indexOf(b))) for (const r of csv(files[n])) {
    const t = r.name || r.title, y = +(r.year) || null; if (!t) continue;
    const date = day(r.watcheddate || '') ? r.watcheddate : null, key = norm(t) + y;
    let list = m.get(key); if (!list) m.set(key, list = [{ t, y }]);
    let x = list.find(z => z.date === date) || list.find(z => !z.date); if (!x) list.push(x = { t, y });
    if (date) x.date = date;
    const rate = +r.rating; if (rate >= 0.5 && rate <= 5) x.rating = rate;
    if (r.review) x.review = r.review; if (/yes|true/i.test(r.rewatch || '')) x.rewatch = true;
  }
  const all = [...m.values()].flat();
  if (!all.length) throw Error('That file has no films I can read. I need Letterboxd\'s export, or a file with Name and Year columns.');
  return all;
}
// One pasted line: drops list numbers, bullets, quotes and stars, and reads a year at the end.
export function line(x) {
  x = x.trim().replace(/^(?:\d{1,3}[.)]\s+|[-*•–—]\s+)/, '').replace(/[\s★½]+$/, '').replace(/^["“](.*)["”]$/, '$1');
  const m = /^(.*?)[\s,([–—-]*\b((?:19|20)\d\d)[)\]]?$/.exec(x);
  return m && m[1].trim() && +m[2] <= new Date().getFullYear() + 1 ? { t: m[1].trim(), y: +m[2] } : { t: x, y: null };
}
function known(r) { // the library title a pasted line means: a film first, then a series, then an album
  const n = norm(r.t), near = i => norm(i.t) === n && (!r.y || !i.y || Math.abs(i.y - r.y) <= 1), all = Object.values(S.lib.items);
  const f = all.find(i => i.k === 'film' && near(i)); if (f) return { k: 'film', i: f };
  if (S.lib.series.some(s => norm(s.t) === n)) return { k: 'series' };
  const a = all.find(i => i.k === 'album' && near(i)); return a ? { k: 'album', i: a } : { k: 'film' };
}
export function tidyPasted() { // re-reads titles pasted before the reader improved. Safe to run any number of times.
  let n = 0;
  for (const l of logs()) if (l.src === 'pasted') {
    const r = line(l.t + (l.y ? ' ' + l.y : '')), m = known(r); if (!r.t || (r.t === l.t && m.k === l.k)) continue;
    const free = m.i && !logs().some(x => x !== l && x.lib === m.i.id);
    Object.assign(l, { t: r.t, y: r.y || m.i?.y || null, k: m.k, lib: free ? m.i.id : null, tags: m.i?.tags || l.tags, by: m.i?.by || l.by, ids: m.i?.ids }); n++;
  }
  return n;
}
export function addFilms(list, src) { // skips anything already logged on the same date
  let n = 0; const byT = new Map(); for (const l of logs()) if (l.k === 'film') byT.set(norm(l.t) + (l.y || ''), [...(byT.get(norm(l.t) + (l.y || '')) || []), l]);
  for (const f of list) {
    const key = norm(f.t) + (f.y || ''), have = byT.get(key) || [];
    if (have.some(l => !f.date || l.date === f.date)) continue;
    const lib = Object.values(S.lib.items).find(i => i.k === 'film' && norm(i.t) === norm(f.t) && (!f.y || Math.abs(i.y - f.y) <= 1));
    const id = 'l-' + uid() + n, now = new Date().toISOString();
    const l = S.log[id] = { id, lib: lib && !have.length ? lib.id : null, k: 'film', t: f.t, by: lib?.by || '', y: f.y || lib?.y || null, min: lib?.min || null, at: '', url: lib?.url || '', art: '', tags: lib?.tags || [], ids: lib?.ids, date: f.date || null, status: f.date ? 'done' : 'seen', rating: f.rating || null, answers: {}, review: f.review || '', rewatch: f.rewatch, src, created: now, updated: now };
    byT.set(key, [...have, l]); n++;
  }
  return n;
}
