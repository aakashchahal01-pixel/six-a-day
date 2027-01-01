// Personal data. Lives only in this browser's IndexedDB and is never sent anywhere.
// S holds everything in memory; commit() writes only the records that changed, in one transaction.
const DB = 'six-a-day', STORES = ['kv', 'log', 'days', 'recs', 'books'];
export const S = { kv: {}, log: {}, days: {}, recs: {}, books: {}, lib: null, bl: [] };
export const SCHEMA = 2; // 2 added books. Backups from 1 still open
let db, saved = new Map(), chain = Promise.resolve();

const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export async function open() {
  db = await new Promise((ok, no) => {
    const r = indexedDB.open(DB, 2); // 2 only adds the books store; nothing existing is touched
    r.onupgradeneeded = () => { for (const s of [...STORES, 'files']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  });
  db.onversionchange = () => db.close();
  const t = db.transaction(STORES);
  for (const s of STORES) {
    const st = t.objectStore(s), [k, v] = await Promise.all([wrap(st.getAllKeys()), wrap(st.getAll())]);
    k.forEach((key, i) => { S[s][key] = v[i]; saved.set(s + '/' + key, JSON.stringify(v[i])); });
  }
  S.kv.schema = SCHEMA;
}

export function commit() {
  const puts = [], dels = [], seen = new Set();
  for (const s of STORES) for (const [k, v] of Object.entries(S[s])) {
    if (v === undefined) continue;
    const key = s + '/' + k, j = JSON.stringify(v); seen.add(key);
    if (saved.get(key) !== j) puts.push([s, k, j]);
  }
  for (const key of saved.keys()) if (!seen.has(key)) dels.push(key);
  if (!puts.length && !dels.length) return chain;
  const before = new Map([...puts.map(([s, k]) => s + '/' + k), ...dels].map(k => [k, saved.get(k)]));
  puts.forEach(([s, k, j]) => saved.set(s + '/' + k, j)); dels.forEach(k => saved.delete(k));
  const run = new Promise((ok, no) => {
    const t = db.transaction(STORES, 'readwrite');
    for (const [s, k, j] of puts) t.objectStore(s).put(JSON.parse(j), k);
    for (const key of dels) { const i = key.indexOf('/'); t.objectStore(key.slice(0, i)).delete(key.slice(i + 1)); }
    t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error);
  }).catch(e => { // not written: remember that, so the next commit tries again
    before.forEach((v, k) => v === undefined ? saved.delete(k) : saved.set(k, v));
    window.dispatchEvent(new CustomEvent('savefailed', { detail: String(e?.message || e) })); throw e;
  });
  chain = run.catch(() => {}); return run;
}

export const copy = () => JSON.parse(JSON.stringify({ kv: S.kv, log: S.log, days: S.days, recs: S.recs, books: S.books }));
export const put = c => { for (const s of STORES) if (c[s]) S[s] = c[s]; }; // a copy from before books leaves the books alone

// Larger blobs that are not part of the backup: the downloaded library and safety snapshots.
export const file = {
  get: k => wrap(db.transaction('files').objectStore('files').get(k)),
  set: (k, v) => new Promise((ok, no) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error); }),
  del: k => new Promise((ok, no) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').delete(k); t.oncomplete = ok; t.onerror = () => no(t.error); })
};
export async function snapshot(why) {
  const list = (await file.get('snapshots')) || [];
  list.unshift({ at: new Date().toISOString(), why, data: copy() });
  await file.set('snapshots', list.slice(0, 3));
}
