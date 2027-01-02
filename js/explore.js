// Directors, genres, film series and the words that go with them, themed weeks, and "something else instead".
import { S } from './store.js';
import * as P from './plan.js';
import * as G from './suggest.js';
import * as B from './books.js';
export const TAG = { crime: 'Crime', thriller: 'Thriller', mystery: 'Mystery', comedy: 'Comedy', satire: 'Satire', horror: 'Horror', scifi: 'Science fiction', mind: 'Mind-bending', romance: 'Romance', drama: 'Drama', doc: 'Documentary', history: 'History', war: 'War', anim: 'Animation', classic: 'Classics', india: 'Indian', world: 'World cinema', sport: 'Sport', music: 'Music', action: 'Action', politics: 'Politics', standup: 'Stand-up', story: 'Storytelling', film: 'About films', psych: 'How people work', science: 'Science', comm: 'Speaking well', maths: 'Maths', culture: 'Culture', tech: 'Technology', creative: 'Making things', space: 'Space', business: 'Business', money: 'Money', design: 'Design', hiphop: 'Hip hop', dhh: 'Indian hip hop', jazz: 'Jazz', soul: 'Soul', rock: 'Rock', electronic: 'Electronic', qawwali: 'Qawwali', pop: 'Pop', global: 'Around the world', afrobeat: 'Afrobeat', latin: 'Latin', funk: 'Funk', folk: 'Folk', ambient: 'Ambient', classical: 'Classical', soundtrack: 'Film music', reggae: 'Reggae', country: 'Country', games: 'Games' };
export const GROUPS = [['director', 'Directors'], ['genre', 'Genres'], ['saga', 'Film series'], ['movement', 'Movements'], ['way', 'Ways to tell it']];
const MANY = { film: 'films', video: 'videos', article: 'articles', album: 'albums', podcast: 'podcasts' }, KW = [['film', 'Films'], ['album', 'Music'], ['video', 'Videos'], ['article', 'Articles'], ['podcast', 'Podcasts']];

// ---- rules, without a screen ----
export const paths = () => S.paths?.paths || [];
export const seen = id => !!P.logFor(id) || P.isSeen(P.item(id));
export const words = () => S.paths?.words || [];
const wordOf = id => words().find(w => w.id === id), lookOf = id => S.paths?.look?.[id] || {};
export const wordsFor = (id, done) => (lookOf(id).w || []).map(wordOf).filter(w => w && (done || !w.a));
const metSet = () => { const m = new Set(); for (const l of P.logs()) if (l.status === 'done' && l.lib) for (const w of [...(lookOf(l.lib).w || []), ...(lookOf(l.lib).t || [])]) m.add(w); return m; }; // words they've come across in something they finished
export function tags(k) { // the genres one category can be narrowed to, biggest first
  const n = {}; for (const i of P.left(k)) for (const t of i.tags || []) if (TAG[t] && !(k === 'album' && t === 'music')) n[t] = (n[t] || 0) + 1;
  return Object.entries(n).filter(x => x[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([t, c]) => ({ t, n: c }));
}
export function weekFor(k, { path, tag }, far) { // up to seven titles, in the order that works best
  if (path) { const p = paths().find(x => x.id === path); return p.f.map(x => x[0]).filter(id => !seen(id) && !S.kv.no.includes(id) && (far || P.canGet(P.item(id)))).slice(0, 7); }
  const fits = i => i.tags?.includes(tag), top = P.candidates(k, P.today(), k === 'film' ? 110 : 20, [], fits).filter(fits), rest = P.left(k).filter(i => fits(i) && !top.includes(i)), ids = [...top, ...rest].map(i => i.id);
  return k === 'film' ? P.arrange(ids.slice(0, 7)).slice(0, 7) : ids.slice(0, 7);
}
export const books = () => { const nope = G.nope(); return (S.bl || []).filter(b => (b.life || b.start || b.e) && !nope[b.id] && !B.owns(b)).sort((a, b) => (a.life || 99) - (b.life || 99) || (b.start ? 1 : 0) - (a.start ? 1 : 0)); };

export function explore({ $, esc, ic, show, nav, act, save, render, close, toast, art, short, hm, KN, finish, link }) {
  let group = 'director', from = null, wk = 'film', inc = {}, tag = '';
  const lower = s => s[0].toLowerCase() + s.slice(1), back = (a, k = '') => `<button data-a="${a}" data-k="${k}">Back</button>`;
  const got = p => p.f.filter(x => seen(x[0])).length, where = i => i.far ? 'Find it' : i.at;
  const chip = w => `<button class="pill" data-a="ex-word" data-id="${w.id}">${esc(w.w)}</button>`;
  const say = w => `<p class="sayit"><span class="s">Say it like this</span><br>${esc(w.s)}</p>`;

  // ---- the way in, at the top of the Library ----
  const card = () => paths().length ? `<button class="cont exp" data-a="ex-home">${fan()}<span><b>Explore</b><span class="s">By director, genre or film series, in the order that works best</span></span>${ic('go')}</button>` : '';
  const fan = () => `<span class="exfan" aria-hidden="true">${paths().filter(p => p.g === 'director').slice(0, 3).map(p => `<span class="art">${art(P.item(p.f[0][0]))}</span>`).join('')}</span>`;
  function home(k) {
    if (k) group = k; from = null; const ps = paths().filter(p => p.g === group), mine = metSet().size;
    show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Explore</h2><p class="s">Pick a path. Each one is in the order that hits hardest, with what to look for.</p><div class="pills" role="group" aria-label="Ways to explore">${GROUPS.map(([g, n]) => `<button class="pill" data-a="ex-home" data-k="${g}" aria-pressed="${g === group}">${n}</button>`).join('')}</div>
<div class="list">${ps.map(p => { const i = P.item(p.f[0][0]), n = got(p); return `<button class="log" data-a="ex-path" data-id="${p.id}"><span class="thumb art">${art(i)}</span><span><span class="nm">${esc(p.t)}</span><span class="s">${esc(p.s)}</span><span class="s">${n ? `${n} of ${p.f.length} seen` : `${p.f.length} films`}</span></span></button>`; }).join('')}</div><div class="menu"><button data-a="ex-words"><span>Words to talk about them with</span><span class="s">${mine ? mine + ' met' : words().length}</span></button></div></div>`);
    const on = $('#sheet .pills [aria-pressed=true]'); if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.offsetLeft - 20;
  }
  function path(id) {
    const p = paths().find(x => x.id === id); if (!p) return close(); from = id; const n = got(p), left = p.f.length - n, ws = p.w ? p.w.map(wordOf).filter(Boolean) : [...new Set(p.f.flatMap(x => lookOf(x[0]).w || []))].map(wordOf).filter(w => w && !w.a).slice(0, 8);
    show(`${nav(back('ex-home', p.g))}<div class="body"><p class="s">${esc(GROUPS.find(g => g[0] === p.g)[1])}${n ? ` · ${n} of ${p.f.length} seen` : ''}</p><h2 id="sh" class="ttl" style="margin:0 0 6px">${esc(p.t)}</h2><p>${esc(p.s)}</p>${p.n ? `<div class="box"><h3>What to notice</h3><p>${esc(p.n)}</p></div>` : ''}${left ? `<button class="cta" data-a="ex-week" data-k="film" data-id="${p.id}">Make this my week</button>` : `<p class="s c" style="margin-top:14px">You've finished this path. Go and tell someone about it.</p>`}
<h2>Watch in this order</h2><ol class="steps">${p.f.map(([x, why]) => { const i = P.item(x), d = P.dayOf(x), w = why || lookOf(x).why || i.why; return `<li class="${seen(x) ? 'done' : ''}"><button data-a="lib-item" data-id="${esc(x)}"><span class="thumb art">${art(i)}</span><span><span class="nm">${esc(i.t)}</span><span class="s">${[i.y, hm(i.min), esc(where(i)), d && short(d)].filter(Boolean).join(' · ')}</span><span class="why">${esc(w)}</span></span>${seen(x) ? `<span class="ok" role="img" aria-label="Seen">${ic('ok')}</span>` : ''}</button></li>`; }).join('')}</ol>
${p.f.some(x => P.item(x[0]).far) ? '<p class="s" style="margin-top:10px">"Find it" means it may not be on your services. Open it to see where it is in India today.</p>' : ''}${ws.length ? `<h2>Words for this</h2><div class="wrapp">${ws.map(chip).join('')}</div>` : ''}${p.also?.length ? `<details class="peek"><summary>Everything else ${esc(p.t)} directed</summary><p class="s" style="margin:8px 0">From Wikidata. These aren't on the path. Tap one to plan it.</p><div class="menu">${p.also.map(([t, y]) => `<button data-a="ex-also" data-id="${esc(t)}" data-k="${y}"><span>${esc(t)}</span><span class="s">${y}</span></button>`).join('')}</div></details>` : ''}</div>`);
  }

  // ---- a themed week, for any kind ----
  const nameOf = (k, id) => id ? paths().find(p => p.id === id).t : TAG[tag] || '';
  const daysIn = k => { const t = P.today(), a = P.firstOpen(k), m = P.plus(t, (8 - P.asDate(t).getDay()) % 7 || 7); return [...new Set([a === t ? t : '', P.plus(t, 1), m])].filter(d => d && d >= P.live()); };
  function week(k, id, tg) {
    if (tg) tag = tg; wk = k; const o = id ? { path: id } : { tag }, near = weekFor(k, o, false), all = id ? weekFor(k, o, true) : near, far = inc[id] ?? near.length < 3, ids = far ? all : near, more = id ? paths().find(p => p.id === id).f.filter(x => !seen(x[0]) && !P.canGet(P.item(x[0]))).length : 0;
    show(`${nav(id ? back('ex-path', '').replace('data-k=""', `data-id="${id}"`) : '')}<div class="body"><p class="s">Make this my week</p><h2 id="sh" class="ttl" style="margin:0 0 4px">${esc(nameOf(k, id))}</h2><p class="s">${ids.length ? `${ids.length === 1 ? `One ${KN[k].toLowerCase()}` : `${ids.length} ${MANY[k]}, one a day`}. Whatever was planned moves to later days, and nothing is lost.` : 'None of these are on your services.'}</p>${more ? `<div class="menu"><label><span>Include ${more === 1 ? 'one' : more} you'd have to find</span><input type="checkbox" data-c="far" data-id="${id}"${far ? ' checked' : ''}></label></div>` : ''}
<div class="list">${ids.map((x, n) => { const i = P.item(x); return `<div class="log plain"><span class="thumb art">${art(i)}</span><span><span class="nm">${n + 1}. ${esc(i.t)}</span><span class="s">${[esc(i.by), hm(i.min), k === 'film' && esc(where(i))].filter(Boolean).join(' · ')}</span></span></div>`; }).join('')}</div>${ids.length ? daysIn(k).map((d, n) => `<button class="cta${n ? ' alt' : ''}" data-a="ex-start" data-d="${d}" data-id="${id || ''}" data-k="${k}">Start ${d === P.today() ? 'today' : d === P.plus(P.today(), 1) ? 'tomorrow' : 'on ' + P.asDate(d).toLocaleDateString('en-IN', { weekday: 'long' })}</button>`).join('') : ''}</div>`);
  }
  function start(k, id, d) {
    const near = weekFor(k, id ? { path: id } : { tag }, false), ids = id && (inc[id] ?? near.length < 3) ? weekFor(k, { path: id }, true) : near, p = id && paths().find(x => x.id === id); close();
    act(() => P.myWeek(k, ids, d, p ? p.g === 'director' ? 'A week with ' + p.t : p.t : TAG[tag] + ' week', p ? p.s : 'You chose this week.'), x => x ? `Your week starts ${x === P.today() ? 'today' : short(x)}` : 'Those days are already finished');
  }
  const chips = k => { const ts = tags(k); if (!ts.some(x => x.t === tag)) tag = ''; return ts.length > 1 ? `<div class="pills sub" role="group" aria-label="Genre"><button class="pill" data-a="ex-tag" aria-pressed="${!tag}">Any genre</button>${ts.map(x => `<button class="pill" data-a="ex-tag" data-k="${x.t}" aria-pressed="${x.t === tag}">${TAG[x.t]}</button>`).join('')}</div>${tag ? `<button class="cta alt" style="margin:0 0 14px" data-a="ex-week" data-k="${k}">Make ${esc(tag === 'india' || tag === 'dhh' ? TAG[tag] : lower(TAG[tag]))} my week</button>` : ''}` : ''; };
  const fits = i => !tag || !!i.tags?.includes(tag);

  // ---- words ----
  function notes(i, done) { // what to look for, what it belongs with, and the word for it
    if (!i || i.k === 'episode') return ''; const o = lookOf(i.id), n = o.n && (done || !o.a) ? o.n : '', ws = wordsFor(i.id, done), t = ws.length ? [] : (o.t || []).map(wordOf).filter(Boolean), pre = P.prequel(i.id), nx = P.sequel(i.id), bt = P.better(i), name = id => `<button class="lnk" data-a="lib-item" data-id="${esc(id)}">${esc(P.item(id).t)}</button>`;
    const rel = [pre && !done ? `<p>${seen(pre) ? `It follows ${name(pre)}, which you've seen.` : `Watch ${name(pre)} first. This one follows it.`}</p>` : '', nx ? `<p>It carries on in ${name(nx)}${done && !P.dayOf(nx) ? '' : P.dayOf(nx) ? ', on ' + short(P.dayOf(nx)) : ''}.</p>${done && !P.dayOf(nx) && !S.kv.pause ? `<button class="pill" style="margin-top:8px" data-a="ex-next" data-id="${nx}">Put it on tomorrow</button>` : ''}` : '', ...bt.map(x => `<p>${x.seen ? `You've seen ${name(x.id)}.` : `Even better after ${name(x.id)}.`} ${esc(x.why)}</p>`)].filter(Boolean);
    return `${rel.length ? `<div class="box"><h3>In what order</h3>${rel.join('')}</div>` : ''}${n ? `<div class="box"><h3>${done ? 'What to notice, next time too' : 'What to notice'}</h3><p>${esc(n)}</p></div>` : ''}${ws.length || t.length ? `<div class="box"><h3>${ws.length ? 'The word for it' : 'A word to try on it'}</h3>${(ws.length ? ws : t).slice(0, 3).map(w => `<p><button class="lnk" data-a="ex-word" data-id="${w.id}">${esc(w.w)}</button>. ${esc(w.m)}</p>`).join('')}</div>` : ''}`;
  }
  function wordsPage(k) {
    if (k) wk = k; if (!KW.some(x => x[0] === wk)) wk = 'film'; const m = metSet(), ws = words().filter(w => w.k === wk), gs = [...new Set(ws.map(w => w.g))], n = ws.filter(w => m.has(w.id)).length;
    show(`${nav(from === 'me' ? '' : back('ex-home'))}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Your words</h2><p class="s">${n ? `You've met ${n} of these ${ws.length} in things you finished.` : 'They fill in as you finish things.'}</p><div class="pills" role="group" aria-label="Kind">${KW.map(([x, t]) => `<button class="pill" data-a="ex-words" data-k="${x}" aria-pressed="${x === wk}">${t}</button>`).join('')}</div>${gs.map(g => `<h2>${esc(g)}</h2><div class="menu">${ws.filter(w => w.g === g).map(w => `<button data-a="ex-word" data-id="${w.id}"><span>${esc(w.w)}<br><span class="s">${esc(w.m)}</span></span>${m.has(w.id) ? `<span class="ok" role="img" aria-label="Met">${ic('ok')}</span>` : ''}</button>`).join('')}</div>`).join('')}</div>`);
  }
  function word(id) {
    const w = wordOf(id); if (!w) return close(); wk = w.k; const ids = Object.entries(S.paths.look).filter(([, o]) => o.w?.includes(id)).map(([x]) => x).filter(x => P.item(x) && !P.retired(x)), yes = ids.filter(seen), no = ids.filter(x => !seen(x)).sort((a, b) => (P.item(a).far ? 1 : 0) - (P.item(b).far ? 1 : 0)), row = x => { const i = P.item(x); return `<button class="log" data-a="lib-item" data-id="${esc(x)}"><span class="thumb art">${art(i)}</span><span><span class="nm">${esc(i.t)}</span><span class="s">${[esc(i.by), i.y, seen(x) && 'Seen'].filter(Boolean).join(' · ')}</span></span></button>`; };
    show(`${nav(back('ex-words', w.k))}<div class="body"><p class="s">${esc(w.g)}</p><h2 id="sh" class="ttl" style="margin:0 0 6px">${esc(w.w)}</h2><p>${esc(w.m)}</p>${say(w)}${yes.length ? `<h2>Where you met it</h2><div class="list">${yes.slice(0, 6).map(row).join('')}</div>` : ''}${w.a ? '<p class="s" style="margin-top:16px">Naming the films that use this would spoil them. You\'ll see it after you finish one.</p>' : no.length ? `<h2>Where to find it</h2><div class="list">${no.slice(0, 6).map(row).join('')}</div>` : ''}</div>`);
  }

  // ---- series ----
  const at = s => s.at === 'HBO Max' ? 'HBO Max, in JioHotstar' : s.at === 'Find it' ? 'Find it' : s.at;
  const others = () => S.lib.series.filter(s => !P.left('series').includes(s) && !S.kv.dropped.includes(s.id) && !S.kv.taste[s.t + '|series'] && s.eps.some(e => !P.logFor(e)) && !S.kv.settings.services.includes(s.at));
  const serRow = s => { const e = s.eps.filter(y => P.logFor(y)).length, i = P.item(s.eps[0]); return `<button class="log" data-a="ex-series" data-id="${esc(s.id)}"><span class="thumb art">${art({ ...i, t: s.t })}</span><span><span class="nm">${esc(s.t)}</span><span class="s">${e ? `${e} of ${s.eps.length}` : s.eps.length} episodes · ${esc(at(s))}</span></span></button>`; };
  function series(id) {
    const s = S.lib.series.find(x => x.id === id); if (!s) return close(); const n = s.eps.find(e => !P.logFor(e)), i = P.item(n || s.eps[0]), d = n && P.dayOf(n), now = d && d <= P.plus(P.today(), 1), off = S.kv.dropped.includes(id);
    show(`${nav()}<div class="body"><div class="poster art">${art({ ...i, t: s.t })}</div><h2 id="sh" class="ttl c" style="margin:0">${esc(s.t)}</h2><p class="s c">${[s.y, i.lang, s.eps.length + ' episodes'].filter(Boolean).map(esc).join(' · ')}</p><p class="s c">${esc(at(s))}</p><p style="margin-top:14px">${esc(s.why)}</p>${P.item(s.eps[0]).warn ? `<p class="warn">Contains: ${esc(lower(P.item(s.eps[0]).warn))}</p>` : ''}${i.matter ? `<div class="box"><h3>What to notice</h3><p>${esc(i.matter)}</p></div>` : ''}${n && !now ? `<button class="cta" data-a="ex-serfirst" data-id="${esc(id)}">Watch this next</button>` : n ? `<p class="s c" style="margin-top:14px">You're on this one now.</p>` : ''}${link(i.url) ? `<a class="cta alt" href="${esc(i.url)}" target="_blank" rel="noopener">${s.at === 'Find it' ? 'See where to watch' : 'Open in ' + esc(s.at === 'HBO Max' ? 'JioHotstar' : s.at)}</a>` : ''}<p class="s" style="margin-top:12px">${esc(i.chk || '')}.</p><div class="menu">${n ? `<button data-a="lib-item" data-id="${esc(n)}"><span>Next episode</span><span class="s">${esc(i.t)}</span></button>` : ''}${off || !n ? '' : `<button data-a="drop" data-id="${esc(id)}">Not for me</button>`}</div></div>`);
  }

  // ---- something else instead ----
  let swapAt = null;
  function instead(d, k, t = '', y = '') {
    const p = S.days[d]?.picks.find(x => x.k === k), was = P.item(p?.id), what = k === 'episode' ? 'series' : KN[k].toLowerCase(), past = d < P.today(); swapAt = { d, k };
    show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">${k === 'album' || k === 'podcast' ? 'Play' : k === 'article' ? 'Read' : 'Watch'} something else</h2><p class="s">It takes this ${what}'s place on ${d === P.today() ? 'today\'s plan' : short(d)}, and still counts.${was ? ` ${esc(was.t)} moves to another day.` : ''}</p><div class="f"><label for="ow-t">Title</label><input id="ow-t" autocomplete="off" autocapitalize="words" list="ow-l" value="${esc(t)}"><datalist id="ow-l">${Object.values(S.lib.items).filter(i => i.k === k && i.k !== 'episode').map(i => `<option value="${esc(i.t)}">`).join('')}</datalist></div><div class="f"><label for="ow-b">${{ film: 'Year or director', album: 'Artist', podcast: 'Show' }[k] || 'Who made it'}, if you like</label><input id="ow-b" autocomplete="off" value="${esc(y)}"></div><p id="owerr" class="warn" role="alert"></p>${past ? '' : `<button class="cta" data-a="ex-own" data-k="plan">Plan it</button>`}<button class="cta${past ? '' : ' alt'}" data-a="ex-own" data-k="done">I've finished it</button></div>`);
  }
  function own(how) {
    const { d, k } = swapAt, t = $('#ow-t').value.trim(), by = $('#ow-b').value.trim(), kind = k === 'episode' ? 'series' : k; if (!t) { $('#owerr').textContent = 'Add a title first.'; $('#ow-t').focus(); return; }
    const y = +(/\b(18|19|20)\d\d\b/.exec(by) || [0])[0] || null, lib = k !== 'episode' && Object.values(S.lib.items).find(i => i.k === k && P.norm(i.t) === P.norm(t) && (!y || !i.y || Math.abs(i.y - y) < 2)), was = P.item(S.days[d].picks.find(p => p.k === k)?.id);
    if (was && lib && lib.id === was.id) { $('#owerr').textContent = 'That\'s already the plan for this day.'; return; }
    if (lib && P.logFor(lib.id) && how === 'plan') { $('#owerr').textContent = 'You\'ve already finished that one.'; return; }
    const rec = () => lib && !P.logFor(lib.id) ? lib : P.ownTitle({ k: kind, t: lib?.t || t, by: lib?.by || by, y: lib?.y || y, min: lib?.min || null, tags: lib?.tags || [], art: lib?.art || '', url: lib?.url || '', at: lib?.at || '' });
    if (how === 'plan') { close(); return act(() => { P.insert(k, [rec().id], d); return was; }, w => `Planned.${moved(w)}`); }
    const l = P.addLog(rec(), d > P.today() ? P.today() : d); P.take(l); save(); render(); finish(l.id);
  }
  const moved = w => { const d = w && w.k !== 'episode' && P.dayOf(w.id); return !w ? '' : w.k === 'episode' ? ` ${w.by.split(',')[0]} carries on the next day.` : d ? ` ${w.t} is now on ${short(d)}.` : ` ${w.t} waits for a later day.`; };
  const tookLine = l => { const w = l.took && P.item(l.took.was); return w ? `<p class="s c" style="margin-top:4px">It counts as ${l.date === P.today() ? 'today\'s' : 'that day\'s'} ${l.took.k === 'episode' ? 'episode' : KN[l.took.k].toLowerCase()}.${esc(moved(w))}</p>` : ''; };
  const pickDay = (t, y) => show(`${nav(from ? back('ex-path').replace('data-k=""', `data-id="${from}"`) : '')}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">${esc(t)}</h2><p class="s">${y}. I haven't checked this one, so there's no length or warning.</p><a class="cta" href="https://www.justwatch.com/in/search?q=${encodeURIComponent(t)}" target="_blank" rel="noopener">See where to watch</a><h2>Put it on a day</h2><div class="menu">${P.dates().filter(d => d >= P.live() && P.firstOpen('film', d) === d).slice(0, 10).map(d => `<button data-a="ex-alsoday" data-id="${esc(t)}" data-k="${y}" data-d="${d}">${short(d)}</button>`).join('')}</div></div>`);

  const bookRows = pass => books().filter(pass).map(b => () => `<button class="log" data-a="ds-book" data-id="${esc(b.id)}"><span class="thumb art">${art({ ...b, k: 'book' })}</span><span><span class="nm">${esc(b.t)}</span><span class="s">${[esc(b.by), esc(b.g), b.p && b.p + ' pages'].filter(Boolean).join(' · ')}</span></span></button>`);
  const mineRow = () => `<button data-a="ex-mywords"><span>Your words</span><span class="s">${metSet().size ? `${metSet().size} of ${words().length}` : 'Start here'}</span></button>`;
  const backTo = () => from && from !== 'me' ? back('ex-path').replace('data-k=""', `data-id="${from}"`) : '';
  return { card, chips, fits, notes, others, serRow, moved, tookLine, bookRows, mineRow, backTo, leave: () => { from = null; }, far: (id, on) => { inc[id] = on; week('film', id); }, A: {
    'ex-home': e => home(e.k), 'ex-path': e => path(e.id), 'ex-week': e => week(e.k, e.id), 'ex-start': e => start(e.k, e.id, e.d), 'ex-tag': e => { tag = e.k || ''; render(); }, 'ex-words': e => wordsPage(e.k), 'ex-mywords': () => { from = 'me'; wordsPage('film'); }, 'ex-word': e => word(e.id),
    'ex-series': e => series(e.id), 'ex-serfirst': e => { const s = S.lib.series.find(x => x.id === e.id); close(); act(() => P.watchNext(e.id), `${s.t} is next`); },
    instead: e => instead(e.d, e.k), 'ex-own': e => own(e.k), 'ex-also': e => pickDay(e.id, e.k), 'ex-alsoday': e => { close(); act(() => { const p = S.days[e.d].picks.find(x => x.k === 'film'), w = P.item(p?.id), r = P.ownTitle({ k: 'film', t: e.id, y: +e.k, by: paths().find(x => x.id === from)?.t || '', url: 'https://www.justwatch.com/in/search?q=' + encodeURIComponent(e.id), at: 'Find it' }); P.insert('film', [r.id], e.d); return w; }, w => `Planned for ${short(e.d)}.${moved(w)}`); },
    'ex-next': e => { const d = P.firstOpen('film', P.plus(P.today(), 1)); if (!d) return; close(); act(() => P.insert('film', [e.id], d), `${P.item(e.id).t} is on ${short(d)}`); }
  } };
}
