// The scheduled job. Finds new items from trusted sources, checks them, and writes library/new.json.
// It never touches library/library.json. No keys, no packages. One failing source never stops the others.
// Run by hand: node job/update.mjs <folder that holds library/> [--dry]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
import { lengths as realLengths } from './lengths.mjs';
import * as SRC from './sources.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DAY = 864e5, UA = { 'user-agent': 'daily-mix-library/1.0 (personal, non-commercial)' };
const LIMIT = { podcast: 3, video: 3, article: 3, album: 1, film: 1, series: 1 }, KEEP = { podcast: 260, video: 260, article: 260, album: 200, film: 200 };
const nap = ms => new Promise(r => setTimeout(r, ms));
const text = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => { const c = parseInt(n, x ? 16 : 10); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; }).replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[n])).replace(/\s+/g, ' ').trim();
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

export async function run({ root, now = new Date(), get = fetch, lengths = realLengths, src = SRC, artists, series: queue, wait = nap }) {
  const { okItem, readNew, unpack } = await import(pathToFileURL(path.join(root, 'js/library.js')).href), { norm } = await import(pathToFileURL(path.join(root, 'js/plan.js')).href);
  const base = unpack(JSON.parse(fs.readFileSync(path.join(root, 'library/library.json'), 'utf8'))), F = path.join(root, 'library/new.json');
  artists ??= JSON.parse(fs.readFileSync(path.join(HERE, 'artists.json'), 'utf8')); queue ??= JSON.parse(fs.readFileSync(path.join(HERE, 'series.json'), 'utf8'));
  let old = { items: {}, series: [], gone: [] }; if (fs.existsSync(F)) old = JSON.parse(fs.readFileSync(F, 'utf8')); // a damaged file stops the run here, and the last good copy stays online
  const on = now.toISOString().slice(0, 10), items = { ...old.items }, known = new Set(base.series.flatMap(s => [s.id, norm(s.t)])), series = (old.series || []).filter(s => !known.has(s.id) && !known.has(norm(s.t))), gone = new Set(old.gone || []), report = {}, added = {};
  const key = i => i.k + '|' + norm(i.t), main = new Set(Object.values(base.items).filter(i => i.k !== 'episode').map(key)); for (const [id, i] of Object.entries(items)) if (base.items[id] || (i.k !== 'episode' && main.has(key(i)))) delete items[id]; // the main library has it now
  for (const s of old.series || []) if (!series.includes(s)) for (const id of s.eps) delete items[id]; for (const id of base.cut || []) { if (items[id]?.k !== 'episode') delete items[id]; gone.add(id); } // and these were retired
  const names = new Set([...Object.values(base.items), ...Object.values(items)].filter(i => i.k !== 'episode').map(key)), shows = new Set([...base.series, ...series].map(s => norm(s.t)));
  const age = d => (now - new Date(d)) / DAY, ask = async (u, type = 'json', o = {}) => { for (let t = 0; ; t++) { let r; try { r = await get(u, { headers: { ...UA, ...o.headers }, signal: AbortSignal.timeout(o.ms || 30000) }); } catch (e) { if (t > 1) throw e; await wait(4000); continue; } if (r.ok) return type === 'json' ? JSON.parse(await r.text()) : r.text(); if (t > 1 || ![403, 429, 500, 502, 503].includes(r.status)) throw Error(`${new URL(u).host} answered ${r.status}`); await wait(8000 * (t + 1)); } };
  let appleAt = 0; const apple = async u => { const w = appleAt + 3200 - Date.now(); if (w > 0) await wait(w); appleAt = Date.now(); return ask(u); }; // Apple allows about 20 a minute
  const isNew = i => !base.items[i.id] && !items[i.id] && !gone.has(i.id) && !names.has(key(i));
  const add = i => { i.on = on; i.auto = 1; for (const k of ['tags']) i[k] ??= []; i.warn ??= ''; i.matter ??= ''; i.fact ??= ''; i.next ??= ''; if (!okItem(i) || (i.k !== 'episode' && !isNew(i))) return false; items[i.id] = i; if (i.k !== 'episode') names.add(key(i)); added[i.k] = (added[i.k] || 0) + 1; return true; };
  const source = async (name, fn) => { try { const n = await fn(); report[name] = { ok: true, added: n || 0 }; } catch (e) { report[name] = { ok: false, added: 0, why: String(e.message || e).slice(0, 120) }; } };
  // the source that has waited longest goes first, so no single show fills the list
  const turn = (list, name) => { const last = {}; for (const i of Object.values(items)) if (i.from2) last[i.from2] = i.on > (last[i.from2] || '') ? i.on : last[i.from2]; return [...list].sort((a, b) => (last[a[name]] || '') < (last[b[name]] || '') ? -1 : (last[a[name]] || '') > (last[b[name]] || '') ? 1 : 0); };
  const many = async (list, limit, fn) => { let n = 0, bad = 0; for (const x of list) { if (n >= limit) break; try { if (await fn(x)) n++; } catch { bad++; } } if (bad && !n && bad >= Math.min(3, list.length)) throw Error(`${bad} of ${list.length} didn't answer`); return n; };

  await Promise.all([
    source('YouTube', async () => {
      const list = turn(src.CHANNELS, 0), picks = []; let bad = 0;
      for (const [ch, by, tags, min, why] of list) {
        if (picks.length >= LIMIT.video + 4) break; let x; try { x = await ask('https://www.youtube.com/feeds/videos.xml?channel_id=' + ch, 'text'); } catch { bad++; continue; }
        const e = [...x.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => m[1]).map(s => ({ id: /<yt:videoId>([\w-]{11})</.exec(s)?.[1], t: text(/<title>([\s\S]*?)<\/title>/.exec(s)?.[1]), d: /<published>([^<]*)/.exec(s)?.[1], v: +(/views="(\d+)"/.exec(s)?.[1] || 0), short: /\/shorts\//.test(s) }))
          .filter(v => v.id && v.t && !v.short && age(v.d) >= 10 && age(v.d) < 400 && v.v >= min * 1000 && !/#shorts|trailer|livestream|\blive\b.*q&a|podcast/i.test(v.t) && isNew({ id: 'v-' + v.id, k: 'video', t: v.t })).sort((a, b) => b.v - a.v)[0];
        if (e) picks.push({ id: 'v-' + e.id, k: 'video', t: e.t.replace(/ \| (TED|TEDx.*)$/, ''), by, y: +e.d.slice(0, 4), at: 'YouTube', url: 'https://www.youtube.com/watch?v=' + e.id, art: `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`, tags: tags.split(','), why, ask: 'What would you tell someone about it?', from2: ch });
      }
      if (!picks.length) { if (bad > list.length / 2) throw Error(`${bad} of ${list.length} channels didn't answer`); return 0; }
      const len = await lengths(picks.map(p => p.id.slice(2))); let n = 0; if (!Object.values(len).some(s => s > 0)) throw Error('The player gave no lengths');
      for (const p of picks) { p.min = Math.round((len[p.id.slice(2)] || 0) / 60); if (n < LIMIT.video && p.min >= 4 && p.min <= 50 && add(p)) n++; } return n;
    }),
    source('Articles', () => many(turn(src.SITES, 0), LIMIT.article, async ([feed, at, by, tags, why]) => {
      const x = await ask(feed, 'text');
      for (const m of x.matchAll(/<(item|entry)[\s>]([\s\S]*?)<\/\1>/g)) {
        const s = m[2], body = /<content(?::encoded)?[^>]*>([\s\S]*?)<\/content/.exec(s)?.[1] || '', html = body.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), plain = text(html), words = plain.split(' ').length;
        const url = text(/<link>([^<]*)<\/link>/.exec(s)?.[1]) || /<link[^>]*rel="alternate"[^>]*href="([^"]+)"/.exec(s)?.[1] || /<link[^>]*href="([^"]+)"/.exec(s)?.[1] || '', t = text(/<title[^>]*>([\s\S]*?)<\/title>/.exec(s)?.[1]), d = text(/<(?:pubDate|published|updated)>([^<]*)/.exec(s)?.[1]);
        if (!t || !/^https:\/\//.test(url) || !(age(d) < 400) || words < 1100 || words > 9000) continue;
        if (/(read more|subscribe to (read|continue)|keep reading|paid subscribers?)[^a-z]*$/i.test(plain.slice(-60)) || /open thread|links? (for|of|roundup)|roundup|podcast|ask me anything|\bama\b|q&a|hiring|subscriber|book sale|sponsor|announc|paywall|most popular|best of|my (\d+ )?favou?rite|year in review|happy new year|housekeeping|reader survey/i.test(t)) continue;
        const i = { id: 'r-' + slug(url.replace(/^https:\/\/(www\.)?/, '').split(/[?#]/)[0]), k: 'article', t, by, y: new Date(d).getFullYear(), min: Math.max(3, Math.round(words / 230)), at, url: url.split(/[?#]/)[0], tags: tags.split(','), why, ask: 'Do you agree with it?', from2: feed };
        if (!isNew(i)) continue; await ask(i.url, 'text'); if (add(i)) return true;
      } return false;
    })),
    (async () => { // both use Apple, so they take turns
      await source('Podcasts', () => many(turn(src.SHOWS, 0), LIMIT.podcast, async ([id, by, tags, why]) => {
        const j = await apple(`https://itunes.apple.com/lookup?id=${id}&country=IN&entity=podcastEpisode&limit=40`);
        for (const r of j.results || []) {
          const min = Math.round((r.trackTimeMillis || 0) / 60000), t = text(r.trackName).replace(/^(\d+\.|#\d+:?|Ep\.? ?\d+:?|(Rethinks|Quick Thinks):) /, '').replace(/^(Rethinks|Quick Thinks): /, '').replace(/ \((classic|update|re-?release)\)$/i, ''), i = { id: 'p-' + r.trackId, k: 'podcast', t, by, y: +(r.releaseDate || '').slice(0, 4), min, at: 'Apple Podcasts', url: String(r.trackViewUrl || '').replace(/&uo=\d+/, ''), art: (r.artworkUrl600 || r.artworkUrl160 || '').replace(/\/\d+x\d+/, '/300x300'), warn2: r.contentAdvisoryRating === 'Explicit' ? 'Explicit language' : '', tags: tags.split(','), why, ask: 'Which part will you retell?', from2: id };
          if (r.wrapperType !== 'podcastEpisode' || min < 12 || min > 95 || !(age(r.releaseDate) < 300) || age(r.releaseDate) < 0 || /trailer|bonus|preview|introducing|coming soon|announcement|live show|ask us|mailbag|feed drop|\bpart (two|2|three|3)\b|encore|subscriber|years of|anniversary|behind the scenes|update/i.test(t) || !isNew(i)) continue;
          if (add(i)) return true;
        } return false;
      }));
      await source('Albums', async () => {
        const list = Object.entries(artists), by = Object.fromEntries(list.map(([n, a]) => [a.id, n])), pool = [];
        for (let i = 0; i < list.length; i += 20) { const j = await apple(`https://itunes.apple.com/lookup?id=${list.slice(i, i + 20).map(x => x[1].id).join(',')}&entity=album&sort=recent&limit=25&country=IN`); pool.push(...(j.results || []).filter(r => r.collectionType === 'Album' && by[r.artistId])); }
        const good = pool.filter(r => r.trackCount >= 7 && !/,/.test(r.artistName) && age(r.releaseDate) >= 7 && age(r.releaseDate) < 500 && !/ - (single|ep)$|deluxe|remix|instrumental|karaoke|\blive\b|anniversary|remaster|sped up|slowed|expanded|edition|demos|soundtrack|greatest hits|best of|\bmix\b|\bhits\b|collection|compilation|essentials|christmas|holiday/i.test(r.collectionName)).sort((a, b) => a.releaseDate < b.releaseDate ? 1 : -1);
        return many(good, LIMIT.album, async r => {
          const g = r.primaryGenreName || '', i = { id: 'a-' + r.collectionId, k: 'album', t: text(r.collectionName), by: text(r.artistName), y: +r.releaseDate.slice(0, 4), at: 'Apple Music', url: String(r.collectionViewUrl).split('?')[0], art: (r.artworkUrl100 || '').replace(/\/\d+x\d+/, '/300x300'), warn2: r.collectionExplicitness === 'explicit' ? 'Explicit lyrics' : '', tags: [/hip-hop|rap/i.test(g) ? 'hiphop' : /rock|alternative|indie/i.test(g) ? 'rock' : /electronic|dance/i.test(g) ? 'electronic' : /soul|r&b/i.test(g) ? 'soul' : /jazz/i.test(g) ? 'jazz' : /indian|hindi|bollywood|tamil|punjabi/i.test(g) ? 'india' : 'music'], why: `A recent album from ${text(r.artistName)}. Play it start to finish, once, before you decide.`, ask: 'Which song did you play again?', from2: 'a' + r.artistId };
          if (!isNew(i) || Object.values(items).some(x => x.from2 === i.from2 && (now - new Date(x.on)) / DAY < 20)) return false;
          const s = await apple(`https://itunes.apple.com/lookup?id=${r.collectionId}&entity=song&country=IN&limit=100`), tr = (s.results || []).filter(x => x.wrapperType === 'track'); i.min = Math.round(tr.reduce((n, x) => n + (x.trackTimeMillis || 0), 0) / 60000);
          return tr.length >= r.trackCount - 1 && i.min >= 20 && i.min <= 120 && add(i);
        });
      });
    })(),
    source('Films', async () => {
      const left = src.FILMS.filter(([q]) => !items['f-' + q] && !gone.has('f-' + q)); if (!left.length) return 0;
      const j = await ask(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${left.slice(0, 12).map(x => x[0]).join('|')}&props=labels|claims&languages=en|mul&format=json`), ent = j.entities || {}, val = (e, p) => (e?.claims?.[p] || []).filter(c => c.rank !== 'deprecated').map(c => c.mainsnak?.datavalue?.value).filter(Boolean), more = new Set();
      for (const e of Object.values(ent)) for (const p of ['P57', 'P364']) val(e, p).slice(0, 2).forEach(v => more.add(v.id));
      const l = more.size ? (await ask(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${[...more].slice(0, 50).join('|')}&props=labels&languages=en|mul&format=json`)).entities : {}, label = e => (e?.labels?.en || e?.labels?.mul)?.value || ''; let n = 0;
      for (const [q, at, tags, warn, why] of left.slice(0, 12)) {
        if (n >= LIMIT.film) break; const e = ent[q], t = label(e), y = Math.min(...val(e, 'P577').map(v => +v.time.slice(1, 5)).filter(x => x > 1900)), min = Math.round(+(val(e, 'P2047')[0]?.amount || 0)), by = val(e, 'P57').slice(0, 2).map(v => label(l[v.id])).filter(Boolean).join(' and '), nf = val(e, 'P1874')[0];
        if (!t || !isFinite(y) || !by || min < 35 || min > 240) continue;
        const f = encodeURIComponent(t), url = { Netflix: nf ? 'https://www.netflix.com/in/title/' + nf : 'https://www.netflix.com/search?q=' + f, 'Prime Video': 'https://www.primevideo.com/search?phrase=' + f, 'Apple TV': 'https://tv.apple.com/in/search?term=' + f, JioHotstar: 'https://www.hotstar.com/in/explore?search_query=' + f, MUBI: 'https://mubi.com/en/in/search/films?query=' + f }[at];
        if (add({ id: 'f-' + q, k: 'film', t, y, by, lang: label(l[val(e, 'P364')[0]?.id]).replace(/ language$/, ''), min, at, url, find: at === 'Netflix' && nf ? 0 : 1, chk: 'It should be on this service', ids: { imdb: val(e, 'P345')[0], tmdb: val(e, 'P4947')[0], lb: val(e, 'P6127')[0] }, tags: tags.split(','), warn, why, ask: 'What stayed with you?' })) n++;
      } return n;
    }),
    source('Series', async () => {
      const last = series.map(s => s.on).sort().at(-1); if (last && age(last) < 6) return 0; // one a week
      for (const s of queue.filter(s => !shows.has(norm(s.t)) && !known.has('s-' + s.id) && !gone.has('s-' + s.id))) {
        const j = await ask(`https://api.tvmaze.com/shows/${s.id}?embed=episodes`), eps = (j._embedded?.episodes || []).filter(e => e.type === 'regular' && e.airdate && age(e.airdate) >= 0 && e.runtime > 0); if (norm(j.name) !== norm(s.t) || eps.length < 3 || eps.length > 90) continue;
        const sid = 's-' + s.id, f = encodeURIComponent(s.t), url = { Netflix: /netflix\.com\/title\/\d+/.test(j.officialSite || '') ? j.officialSite.replace(/^http:/, 'https:') : 'https://www.netflix.com/search?q=' + f, 'Prime Video': 'https://www.primevideo.com/search?phrase=' + f, 'Apple TV': 'https://tv.apple.com/in/search?term=' + f, SonyLIV: 'https://www.sonyliv.com/search?q=' + f, ZEE5: 'https://www.zee5.com/search?q=' + f, JioHotstar: 'https://www.hotstar.com/in/explore?search_query=' + f }[s.at], ids = [];
        for (const [n, e] of eps.entries()) { const i = { id: `e-${sid}-${e.season}-${e.number}`, k: 'episode', t: /^Episode \d+$/.test(e.name) ? `${s.t}, episode ${e.number}` : text(e.name), by: `${s.t}, season ${e.season}, episode ${e.number}`, series: sid, s: e.season, n: e.number, lang: j.language || '', min: e.runtime, at: s.at, url, find: /\/title\//.test(url) ? 0 : 1, tags: s.tags, why: n ? `Next in ${s.t}.` : s.why, warn: n ? '' : s.warn || '', ask: 'What do you think happens next?', chk: 'It should be on this service' }; if (!add(i)) break; ids.push(i.id); }
        if (ids.length !== eps.length) { ids.forEach(id => delete items[id]); continue; }
        series.push({ id: sid, t: s.t, why: s.why, at: s.at, eps: ids, src: j.url, on }); return 1;
      } return 0;
    })
  ]);

  // trim the oldest, and remember them so they never come back
  for (const [k, max] of Object.entries(KEEP)) Object.values(items).filter(i => i.k === k).sort((a, b) => a.on < b.on ? 1 : -1).slice(max).forEach(i => { delete items[i.id]; gone.add(i.id); });
  const n = Object.values(added).reduce((a, b) => a + b, 0), out = { schema: 1, ran: now.toISOString(), added: n ? on : old.added || null, count: Object.keys(items).length, report, items, series, gone: [...gone] };
  const back = readNew(out, base); // the same reading the app does. If the app would refuse anything, nothing is published
  if (back.skipped || Object.keys(back.items).length !== out.count || back.series.length !== series.length) throw Error(`Not written: ${back.skipped} items would be refused by the app`);
  return { out, added, file: F };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2] || '.'), t = Date.now(), { out, added, file } = await run({ root });
  if (!process.argv.includes('--dry')) { fs.writeFileSync(file + '.tmp', JSON.stringify(out)); fs.renameSync(file + '.tmp', file); }
  for (const [k, r] of Object.entries(out.report)) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${k}: ${r.added} added${r.why ? ' (' + r.why + ')' : ''}`);
  console.log('Added', JSON.stringify(added), '| total', out.count, '|', Math.round((Date.now() - t) / 1000) + ' s');
  if (Object.values(out.report).every(r => !r.ok)) { console.log('Every source failed'); process.exit(1); } process.exit(0);
}
