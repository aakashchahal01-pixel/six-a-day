// Monthly top-up with Claude: a ready-made prompt out, a pasted answer in, and every title checked before it's added.
// The checks look up titles only. Ratings, reviews and history are never sent by the app.
import { S } from './store.js';
import { norm, logs, taste, isSeen, left, uid } from './plan.js';
const enc = encodeURIComponent, KIND = { film: 'film', movie: 'film', album: 'album', podcast: 'podcast', episode: 'podcast', video: 'video', article: 'article', essay: 'article' };
const SERVICES = ['Netflix', 'Prime Video', 'JioHotstar', 'Apple TV', 'SonyLIV', 'ZEE5', 'MUBI'];
const clean = s => String(s || '').replace(/[|\n\r]+/g, ' ').trim();

export function prompt() {
  const k = S.kv, w = taste(), top = Object.entries(w).filter(x => x[1] >= 1).sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x[0]), low = Object.entries(w).filter(x => x[1] <= -1).map(x => x[0]);
  const t = v => Object.entries(k.taste).filter(x => x[1] === v).map(x => x[0].split('|')[0]), done = logs().filter(l => l.k !== 'book' && l.k !== 'episode'), rated = done.filter(l => l.rating).sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1).slice(0, 25);
  const avoid = [...new Set([...done.map(l => l.t), ...k.no.map(id => (S.lib.items[id] || S.recs[id])?.t), ...left('film').map(i => i.t), ...left('album').map(i => i.t)].filter(Boolean).map(clean))].slice(0, 400);
  return `Find me 20 good things to watch, hear and read, for my personal daily mix app. I'm in India. Please search the web and check every one before you include it.

What I want: 8 films, 4 albums, 4 podcast episodes, 2 YouTube videos and 2 articles.
My services: ${k.settings.services.filter(s => s !== 'Apple Music').join(', ')}, and Apple Music.
${t('loved').length ? `Loved: ${t('loved').join(', ')}.\n` : ''}${t('disliked').length ? `Didn't like: ${t('disliked').join(', ')}.\n` : ''}${top.length ? `I lean towards: ${top.join(', ')}.\n` : ''}${low.length ? `Less of: ${low.join(', ')}.\n` : ''}${rated.length ? `Recent ratings out of 5: ${rated.map(l => `${clean(l.t)} ${l.rating}`).join(', ')}.\n` : ''}
Rules:
- Only real titles you have confirmed. Leave out anything you can't confirm.
- Films must be on one of my services in India right now.
- Go beyond the obvious. Mix countries, decades and moods, about half new and half timeless, with one wildcard.
- Articles must be free to read in full. Videos must be between 4 and 50 minutes.
- No spoilers.
- Never suggest any of these: ${avoid.join('; ') || 'nothing yet'}.

Answer with one line per title inside a single code block, and nothing else in the block. Separate the parts with | in exactly this order:
kind | title | who made it | year | minutes | service or site | link | why it suits me, in one line | strong content in a few words, or none | why it matters, in one line | one fact you checked | one question to ask me afterwards

kind is one of: film, album, podcast, video, article. For a podcast, "who made it" is the show's name. For a film, it's the director.`;
}

export function parse(text) { // forgiving about bullets, tables and stray formatting. Returns { items, odd }
  const items = [], seen = new Set(); let odd = 0;
  for (let l of String(text || '').split(/\r?\n/)) {
    l = l.trim().replace(/^```\w*|```$/g, '').replace(/^[|\-*•\s]+|[|\s]+$/g, '').replace(/^\d+[.)]\s*/, ''); if (!l.includes('|')) continue;
    const a = l.split('|').map(x => x.trim().replace(/^\*\*|\*\*$/g, '').replace(/^\[([^\]]*)\]\((https?:[^)]+)\)$/, (_, n, u) => u)), k = KIND[/film|movie|album|podcast|episode|video|article|essay/i.exec(a[0])?.[0].toLowerCase()]; if (/^kind$/i.test(a[0]) || /^:?-+:?$/.test(a[0])) continue;
    if (!k || !a[1] || a.length < 8) { odd++; continue; }
    const key = k + norm(a[1]); if (seen.has(key)) continue; seen.add(key); const none = s => /^(none|no|n\/a|-|nothing)\.?$/i.test(s || '') ? '' : (s || '').slice(0, 300);
    items.push({ k, t: a[1].slice(0, 200), by: (a[2] || '').slice(0, 200), y: +(/\d{4}/.exec(a[3]) || [0])[0] || undefined, min: Math.round(parseFloat(a[4])) || 0, at: a[5] || '', url: /^https:\/\/[^\s"'<>]+$/.test(a[6]) ? a[6] : '', why: none(a[7]) || 'Picked for you with Claude.', warn: none(a[8]), matter: none(a[9]), fact: none(a[10]), ask: none(a[11]), next: '', tags: [] });
  }
  return { items: items.slice(0, 60), odd };
}

// ---- checks ----
const json = async u => { const r = await fetch(u, { signal: AbortSignal.timeout?.(15000) }); if (!r.ok) throw Error('busy'); return r.json(); };
let appleAt = 0; const apple = async q => { const w = appleAt + 3200 - Date.now(); if (w > 0) await new Promise(r => setTimeout(r, w)); appleAt = Date.now(); return (await json('https://itunes.apple.com/' + q)).results || []; }; // Apple allows about 20 a minute
const near = (a, b) => { a = norm(a); b = norm(b); return !!a && !!b && (a === b || (Math.min(a.length, b.length) > 5 && (a.startsWith(b) || b.startsWith(a)))); };
const alike = (a, b) => { const w = s => String(s).toLowerCase().normalize('NFKD').match(/[\p{L}\p{N}]{3,}/gu) || [], x = new Set(w(b)), y = [...new Set(w(a))]; return near(a, b) || (y.length > 0 && y.filter(z => x.has(z)).length / y.length >= 0.6); }; // most of the words in a appear in b
const no = why => ({ ok: false, why }), yes = i => ({ ok: true, i });

async function film(i) {
  const at = SERVICES.find(s => norm(i.at).includes(norm(s)) || norm(s).includes(norm(i.at) || '-')) || (/hotstar|disney/i.test(i.at) ? 'JioHotstar' : /prime|amazon/i.test(i.at) ? 'Prime Video' : /apple/i.test(i.at) ? 'Apple TV' : '');
  if (!at || !S.kv.settings.services.includes(at)) return no('It isn\'t on a service you have');
  const q = await json(`https://www.wikidata.org/w/api.php?origin=*&format=json&action=query&list=search&srlimit=8&srsearch=${enc(i.t + ' haswbstatement:P57 haswbstatement:P2047')}`), ids = (q.query?.search || []).map(x => x.title); if (!ids.length) return no('I couldn\'t find this film');
  const e = (await json(`https://www.wikidata.org/w/api.php?origin=*&format=json&action=wbgetentities&props=labels|aliases|claims&languages=en|mul|hi&ids=${ids.join('|')}`)).entities, val = (x, p) => (x.claims?.[p] || []).map(c => c.mainsnak?.datavalue?.value).filter(Boolean);
  const hit = ids.map(id => e[id]).find(x => x && [...Object.values(x.labels || {}).map(l => l.value), ...Object.values(x.aliases || {}).flat().map(l => l.value)].some(n => norm(n) === norm(i.t)) && val(x, 'P577').some(v => !i.y || Math.abs(+v.time.slice(1, 5) - i.y) <= 1)); if (!hit) return no('The title and year don\'t match a real film');
  const min = Math.round(+val(hit, 'P2047')[0].amount), nf = val(hit, 'P1874')[0], f = enc(i.t), y = Math.min(...val(hit, 'P577').map(v => +v.time.slice(1, 5))); if (!(min >= 30 && min <= 400)) return no('Its length looks wrong');
  const ds = val(hit, 'P57').slice(0, 4).map(v => v.id), de = (await json(`https://www.wikidata.org/w/api.php?origin=*&format=json&action=wbgetentities&props=labels&languages=en|mul&ids=${ds.join('|')}`)).entities, by = ds.map(d => (de[d]?.labels?.en || de[d]?.labels?.mul)?.value).filter(Boolean), w = s => String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/\p{L}{3,}/gu) || []; if (!by.some(n => w(n).some(x => w(i.by).includes(x)))) return no('The director doesn\'t match'); // one shared name is enough, as spellings differ
  const url = { Netflix: nf ? 'https://www.netflix.com/in/title/' + nf : 'https://www.netflix.com/search?q=' + f, 'Prime Video': 'https://www.primevideo.com/search?phrase=' + f, 'Apple TV': 'https://tv.apple.com/in/search?term=' + f, JioHotstar: 'https://www.hotstar.com/in/explore?search_query=' + f, SonyLIV: 'https://www.sonyliv.com/search?q=' + f, ZEE5: 'https://www.zee5.com/search?q=' + f, MUBI: 'https://mubi.com/en/in/search/films?query=' + f }[at];
  return yes({ ...i, by: by.join(', '), y, min, at, url, find: at === 'Netflix' && nf ? 0 : 1, chk: 'Claude found it on this service', ids: { imdb: val(hit, 'P345')[0], tmdb: val(hit, 'P4947')[0], lb: val(hit, 'P6127')[0] } });
}
async function album(i) {
  const r = (await apple(`search?country=IN&entity=album&limit=10&term=${enc(i.by + ' ' + i.t)}`)).find(x => near(x.collectionName.replace(/ - (Single|EP)$/, ''), i.t) && near(x.artistName, i.by)); if (!r) return no('I couldn\'t find it on Apple Music in India');
  const tr = (await apple(`lookup?country=IN&entity=song&limit=200&id=${r.collectionId}`)).filter(x => x.wrapperType === 'track'), min = Math.round(tr.reduce((n, x) => n + (x.trackTimeMillis || 0), 0) / 60000); if (!(min > 0)) return no('Apple Music didn\'t give its length');
  return yes({ ...i, t: r.collectionName, by: r.artistName, y: i.y || +r.releaseDate.slice(0, 4), min, at: 'Apple Music', url: r.collectionViewUrl.split('?')[0], art: r.artworkUrl100?.replace(/\/\d+x\d+/, '/300x300') || '', warn2: r.collectionExplicitness === 'explicit' ? 'Explicit lyrics' : '' });
}
async function podcast(i) {
  const r = (await apple(`search?country=IN&entity=podcastEpisode&limit=15&term=${enc(i.t + ' ' + i.by)}`)).find(x => near(x.trackName.replace(/^(\d+\.|#\d+:?|Ep\.? ?\d+:?) /, ''), i.t) && (near(x.collectionName, i.by) || norm(x.collectionName).includes(norm(i.by)))); if (!r?.trackTimeMillis) return no('I couldn\'t find this episode on Apple Podcasts');
  return yes({ ...i, t: r.trackName, by: r.collectionName, y: +r.releaseDate.slice(0, 4), min: Math.max(1, Math.round(r.trackTimeMillis / 60000)), at: 'Apple Podcasts', url: r.trackViewUrl.replace(/&uo=\d+/, ''), art: (r.artworkUrl600 || r.artworkUrl160 || '').replace(/\/\d+x\d+/, '/300x300'), warn2: r.contentAdvisoryRating === 'Explicit' ? 'Explicit language' : '' });
}
async function video(i) {
  const id = /(?:v=|youtu\.be\/|embed\/)([\w-]{11})/.exec(i.url)?.[1]; if (!id) return no('It has no YouTube link');
  let o; try { o = await json(`https://www.youtube.com/oembed?format=json&url=${enc('https://www.youtube.com/watch?v=' + id)}`); } catch { return no('That video isn\'t there'); }
  if (!alike(i.t, o.title)) return no('The link opens a different video'); if (!(i.min >= 1 && i.min <= 300)) return no('It has no length'); return yes({ ...i, t: o.title, by: o.author_name, at: 'YouTube', url: 'https://www.youtube.com/watch?v=' + id, art: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, est: 1 });
}
async function article(i) { return i.url && i.min > 0 ? { ok: 'open', i: { ...i, at: i.at || new URL(i.url).hostname.replace(/^www\./, '') } } : no(i.url ? 'It has no length' : 'It has no link'); }

const mine = i => [...Object.values(S.lib.items), ...Object.values(S.recs)].some(x => x.k === i.k && norm(x.t) === norm(i.t) && (!x.y || !i.y || Math.abs(x.y - i.y) <= 1));
export async function checkAll(items, step, stop) { // one at a time, and a source that doesn't answer never counts as a yes
  const out = [];
  for (const i of items) {
    if (stop()) return null; step(out.length, items.length, i.t); let r;
    if (isSeen(i)) r = no('You\'ve already finished it'); else if (mine(i)) r = no('It\'s already in your picks');
    else { try { r = await { film, album, podcast, video, article }[i.k](i); } catch { r = no('I couldn\'t check it just now'); } if (r.ok && (isSeen(r.i) || mine(r.i))) r = no('It\'s already in your picks or history'); }
    out.push({ ...r, k: i.k, t: r.i?.t || i.t });
  }
  return out;
}
export function addAll(list, on) { for (const r of list) { const id = 't-' + uid(); S.recs[id] = { ...r.i, id, top: 1, on, created: new Date().toISOString() }; } S.kv.topup = on; return list.length; }
