// General library: downloaded beside the current one, checked in full, and only then switched.
import { S, file } from './store.js';
const KINDS = ['film', 'episode', 'video', 'article', 'album', 'podcast'];

export function check(l) {
  if (l?.schema !== 1 || !l.items || !Array.isArray(l.weeks) || !Array.isArray(l.series) || !Array.isArray(l.spares) || !Array.isArray(l.taste)) throw Error('The library file has the wrong shape');
  const ids = Object.keys(l.items); if (ids.length < 100) throw Error('The library file is too small');
  for (const id of ids) { const i = l.items[id]; if (i.id !== id || !KINDS.includes(i.k) || !i.t || !i.why || !(i.min > 0) || !/^https:\/\//.test(i.url)) throw Error('Bad item: ' + id); }
  const used = new Set();
  for (const id of [...l.weeks.flatMap(w => w.days.flat()), ...l.spares, ...l.series.flatMap(s => s.eps)]) { if (!l.items[id]) throw Error('Missing item: ' + id); if (used.has(id)) throw Error('Repeated item: ' + id); used.add(id); }
  return l;
}
export async function load() {
  const kept = await file.get('library').catch(() => null);
  if (kept) try { S.lib = check(kept.lib); S.libInfo = kept.info; return; } catch { await file.del('library').catch(() => {}); }
  const [a, b] = await Promise.all([fetch('library/library.json'), fetch('library/manifest.json')]);
  if (!a.ok || !b.ok) throw Error('The library could not be opened');
  S.lib = check(await a.json()); S.libInfo = await b.json();
}
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export async function update() { // returns 'same' or 'new'; throws without changing anything
  const m = await (await fetch('library/manifest.json?fresh=' + Date.now(), { cache: 'no-store' })).json();
  S.kv.checked = new Date().toISOString();
  if (!m.version || m.version <= S.libInfo.version) return 'same';
  const body = await (await fetch('library/library.json?v=' + encodeURIComponent(m.version), { cache: 'no-store' })).text();
  if (hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))) !== m.sha256) throw Error('The new library did not arrive whole');
  const next = check(JSON.parse(body));
  // anything already planned or logged stays available even if the new library dropped it
  const need = [...Object.values(S.days).flatMap(d => d.picks), ...(S.kv.pause?.queue || []).flatMap(d => d.picks)].map(p => p.id);
  for (const id of need) if (!next.items[id] && S.lib.items[id]) next.items[id] = S.lib.items[id];
  await file.set('library', { lib: next, info: m });
  S.lib = next; S.libInfo = m; return 'new';
}
