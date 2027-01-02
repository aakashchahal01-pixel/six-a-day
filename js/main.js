import { S, open, commit, copy, put, file, snapshot } from './store.js';
import * as Bk from './books.js';
import { books } from './bookview.js';
import * as P from './plan.js';
import * as L from './library.js';
import * as IO from './io.js';
import * as T from './topup.js';
import { art } from './art.js';
import * as R from './review.js';
import { mark, EMBER } from './mark.js';
import { lookback } from './lookback.js';
import { mindview } from './mindview.js';
import { explore } from './explore.js';
import { done as counted } from './stats.js';
const LOGO = { gap: 1.2, dip: 36, h: 80 };

const $ = s => document.querySelector(s), app = $('#app'), tabs = $('#tabs'), sheet = $('#sheet'), toastEl = $('#toast');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const KN = { film: 'Film', episode: 'Episode', series: 'Series', video: 'Video', article: 'Article', album: 'Album', podcast: 'Podcast', book: 'Book' };
const WHEN = { film: 'Evening', episode: 'Evening', video: 'Short break', article: 'Quiet minutes', album: 'Gym or run', podcast: 'Meals or travel' };
const VERB = { film: 'Watch', episode: 'Watch', video: 'Watch', article: 'Read', album: 'Play', podcast: 'Listen' };
const I = { swap: '<path d="M4 9h14l-4-4M20 15H6l4 4"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>', ring: '<circle cx="12" cy="12" r="9.2"/>', ok: '<circle cx="12" cy="12" r="9.2" fill="currentColor"/><path d="m7.8 12.3 2.9 2.9 5.6-6" stroke="var(--card)" stroke-width="2.2"/>', go: '<path d="m9 5 7 7-7 7"/>', today: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>', week: '<path d="M5 6h14M5 12h14M5 18h9"/>', books: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20"/>', add: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>', library: '<path d="M5 4v16M10 4v16M14.5 5l4.5 14.5"/>', me: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20q1-6 7.5-6t7.5 6"/>' };
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const hm = m => (!m ? '0 min' : m < 60 ? m + ' min' : `${Math.floor(m / 60)} h${m % 60 ? ' ' + m % 60 + ' min' : ''}`).replace(/ /g, '\u00a0');
const fmt = (d, o) => P.asDate(d).toLocaleDateString('en-IN', o);
const long = d => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }), short = d => fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
const dayName = d => d === P.today() ? 'Today' : d === P.plus(P.today(), 1) ? 'Tomorrow' : fmt(d, { weekday: 'long' });
const link = u => /^https:\/\//i.test(u || '') ? u : '';
let tab = 'today', shownDay = P.today(), step = 0, view = null, undoState = null, filter = '', addMode = 'log', addDraft = {}, newWorker = null, libKind = 'all', libLeft = false, most = 200; // how much of a long list is drawn; Show more adds to it
const more = n => n > most ? `<button class="cta alt" data-a="lib-more">Show more</button>` : '', drawn = xs => xs.slice(0, most);

// ---- saving ----
async function save(msg, undo) {
  try { await commit(); if (msg) toast(msg, undo ? 'Undo' : '', undo); return true; } catch { return false; }
}
window.addEventListener('savefailed', () => toast('That didn\'t save. Your iPhone may be out of space. I\'ll try again on your next tap.', 'Try again', () => save('Saved')));
function act(fn, msg) { // every change made this way can be undone in one tap
  const before = copy(), r = fn(); const text = typeof msg === 'function' ? msg(r) : msg;
  save(text, text && (() => { put(before); save('Undone'); render(); })); render(); return r;
}
let toastT, toastAt = 0; const hush = () => { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); }; // a message never sits on top of a form
document.addEventListener('focusin', e => { if (e.target.matches('input,textarea,select')) hush(); });
function toast(text, btn, fn) {
  clearTimeout(toastT); toastAt = Date.now(); if (toastEl.matches(':popover-open')) toastEl.hidePopover();
  toastEl.innerHTML = `<span>${esc(text)}</span>${btn ? `<button data-a="toast">${esc(btn)}</button>` : ''}`; undoState = fn;
  toastEl.showPopover(); toastT = setTimeout(() => toastEl.hidePopover(), btn ? 7000 : 3200);
}

// ---- pieces ----
const actionIcons = (d, p, i, l, opts = {}) => `${l || p.k === 'episode' ? '' : `<button class="ic" data-a="swap" data-d="${d}" data-k="${p.k}" aria-label="Swap ${esc(i.t)}">${ic('swap')}</button>`}<button class="ic" data-a="about" data-d="${d}" data-k="${p.k}" aria-label="More about ${esc(i.t)}">${ic('more')}</button><button class="ic chk" data-a="done" data-d="${d}" data-k="${p.k}" aria-label="${l ? 'Finished: ' + esc(i.t) + '. Open your notes' : 'Mark ' + esc(i.t) + ' finished'}">${ic(l ? 'ok' : 'ring')}</button>`;
const openLink = (i, cls, verb) => link(i.url) ? `<a class="${cls}"${cls === 'lk' ? ` aria-label="${i.at === 'Find it' ? 'See where to watch ' + esc(i.t) : `${verb} ${esc(i.t)} ${i.find ? 'in' : 'on'} ${esc(i.at || 'the web')}`}"` : ''} href="${esc(i.url)}" target="_blank" rel="noopener"><span>${i.k === 'article' && cls === 'lk' ? 'Read' : cls === 'lk' ? esc(i.at || 'Open') : i.at === 'Find it' ? 'See where to watch' : i.at ? `${verb} ${i.find ? 'in' : 'on'} ${esc(i.at === 'HBO Max' ? 'JioHotstar' : i.at)}` : 'Open'}</span></a>` : `<span class="${cls === 'lk' ? 'lk' : 'vh'}"></span>`;
const warnText = i => [i.warn, i.warn2].filter(Boolean).join('. ');
const meta = i => [i.k === 'episode' ? `${KN.episode} ${i.n}, season ${i.s}` : i.y && i.k !== 'video' ? `${i.by}, ${i.y}` : i.by, i.lang].filter(Boolean).join(' · ');
const movedTag = (d, id) => { const x = P.movedFrom(id, d); return x ? ` · From\u00a0${fmt(x, x > P.plus(P.today(), -7) ? { weekday: 'long' } : { day: 'numeric', month: 'short' }).replace(' ', '\u00a0')}` : ''; };
const from = x => x.by.split(',')[0], span = ids => { const [a, z] = [P.item(ids[0]), P.item(ids.at(-1))], n = ids.length; return `${n < 2 ? `Season ${a.s}, episode ${a.n}` : a.s === z.s ? `Episodes ${a.n} to ${z.n}` : `Season ${a.s} episode ${a.n} to season ${z.s} episode ${z.n}`}, ${n} ${n === 1 ? 'episode' : 'episodes'}`; };
const ended = id => { const i = P.item(id), s = S.lib.series.find(x => x.id === i?.series); if (!s || s.eps.some(e => !P.logFor(e))) return ''; const n = P.item(P.nextEpisode()); return `You've finished ${s.t}.${n ? ` Next is ${from(n)}.` : ''}`; };
function epMore(d, p, l) { // several episodes in one day. The extra ones are diary entries, and the slot stays one of the six
  const i = P.item(p.id); if (p.k !== 'episode' || !i.series || d !== P.live() || S.kv.pause) return ''; const next = P.nextEpisode(), x = P.item(next), n = P.logs().filter(y => y.k === 'episode' && y.status === 'done' && y.date === P.today()).length, say = l ? [n > 1 ? `${n} episodes today.` : '', ended(P.logs().filter(y => y.k === 'episode' && y.date === P.today()).sort((a, b) => a.created < b.created ? 1 : -1)[0]?.lib)].filter(Boolean).join(' ') : '';
  return `<div class="eps">${say ? `<p class="s">${esc(say)}</p>` : ''}${l && x ? `<button class="pill" data-a="ep-next" data-id="${esc(next)}">Watched another?<span class="s">${x.series !== i.series ? esc(from(x)) + ': ' : ''}${esc(x.t)}</span></button>` : ''}${x ? '<button class="pill" data-a="eps">Watched several</button>' : ''}</div>`;
}
function mustCard(d, p) {
  const i = P.item(p.id), l = P.logFor(p.id);
  return `<article class="must${l ? ' done' : ''}"><button class="art" data-a="about" data-d="${d}" data-k="${p.k}" aria-label="About ${esc(i.t)}">${art(i)}</button><div class="cap"><p class="eye">${l ? 'Done' : 'Today\'s must-do'}${movedTag(d, p.id)}</p><h2 class="ttl">${esc(i.k === 'episode' ? i.by.split(',')[0] + ': ' + i.t : i.t)}</h2><p>${esc(meta(i))}</p></div><div class="in"><p class="s">${KN[i.k]}${i.min ? ' · ' + hm(i.min) : ''} · ${WHEN[p.k]}</p><p class="why">${esc(i.why)}</p>${warnText(i) ? `<p class="warn">Contains: ${esc(warnText(i).toLowerCase())}</p>` : ''}<div class="acts">${openLink(i, 'open', VERB[i.k])}${actionIcons(d, p, i, l)}</div>${epMore(d, p, l)}</div></article>`;
}
const row = (d, p) => { const i = P.item(p.id), l = P.logFor(p.id); return `<li class="row${l ? ' done' : ''}"><button class="top" data-a="about" data-d="${d}" data-k="${p.k}"><span class="thumb art">${art(i)}</span><span><span class="s">${KN[i.k]}${i.min ? ' · ' + hm(i.min) : ''} · ${WHEN[p.k]}${movedTag(d, p.id)}</span><span class="nm">${esc(i.t)}</span><span class="s">${esc(i.by)}</span><span class="why">${esc(i.why)}</span></span></button><div class="acts">${openLink(i, 'lk', VERB[p.k])}${actionIcons(d, p, i, l)}</div>${epMore(d, p, l)}</li>`; };

// ---- Today ----
let lit = null; // how many strips were lit last time, so only a new one moves
function progress(d, ps, n, time) {
  const bk = BK.showing(d), all = ps.length + (bk ? 1 : 0), on = n + (bk && !Bk.left(d) ? 1 : 0), up = lit?.d === d && on > lit.on; lit = { d, on };
  return `<div class="prog${up ? ' up' : ''}" style="--on:${on - 1}">${all ? mark(all, on, { w: 64, h: 52, dip: 22, gap: 2.6 }) : ''}<div>${all ? `<b>${on === all ? 'All done' : `${on} of ${all} done`}</b>` : ''}<p class="s">${time}</p></div></div>`;
}
function todayView() {
  const d = P.today(), day = S.days[d], pause = S.kv.pause;
  const notes = (!newWorker && BK.recallNote(d)) || noteCards(d);
  if (pause) return `<div class="head"><div><p class="s">${long(d)}</p><h1>Paused</h1></div></div>${notes}<div class="empty">${ic('today')}<p><b>Take your time</b></p><p class="s">Nothing piles up while you're away, and your streak is safe.${pause.until ? ' Your plan restarts on ' + short(P.plus(pause.until, 1)) + '.' : ''}</p></div><button class="cta" data-a="resume">Resume today</button>${doneList(d)}`;
  if (d < P.START) { const ps = P.shown(S.days[P.START]), w = fmt(P.START, { weekday: 'long' }); return `<div class="head"><div><p class="s">${long(d)}</p><h1>Today</h1></div></div><div class="empty">${ic('today')}<p><b>Your plan starts on ${w}</b></p><p class="s">${fmt(P.START, { day: 'numeric', month: 'long' })} is Day 1. Anything you finish before then goes in your diary.</p></div>${BK.card(d, 0)}${notes}${ps.length ? `<h2>A look at ${w}</h2><ul class="list">${ps.map(p => row(P.START, p)).join('')}</ul>` : ''}${doneList(d)}`; }
  if (!day) return `<h1>Today</h1><div class="empty">${ic('today')}<p><b>Nothing planned</b></p></div>`;
  const ps = P.shown(day), left = ps.filter(p => !P.logFor(p.id)), t = P.total(left), must = ps.find(p => p.k === day.must) || ps[0], others = ps.filter(p => p !== must), n = ps.length - left.length, eye = t.eye, rd = BK.showing(d) ? Bk.left(d) : 0; t.eye += rd;
  const time = left.length || rd ? !left.length ? `Just your reading left, ${hm(rd)}` : [t.eye ? hm(t.eye) + ' to watch and read' : '', t.ear ? hm(t.ear) + ' to hear' : ''].filter(Boolean).join('<br>') : 'Go and tell someone about it.';
  return `<div class="head"><div><p class="s">${long(d)}</p><h1>Today</h1></div><button class="pill" data-a="busy" data-d="${d}" aria-pressed="${day.mode === 'busy'}">Busy day</button></div>${progress(d, ps, n, time)}${BK.card(d, eye)}${notes}${must ? mustCard(d, must) : ''}${others.length ? `<h2>${day.mode === 'busy' ? 'Also finished' : 'When you have time'}</h2><ul class="list">${others.map(p => row(d, p)).join('')}</ul>` : day.mode === 'busy' ? '<p class="s c" style="margin-top:18px">That\'s all for a busy day. The rest is off your list.</p>' : ''}${extra(d, ps)}${MV.foot()}`;
}
const loggedOn = (d, ps = []) => P.logs().filter(l => l.date === d && l.status === 'done' && !ps.some(p => p.id === l.lib)).sort((a, b) => a.created < b.created ? -1 : 1);
const extra = (d, ps) => { const e = loggedOn(d, ps); return e.length ? `<h2>Also logged today</h2><div class="list">${e.map(l => logRow(l)).join('')}</div>` : ''; };
const doneList = d => { const e = loggedOn(d); return e.length ? `<h2>Finished today</h2><div class="list">${e.map(l => logRow(l)).join('')}</div>` : ''; };
function noteCards(d) {
  if (newWorker) return `<div class="note"><div><b>An app update is ready</b><p class="s">Your history stays as it is.</p></div><button data-a="reload">Update</button></div>`;
  const last = S.kv.lastBackup || S.kv.firstUse, age = last ? (Date.now() - new Date(last)) / 864e5 : 0, n = P.logs().length;
  if (n && age >= 7 && S.kv.backupLater !== d) return `<div class="note"><div><b>Time for a backup</b><p class="s">${S.kv.lastBackup ? 'Your last one was ' + Math.floor(age) + ' days ago.' : 'You haven\'t made one yet.'}</p></div><button data-a="backup">Back up</button><button data-a="backup-later" class="s">Later</button></div>`;
  const h = L.health(); if (h.state === 'stopped' && !(S.kv.stopLater > d)) return `<div class="note"><div><b>New picks have stopped arriving</b><p class="s">The last update was ${short(P.iso(new Date(h.ran)))}. Your current picks still work.</p></div><button data-a="top">Top up</button><button data-a="stop-later" class="s">Later</button></div>`;
  const hail = LB.hail(); if (hail) return hail;
  const mind = MV.note(d); if (mind) return mind;
  const few = P.left('film').length; if (few < 14 && !S.kv.settings.far && S.kv.settings.kinds.includes('film') && !(S.kv.fewLater > d)) return `<div class="note"><div><b>${few ? `Only ${few} great films left on your services` : 'No films left on your services'}</b><p class="s">I can plan great ones from elsewhere too. You'd have to find or rent some of them.</p></div><button data-a="far-on">Yes</button><button data-a="few-later" class="s">Later</button></div>`;
  const left = P.left('film').length + (S.kv.settings.far ? Object.values(S.lib.items).filter(i => i.far && !P.isSeen(i)).length : 0); if (left < 14 && S.kv.settings.kinds.includes('film') && !(S.kv.fewLater > d)) return `<div class="note"><div><b>${left ? `Only ${left} films left` : 'No films left'}</b><p class="s">A monthly top-up adds more, chosen for you.</p></div><button data-a="top">Top up</button><button data-a="few-later" class="s">Later</button></div>`;
  const p = P.pace(d);
  if (p) return p.lighter ? `<div class="note"><div><b>Would a lighter plan help?</b><p class="s">You finish about ${p.per} of ${p.of} a day. I could plan just ${p.keep.map(k => KN[k].toLowerCase()).join(', ')}.</p></div><button data-a="pace" data-k="${p.keep.join()}">Yes</button><button data-a="pace" class="s">No</button></div>` : `<div class="note"><div><b>Two weeks in, and the pace suits you</b><p class="s">You finish about ${p.per} of ${p.of} a day. I'll leave it alone.</p></div><button data-a="pace">OK</button></div>`;
  return '';
}

// ---- Week ----
function dayCard(d, open) {
  const day = S.days[d]; if (!day) return '';
  const ps = P.shown(day), must = ps.find(p => p.k === day.must) || ps[0], i = must && P.item(must.id), t = P.total(ps), dn = ps.filter(p => P.doneOn(d, p.id)).length;
  if (day.mode === 'paused' && !ps.length) return `<div class="day"><div class="in"><b>${short(d)}</b><p class="s">Paused</p></div></div>`;
  return `<details class="day" data-day="${d}"${open ? ' open' : ''}><summary>${i ? `<span class="mini art">${art(i)}</span>` : ''}<span><span class="s">${dayName(d)}, ${fmt(d, { day: 'numeric', month: 'short' })}${day.mode === 'busy' ? ' · Busy' : ''}</span><span class="nm">${esc(i ? i.t : day.must === 'book' ? 'Just reading' : 'Nothing planned')}</span><span class="s">${d < P.live() ? `${dn} of ${ps.length} done` : [t.eye ? 'See ' + hm(t.eye) : '', t.ear ? 'Hear ' + hm(t.ear) : ''].filter(Boolean).join(' · ')}</span></span>${ic('go')}</summary><ul>${ps.map(p => { const x = P.item(p.id), l = P.doneOn(d, p.id); return `<li class="${l ? 'done' : ''}"><button data-a="about" data-d="${d}" data-k="${p.k}"><span class="s">${KN[x.k]}${x.min ? ' · ' + hm(x.min) : ''}${x.series ? ' · ' + esc(x.by.split(',')[0]) : ''}${p.k === day.must ? ' · Must-do' : ''}${movedTag(d, p.id)}</span><span class="nm">${esc(x.t)}</span></button>${l || p.k === 'episode' || d < P.live() ? '' : `<button class="ic" data-a="swap" data-d="${d}" data-k="${p.k}" aria-label="Swap ${esc(x.t)}">${ic('swap')}</button>`}<button class="ic chk" data-a="done" data-d="${d}" data-k="${p.k}" aria-label="${l ? 'Finished' : 'Mark finished'}: ${esc(x.t)}">${ic(l ? 'ok' : 'ring')}</button></li>`; }).join('')}</ul></details>`;
}
let openDays = new Set();
function weekView() {
  const now = P.live(); if (S.kv.pause) return `<h1>Week</h1><div class="empty">${ic('week')}<p><b>Your plan is paused</b></p><p class="s">Everything waits in order and moves to the day you come back.</p></div><button class="cta" data-a="resume">Resume today</button>`;
  const ds = Array.from({ length: 7 }, (_, n) => P.plus(now, n)).filter(d => S.days[d]); let theme = '', out = '';
  for (const d of ds) { const x = S.days[d]; if (x.theme && x.theme !== theme) { theme = x.theme; out += `<h2>${esc(theme)}</h2><p class="s">${esc(x.about || '')}</p>`; } out += dayCard(d, openDays.has(d)); }
  const past = P.dates().filter(d => d < now && d >= P.plus(now, -21)).reverse();
  return `<div class="head"><h1>Week</h1><button class="pill" data-a="pause">Pause</button></div>${out || `<div class="empty">${ic('week')}<p><b>Nothing planned</b></p></div>`}${past.length ? `<h2>Earlier days</h2><p class="s">Finished something late? Tick it here and it keeps that day's date.</p>${past.map((d, n) => (d < P.START && !(past[n - 1] < P.START) ? '<h2 class="old">Before Day 1</h2>' : '') + dayCard(d, openDays.has(d))).join('')}` : ''}`;
}

// ---- Add ----
const opt = (v, t, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`;
function addView() {
  const a = addDraft, tip = addMode === 'tip', tips = Object.values(S.recs).filter(r => !r.top && !r.own && !P.logFor(r.id) && !S.kv.no.includes(r.id)).sort((x, y) => x.created < y.created ? 1 : -1);
  return `<h1>Add</h1><div class="kinds three" style="margin:14px 0 4px" role="group" aria-label="What are you adding?"><button data-a="addmode" data-k="log" aria-pressed="${addMode === 'log'}">I finished something</button><button data-a="addmode" data-k="tip" aria-pressed="${tip}">A friend's tip</button><button data-a="addmode" data-k="book" aria-pressed="${addMode === 'book'}">A book</button></div>${addMode === 'book' ? BK.addPage() : `
<form id="addform" novalidate><div class="f"><label for="a-t">Title</label><input id="a-t" name="t" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(a.t)}" list="titles" placeholder="${tip ? 'What did they recommend?' : 'What did you finish?'}"><datalist id="titles">${Object.values(S.lib.items).filter(i => i.k !== 'episode').map(i => `<option value="${esc(i.t)}">`).join('')}</datalist></div>
<div class="f"><span class="lab" id="kl">Kind</span><div class="kinds" role="group" aria-labelledby="kl">${['film', 'series', 'album', 'podcast', 'video', 'article'].map(k => `<button type="button" data-a="addkind" data-k="${k}" aria-pressed="${(a.k || 'film') === k}">${KN[k]}</button>`).join('')}</div></div>
${tip ? `<div class="f"><label for="a-f">Who told you?</label><input id="a-f" name="from" autocomplete="off" autocapitalize="words" value="${esc(a.from)}" placeholder="Their name"></div><div class="f"><label for="a-u">Link, if you have one</label><input id="a-u" name="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" value="${esc(a.url)}" placeholder="https://"></div><div class="f"><label for="a-d">When?</label><select id="a-d" name="day">${opt('', 'Save it for later', a.day || '')}${futureDays().map(d => opt(d, short(d), a.day)).join('')}</select></div>`
      : `<div class="f"><label for="a-d">When did you finish it?</label><input id="a-d" name="date" type="date" max="${P.today()}" value="${esc(a.date || P.today())}"></div>`}
<div class="f"><label for="a-b">${{ film: 'Year or director', album: 'Artist', podcast: 'Show' }[a.k || 'film'] || 'Who made it'}, if you like</label><input id="a-b" name="by" autocomplete="off" value="${esc(a.by)}"></div>
<p id="adderr" class="warn" role="alert"></p><button class="cta" type="submit">${tip ? 'Save the tip' : 'Save it'}</button></form>
${tips.length ? `<h2>Tips from friends</h2><div class="list">${tips.map(r => { const d = P.dates().find(x => x >= P.live() && S.days[x].picks.some(p => p.id === r.id)); return `<button class="log" data-a="tip" data-id="${r.id}"><span class="thumb art">${art(r)}</span><span><span class="nm">${esc(r.t)}</span><span class="s">${KN[r.k]}${r.from ? ', from ' + esc(r.from) : ''}${d ? ' · ' + short(d) : ''}</span></span></button>`; }).join('')}</div>` : ''}`}`;
}
const futureDays = () => P.dates().filter(d => d >= P.live() && S.days[d].mode !== 'paused').slice(0, 14);
function submitAdd() {
  const a = addDraft, t = (a.t || '').trim(), k = a.k || 'film', err = m => { $('#adderr').textContent = m; $('#a-t').focus(); };
  if (!t) return err('Add a title first.');
  const lib = Object.values(S.lib.items).find(i => i.k === k && P.norm(i.t) === P.norm(t)), y = +(/\b(19|20)\d\d\b/.exec(a.by || '') || [0])[0] || lib?.y || null, by = (a.by || '').trim() || lib?.by || '';
  if (addMode === 'tip') {
    const u = (a.url || '').trim(); if (u && !link(u)) { $('#adderr').textContent = 'That link should start with https://'; $('#a-u').focus(); return; }
    if (P.logs().some(l => l.k === k && P.norm(l.t) === P.norm(t) && (!l.y || !y || Math.abs(l.y - y) < 2))) return err('You\'ve already logged that one.');
    const r = { id: 'r-' + P.uid(), k, t, by, y, from: (a.from || '').trim(), url: link(u) || lib?.url || '', at: lib && !u ? lib.at : 'the web', min: lib?.min || null, tags: lib?.tags || [], art: lib?.art || '', why: a.from ? `${a.from.trim()} thinks you should.` : 'You saved this yourself.', ids: lib?.ids, created: new Date().toISOString() };
    const day = a.day; addDraft = { k };
    return act(() => { S.recs[r.id] = r; if (day) { if (!P.place(r.id, day)) return 'busy'; } }, x => x ? 'Saved, but that day\'s slot is already finished' : day ? `Planned for ${short(day)}` : 'Tip saved');
  }
  const date = a.date || P.today(); if (!/^\d{4}-\d\d-\d\d$/.test(date) || date > P.today()) { $('#adderr').textContent = 'Pick today or an earlier date.'; return; }
  addDraft = { k }; const old = lib && P.logFor(lib.id);
  const l = act(() => P.addLog(old || !lib ? { k, t, by, y, tags: lib?.tags, ids: lib?.ids, min: lib?.min, url: lib?.url, art: lib?.art } : lib, date, 'done', { by, y, rewatch: !!old }));
  P.take(l); P.relay(); replaceSeen(); save(); render(); finish(l.id);
}
function replaceSeen() { // a title seen earlier must not stay in the plan. Things finished today stay, with their tick
  for (const d of P.dates()) if (d >= P.live()) for (const p of [...S.days[d].picks]) { const i = P.item(p.id), l = P.logFor(p.id), before = l && (l.status === 'seen' || l.src || (l.date && l.date < P.iso(new Date(l.created)))); if (i && !i.own && (!l || before) && p.k !== 'episode' && P.isSeen(i)) { const n = P.best(p.k, d, i.min); if (n) p.id = n.id; else S.days[d].picks = S.days[d].picks.filter(x => x !== p); } }
}

// ---- Library ----
const face = l => l.k === 'book' && S.books[l.book]?.img ? { ...l, img: S.books[l.book].img } : l; // a photo of their own copy
const BEFORE = { book: 'Read before', article: 'Read before', album: 'Heard before', podcast: 'Heard before' };
const logRow = (l, more = '') => `<button class="log" data-a="log" data-id="${l.id}"><span class="thumb art">${art(face(l))}</span><span><span class="nm">${esc(l.t)}</span><span class="s">${KN[l.k]}${l.k === 'episode' && l.by ? ' · ' + esc(l.by.split(',')[0]) : ''}${l.date ? ' · ' + short(l.date) : ' · ' + (BEFORE[l.k] || 'Seen before')}${l.rating ? ' · <span aria-label="' + l.rating + ' out of 5">' + R.stars(l.rating) + '</span>' : ''}</span>${more}</span></button>`;
const LIB = [['all', 'All'], ['film', 'Movies'], ['series', 'Series'], ['podcast', 'Podcasts'], ['album', 'Music'], ['book', 'Books'], ['video', 'Videos'], ['article', 'Articles']];
const inKind = k => libKind === 'all' || k === libKind || (libKind === 'series' && k === 'episode');
const found = () => P.logs().filter(l => inKind(l.k) && LB.pass(l) && (!filter || P.norm(l.t + l.by + (l.review || '') + (l.from || '') + (S.books[l.book] ? S.books[l.book].notes.map(n => n.t).join(' ') + S.books[l.book].mem.join(' ') + (S.books[l.book].aka || []).join(' ') : '')).includes(P.norm(filter)))).sort((a, b) => ((b.date || '') + b.created) < ((a.date || '') + a.created) ? -1 : 1);
const nothing = (b, s) => `<div class="empty">${ic('library')}<p><b>${b}</b></p><p class="s">${s}</p></div>`;
const count = (n, w) => `<p class="s" role="status" style="margin:0 0 10px">${n.toLocaleString('en-IN')} ${w}</p>`;
function results() {
  if (libLeft) return leftList(); const f = found(), b = filter && inKind('book') ? BK.hits(filter) : [], gone = !filter && !LB.on() && libKind === 'book' ? Bk.all().filter(x => x.st === 'dropped' && !P.logs().some(l => l.book === x.id)) : [], group = (h, xs) => xs.length ? `<h2>${h}</h2><div class="list">${xs.map(x => BK.row(x, x.lang ? `<span class="s" style="display:block">${esc(x.lang)}</span>` : '')).join('')}</div>` : '';
  if (!f.length && !b.length && !gone.length) return LB.on() && !filter ? nothing('Nothing fits that filter', 'Try a wider one.') : filter ? nothing('Nothing matches', 'Try part of a title or a name.') : P.logs().length ? nothing('Nothing finished here yet', 'Tap Not yet to see what\'s waiting.') : nothing('Your history starts with one tick', 'Finish something on Today, or add what you\'ve seen before.');
  return group('In your books', b) + (f.length ? `${b.length ? '<h2>In your history</h2>' : ''}${count(f.length, 'finished' + LB.average(f))}${LB.diary(f)}${f.length > 200 ? `<p class="s c" style="margin-top:12px">Showing the latest 200 of ${f.length}. Search to find the rest.</p>` : ''}` : '') + group('Dropped', gone);
}
const match = s => !filter || P.norm(s).includes(P.norm(filter));
function waiting(k) { // what's left in one category, as rows
  if (k === 'series') return [...P.left('series'), ...EX.others()].filter(s => match(s.t)).map(s => () => EX.serRow(s));
  if (k === 'book') return Bk.all().filter(b => Bk.mine(b) && (b.st === 'unread' || b.st === 'reading') && match(b.t + b.by + (b.aka || []).join(' '))).sort((a, b) => (b.st === 'reading') - (a.st === 'reading') || (P.norm(a.t) < P.norm(b.t) ? -1 : 1)).map(b => () => BK.row(b, `<span class="s" style="display:block">${[b.st === 'reading' ? `Reading, page ${b.page}` : b.p ? b.p + ' pages' : '', esc(b.lang || '')].filter(Boolean).join(' · ')}</span>`)).concat(EX.bookRows(b => match(b.t + (b.by || '') + b.g)));
  return P.left(k).filter(i => (libKind === 'all' || EX.fits(i)) && match(i.t + (i.by || ''))).map(i => () => { const x = i.eps ? P.item(i.eps.find(y => !P.logFor(y))) : i, d = P.dayOf(x?.id); return `<button class="log" data-a="lib-item" data-id="${esc(x?.id)}"><span class="thumb art">${art(x || i)}</span><span><span class="nm">${esc(i.t)}</span><span class="s">${[i.eps ? `${i.eps.filter(y => P.logFor(y)).length} of ${i.eps.length} episodes` : i.min ? hm(i.min) : '', esc(i.at || ''), d && (d === P.today() ? 'Today' : short(d))].filter(Boolean).join(' · ')}</span></span></button>`; });
}
const leftList = () => waitingList() + (filter ? '' : LB.downRow(libKind));
function waitingList() {
  if (libKind !== 'all') { const r = waiting(libKind), own = libKind === 'book' ? Bk.all().filter(b => Bk.mine(b) && (b.st === 'unread' || b.st === 'reading') && match(b.t + b.by + (b.aka || []).join(' '))).length : 0; if (libKind === 'book' && r.length) return `${own ? `<h2 style="margin-top:0">On your shelf <span class="s">${own}</span></h2><div class="list">${r.slice(0, own).map(x => x()).join('')}</div>` : ''}${r.length > own ? `<h2${own ? '' : ' style="margin-top:0"'}>Worth reading <span class="s">${r.length - own}</span></h2><p class="s" style="margin-bottom:10px">The essential ones in every genre. The full list is in Books.</p><div class="list">${r.slice(own).map(x => x()).join('')}</div><button class="cta alt" data-a="lib-books">Browse every genre</button>` : ''}`; return r.length ? `${count(r.length, 'not finished yet')}<div class="list">${drawn(r).map(x => x()).join('')}</div>${more(r.length)}` : filter ? nothing('Nothing matches', 'Try part of a title or a name.') : nothing('Nothing left here', libKind === 'book' ? 'No unread books on your shelf.' : 'You\'ve been through everything in this category.'); }
  const all = LIB.slice(1).map(([k, n]) => [k, n, waiting(k)]).filter(x => x[2].length), just = filter ? [] : justIn();
  return (just.length ? `<h2>Just added</h2><div class="list">${just.slice(0, 5).map(newRow).join('')}</div>` : '') + all.map(([k, n, r]) => `<h2>${n} <span class="s">${r.length}</span></h2><div class="list">${r.slice(0, 3).map(x => x()).join('')}</div>${r.length > 3 ? `<button class="cta alt" data-a="lib-kind" data-k="${k}">See all ${r.length}</button>` : ''}`).join('') || nothing('Nothing matches', 'Try part of a title or a name.');
}
const justIn = () => [...Object.values(S.recs).filter(r => r.top && r.on >= P.plus(P.today(), -14)), ...L.arrivals(P.plus(P.today(), -14))].filter(i => !P.isSeen(i) && !S.kv.no.includes(i.id)).filter((i, n, a) => a.filter((x, m) => m < n && x.k === i.k).length < 2); // at most two of a kind, so one source can't fill it
const newRow = i => `<button class="log" data-a="lib-item" data-id="${esc(i.id)}"><span class="thumb art">${art(i)}</span><span><span class="nm">${esc(i.t)}</span><span class="s">${KN[i.k]} · ${hm(i.min)} · ${esc(i.by)}</span></span></button>`;
function libraryView() {
  return `<h1>Library</h1>${EX.card()}<div class="pills" role="group" aria-label="Category">${LIB.map(([k, n]) => `<button class="pill" data-a="lib-kind" data-k="${k}" aria-pressed="${k === libKind}">${n}</button>`).join('')}</div><div class="split" role="group" aria-label="Finished or not"><button data-a="lib-left" aria-pressed="${!libLeft}">Finished</button><button data-a="lib-left" data-k="1" aria-pressed="${libLeft}">Not yet</button></div><div class="f seek"><label class="vh" for="find">Search your library</label><input id="find" type="search" value="${esc(filter)}" placeholder="Search titles and notes">${libLeft ? '' : `<button class="pill" data-a="dia-open" aria-pressed="${LB.on() > 0}">Filter${LB.on() ? ' · ' + LB.on() : ''}</button>`}</div>${libLeft && !['all', 'series', 'book'].includes(libKind) ? EX.chips(libKind) : ''}<div id="res">${results()}</div>`;
}
function peek(id) { // something from the library that isn't on a day yet
  const i = P.item(id); if (!i) return close(); const d = P.dayOf(id); if (d) return about(d, S.days[d].picks.find(p => p.id === id).k);
  const done = P.logFor(id); if (done) return logSheet(done.id);
  show(`${nav(EX.backTo())}<div class="body">${halo(i)}<div class="poster art${i.art ? ' sq' : ''}">${art(i)}</div><h2 id="sh" class="ttl c" style="margin:0">${esc(i.t)}</h2><p class="s c">${esc(meta(i))}</p><p class="s c">${[KN[i.k], i.min && hm(i.min)].filter(Boolean).join(' · ')}</p><p style="margin-top:14px">${esc(i.why)}</p>${warnText(i) ? `<p class="warn">Contains: ${esc(warnText(i).toLowerCase())}</p>` : ''}${link(i.url) ? openLink(i, 'cta', VERB[i.k] || 'Open') : ''}<button class="cta alt" data-a="lib-done" data-id="${esc(id)}">I finished it</button>${EX.notes(i, false)}${origin(i)}<div class="menu">${i.k === 'episode' || S.kv.pause ? '' : `<button data-a="lib-days" data-id="${esc(id)}">Put it on a day</button>`}${i.series ? `<button data-a="ex-series" data-id="${i.series}">About the series</button>` : ''}<button data-a="lib-seen" data-id="${esc(id)}">I finished it before</button>${i.k === 'episode' ? '' : `<button data-a="lib-no" data-id="${esc(id)}">Not for me</button>`}</div></div>`);
}

// ---- Me ----
function meView() {
  const n = counted().length, st = P.streak(), pg = Bk.pagesRead(), s = S.kv.settings, i = S.libInfo, hl = L.health();
  return `<h1>Me</h1><div class="stats">${[[n, 'Finished'], [st, 'Day streak'], [pg, pg === 1 ? 'Page read' : 'Pages read']].map(([v, t]) => `<div><b>${v.toLocaleString('en-IN')}</b><span class="s">${t}</span></div>`).join('')}</div>
${LB.mine()}${MV.mine().replace(/<\/div>$/, EX.mineRow() + '</div>')}
<h2>Keep it safe</h2><p class="s">Your history is only on this device. Deleting the app icon can erase it, so save a backup each week.</p><div class="menu"><button data-a="backup"><span>Back up now</span><span class="s">${S.kv.lastBackup ? short(P.iso(new Date(S.kv.lastBackup))) : 'Never'}</span></button><button data-a="restore">Restore a backup</button><button data-a="snaps">Undo a restore</button><button data-a="sheet-out">Export a spreadsheet</button></div>
<h2>Letterboxd</h2><div class="menu"><button data-a="lb-in">Import your export file</button><button data-a="lb-out">Export films for Letterboxd</button></div>
<h2>Your picks</h2><div class="menu"><button data-a="setup">Taste and services</button><button data-a="paste">Paste titles you've seen</button><button data-a="top"><span>Monthly top-up</span><span class="s">${S.kv.topup ? short(S.kv.topup) : 'Not yet'}</span></button><button data-a="kinds"><span>What to plan each day</span><span class="s">${s.kinds.length} of 6</span></button>${S.kv.pause ? '<button data-a="resume">Resume my plan</button>' : '<button data-a="pause">Pause for a while</button>'}</div>
<h2>New picks</h2><p class="s">${{ ok: `New titles are found for you twice a week. The last look was ${short(P.iso(new Date(hl.ran || Date.now())))}.`, stopped: `Automatic updates seem to have stopped. The last one was ${short(P.iso(new Date(hl.ran || Date.now())))}. Your current picks still work, and a monthly top-up adds more.`, none: 'New titles will arrive twice a week once the first update has run.' }[hl.state]}</p><div class="menu"><button data-a="check"><span>Check for new picks</span><span class="s">${hl.added ? 'Last added ' + short(hl.added) : 'Updated ' + short(i.updated)}</span></button></div>
<h2>About</h2>
<p class="src">Nothing you log leaves this device unless you share it. When you add a book, its title and author are looked up in Open Library. When you check a top-up, its titles are looked up at Apple, Wikidata and YouTube. Series details from <a href="https://www.tvmaze.com" target="_blank" rel="noopener">TVmaze</a>, under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA</a>. Film and album facts from <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a> and <a href="https://en.wikipedia.org" target="_blank" rel="noopener">Wikipedia</a>. Book details and covers from <a href="https://openlibrary.org" target="_blank" rel="noopener">Open Library</a>. Free classic films come from the <a href="https://archive.org" target="_blank" rel="noopener">Internet Archive</a> and need no subscription. Album and podcast details and covers from Apple. Video pictures from YouTube.</p><div class="sign">${mark(7, 7, LOGO)}<b>Marque</b></div>`;
}

// ---- first opening ----
function setupView() {
  const kv = S.kv, last = 3;
  if (step === 0) return `<div class="start"><div class="hail">${mark(7, 7, { ...LOGO, ramp: EMBER })}</div><h1>Marque</h1><p class="say">Six good things a day, and a book worth your evening.</p><p class="s">A film, an episode, a video, an article, an album and a podcast. Finish what you like, and skip the rest without guilt.</p><button class="cta" data-a="next">Set up my taste</button><button class="cta alt" data-a="backup-in">I have a backup</button></div>`;
  const foot = `<div class="foot"><button class="cta" data-a="${step === last ? 'finish-setup' : 'next'}">${step === last ? (kv.settings.setup ? 'Done' : 'Show me today') : 'Next'}</button></div>`;
  const back = `<div class="nav" style="padding:0"><button data-a="back">Back</button><span class="s">${step} of ${last}</span></div>`;
  if (step === 1) return `<div class="start-body">${back}<h1>How well do you know these?</h1><p class="s" style="margin-top:6px">Tap what fits. Anything you've tried won't be picked for you. You can skip the rest.</p>${S.lib.taste.map(t => { const key = t.t + '|' + t.k, cur = kv.taste[key]; return `<div class="taste" role="radiogroup" aria-label="${esc(t.t)}"><span class="nm">${esc(t.t)}</span><span class="s">${esc(t.by)}</span><div class="seg">${[['loved', 'Loved'], ['fine', 'Fine'], ['disliked', 'Disliked'], ['', 'Not tried']].map(([v, n]) => `<button role="radio" aria-checked="${(cur || '') === v}" data-a="taste" data-id="${esc(key)}" data-k="${v}">${n}</button>`).join('')}</div></div>`; }).join('')}${foot}</div>`;
  if (step === 2) return `<div class="start-body">${back}<h1>Where can you watch?</h1><p class="s" style="margin-top:6px">Films and series from services you turn off get replaced.</p><div class="menu" style="margin-top:18px">${['Netflix', 'Prime Video', 'JioHotstar', 'HBO Max', 'Apple TV', 'SonyLIV', 'ZEE5', 'MUBI'].map(s => `<label><span>${s === 'HBO Max' ? 'HBO Max<br><span class="s">A paid extra inside JioHotstar</span>' : s}</span><input type="checkbox" data-c="service" value="${s}"${kv.settings.services.includes(s) ? ' checked' : ''}></label>`).join('')}<label><span>Great films from anywhere else<br><span class="s">You'd have to find or rent them</span></span><input type="checkbox" data-c="anywhere"${kv.settings.far ? ' checked' : ''}></label></div>${foot}</div>`;
  return `<div class="start-body">${back}<h1>What have you already seen?</h1><p class="s" style="margin-top:6px">I'll keep these out of your picks. You can do this later in Me.</p><div class="menu" style="margin-top:18px"><button data-a="lb-in">Import a Letterboxd file</button><button data-a="paste">Paste a list of titles</button></div><p class="s">${P.logs().length ? P.logs().length + ' titles in your history so far.' : ''}</p>${foot}</div>`;
}

// ---- sheets ----
const halo = i => `<div class="halo art" aria-hidden="true">${art(i)}</div>`; // the artwork's own colours, soft, behind the top of a sheet
function show(html, onclose) {
  sheet.innerHTML = html; view = onclose || null; if (!sheet.open) { sheet.showModal(); sheet.focus(); if (toastEl.matches(':popover-open')) { toastEl.hidePopover(); if (Date.now() - toastAt < 800) toastEl.showPopover(); } }
  sheet.querySelector('.body')?.scrollTo(0, 0); grow();
}
const close = () => sheet.open && sheet.close();
sheet.addEventListener('close', () => { if (sheet.open) return; const f = view; view = null; sheet.innerHTML = ''; EX.leave(); f?.(); render(); });
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
let pull = null; // swipe the top of a sheet down to put it away
sheet.addEventListener('touchstart', e => { pull = e.target.closest('.nav') && e.touches.length === 1 ? { y: e.touches[0].clientY, d: 0 } : null; }, { passive: true });
sheet.addEventListener('touchmove', e => { if (!pull) return; pull.d = Math.max(0, e.touches[0].clientY - pull.y); sheet.style.transition = 'none'; sheet.style.transform = pull.d > 6 ? `translateY(${pull.d}px)` : ''; }, { passive: true });
for (const t of ['touchend', 'touchcancel']) sheet.addEventListener(t, () => { if (!pull) return; const far = pull.d > 90 && t === 'touchend'; pull = null; sheet.style.transition = sheet.style.transform = ''; if (far) close(); });
const nav = (l, r = '') => `<div class="nav"><i class="grab"></i>${l || '<span></span>'}${r || '<button data-a="close">Close</button>'}</div>`;
function grow() { sheet.querySelectorAll('textarea').forEach(t => { t.style.height = 'auto'; t.style.height = Math.max(t.scrollHeight, 74) + 'px'; }); }

function about(d, k) {
  const day = S.days[d], p = day?.picks.find(x => x.k === k), i = P.item(p?.id); if (!i) return close();
  const l = P.logFor(p.id), at = `data-d="${d}" data-k="${k}"`, future = d >= P.live(), personal = P.why(i);
  show(`${nav(EX.backTo())}<div class="body">${halo(i)}<div class="poster art${i.art ? ' sq' : ''}">${art(i)}</div><h2 id="sh" class="ttl c" style="margin:0">${esc(i.t)}</h2><p class="s c">${esc(meta(i))}</p><p class="s c">${KN[i.k]}${i.min ? ' · ' + hm(i.min) : ''} · ${WHEN[k]}</p><p style="margin-top:14px">${esc(i.why)}</p>${personal ? `<p class="s" style="margin-top:6px">${esc(personal)}</p>` : ''}${warnText(i) ? `<p class="warn">Contains: ${esc(warnText(i).toLowerCase())}</p>` : ''}${openLink(i, 'cta', VERB[i.k])}${l ? `<button class="cta alt" data-a="log" data-id="${l.id}">Your notes</button>` : `<button class="cta alt" data-a="done" ${at}>I finished it</button>`}
${EX.notes(i, !!l)}${origin(i)}
${l ? '' : `<div class="menu"><button data-a="instead" ${at}>${{ album: 'Play', podcast: 'Play', article: 'Read' }[k] || 'Watch'} something else</button>${k !== 'episode' ? `${future ? `<button data-a="swap" ${at}>Swap for something else</button>` : ''}<button data-a="seen" ${at}>Already seen it</button><button data-a="no" ${at}>Not for me</button>${future ? `<button data-a="move" ${at}>Move to another day</button>` : ''}` : `${i.series ? `<button data-a="ex-series" data-id="${i.series}">About the series</button><button data-a="seen" ${at}>I've seen this episode</button><button data-a="drop" data-id="${i.series}">Drop this series</button>` : ''}`}${future && day.must !== k ? `<button data-a="must" ${at}>Make it the must-do</button>` : ''}</div>`}
${l && worth(i) ? remember(i) : ''}</div>`);
}
const origin = i => `${i.top ? '<p class="s" style="margin-top:12px">From your top-up with Claude. The warning is Claude\'s too.</p>' : i.auto && i.k !== 'film' && i.k !== 'episode' ? '<p class="s" style="margin-top:12px">Found automatically from a source I trust. Nobody has checked it for strong content.</p>' : ''}${i.far ? `<p class="s" style="margin-top:12px">${esc(i.chk)}.</p>` : i.chk ? `<p class="s" style="margin-top:12px">${esc(i.chk)}${i.auto || i.top ? ', but I haven\'t checked it in India myself' : ''}. ${i.auto || i.top ? 'Added' : 'Last checked'} ${short(i.on)}. ${i.find ? 'The link opens a search there. ' : ''}If it isn't there, swap it.</p>` : i.on ? `<p class="s" style="margin-top:12px">Link checked ${short(i.on)}.</p>` : ''}`;
const worth = i => !!i && !!(i.matter || i.fact || i.next);
const remember = i => `<h2>Worth remembering</h2>${i.matter ? `<div class="box"><h3>Why it matters</h3><p>${esc(i.matter)}</p></div>` : ''}${i.fact ? `<div class="box"><h3>${i.top ? 'One fact, from Claude' : 'One checked fact'}</h3><p>${esc(i.fact)}</p></div>` : ''}${i.next ? `<div class="box"><h3>Try next</h3><p>${esc(i.next)}</p></div>` : ''}`;

// finishing: the entry is saved before this opens, and every letter typed is saved as it is typed
const half = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.6 2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="m12 2.6 2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" fill="currentColor" style="clip-path:inset(0 ${100 - n * 100}% 0 0)"/></svg>`;
const starsHTML = l => `<div class="stars" role="group" aria-label="Your rating${l.rating ? ', ' + l.rating + ' out of 5' : ''}">${[1, 2, 3, 4, 5].map(n => `<span class="star">${half(Math.max(0, Math.min(1, (l.rating || 0) - n + 1)))}<button data-a="rate" data-id="${l.id}" data-k="${n - .5}" aria-label="${n - .5} out of 5" aria-pressed="${l.rating === n - .5}"></button><button data-a="rate" data-id="${l.id}" data-k="${n}" aria-label="${n} out of 5" aria-pressed="${l.rating === n}"></button></span>`).join('')}</div>`;
const batch = l => l.batch ? P.logs().filter(x => x.batch === l.batch).sort((a, b) => a.created < b.created ? -1 : 1) : [];
const withAsk = l => ({ ...l, ask: P.item(l.lib)?.ask });
function finish(id) {
  const l = S.log[id]; if (!l) return close(); const g = batch(l), end = l.k === 'episode' ? ended(l.lib) : '';
  show(`${nav(`<button data-a="unlog" data-id="${id}"${g.length > 1 ? ` data-k="all">Undo all ${g.length}` : '>Undo'}</button>`, '<button data-a="close">Just log it</button>')}<div class="body"><p class="s c">Saved${l.date ? ' for ' + short(l.date) : ''}</p><h2 id="sh" class="ttl c" style="margin:0">${esc(l.t)}</h2>${g.length > 1 ? `<p class="s c" style="margin-top:4px">${span(g.map(x => x.lib))}. Rate them once, or skip it.</p>` : ''}${end ? `<p class="s c" style="margin-top:4px">${esc(end)}</p>` : ''}${EX.tookLine(l)}<div id="stars">${starsHTML(l)}</div>${R.questions(withAsk(l)).map(([k, q, ph]) => `<div class="f"><label for="q-${k}">${esc(q)}</label><textarea id="q-${k}" data-q="${k}" data-id="${id}" rows="2" placeholder="${esc(ph)}">${esc(l.answers?.[k])}</textarea></div>`).join('')}<p class="s">Type, or use the microphone on your keyboard.</p><button class="cta" data-a="${R.reviewable(l) ? 'write' : 'after'}" data-id="${id}">${R.reviewable(l) ? 'Write my review' : worth(P.item(l.lib)) ? 'Save and see why it matters' : 'Save'}</button></div>`);
}
let turn = 0;
function write(id) {
  const l = S.log[id]; if (!l.review) { l.review = R.draft(l, turn = 0); l.updated = new Date().toISOString(); save(); }
  const any = Object.values(l.answers).some(x => x?.trim()), film = l.k === 'film';
  show(`${nav(`<button data-a="finish" data-id="${id}">Back</button>`, `<button data-a="after" data-id="${id}">Next</button>`)}<div class="body"><h2 id="sh" class="ttl c" style="margin:0">Your review</h2><p class="s c">${esc(l.t)}${l.rating ? ' · ' + R.stars(l.rating) : ''}</p><label class="vh" for="rev">Your review</label><textarea id="rev" class="rev" data-rev="${id}" style="margin-top:14px" placeholder="Write a line or two.">${esc(l.review)}</textarea><p class="s" style="margin-top:8px">${any ? 'Made only from your answers. Change anything.' : 'You didn\'t answer the questions, so this is blank. Write it, or go back.'}</p>
${film ? `<button class="cta" data-a="to-lb" data-id="${id}">Copy and open Letterboxd</button>` : `<button class="cta" data-a="card" data-id="${id}">Make a share card</button>`}
<div class="menu">${any ? `<button data-a="again" data-id="${id}">Arrange it another way</button>` : ''}${any || l.review ? `<button data-a="polish" data-id="${id}">Copy a prompt for Claude</button>` : ''}${film ? `<button data-a="card" data-id="${id}">Make a share card</button>` : `<button data-a="copy" data-id="${id}">Copy the review</button>`}</div></div>`);
}
function after(id) { const l = S.log[id], i = P.item(l.lib); if (S.books[l.book]) return BK.mem(l.book); if (!worth(i) && !(i && EX.notes(i, true))) return close(); show(`${nav(`<button data-a="${R.reviewable(l) ? 'write' : 'finish'}" data-id="${id}">Back</button>`, '<button data-a="close">Done</button>')}<div class="body"><h2 id="sh" class="ttl" style="margin:0">${esc(l.t)}</h2>${worth(i) ? remember(i) : ''}${EX.notes(i, true)}<button class="cta" data-a="close">Done</button>${MV.after(l)}</div>`); }
function logSheet(id) {
  const l = S.log[id], i = P.item(l?.lib); if (!l) return close(); const ans = R.questions(withAsk(l)).filter(([k]) => l.answers?.[k]);
  show(`${nav(EX.backTo())}<div class="body">${halo(l)}<div class="poster art${l.art ? ' sq' : ''}">${art(face(l))}</div><h2 id="sh" class="ttl c" style="margin:0">${esc(l.t)}</h2><p class="s c">${esc([KN[l.k], l.by, l.from ? 'from ' + l.from : ''].filter(Boolean).join(' · '))}</p>${starsHTML(l)}${l.review ? `<div class="box"><p>${esc(l.review)}</p></div>` : ''}${ans.map(([k, q]) => `<div class="box"><h3>${esc(q)}</h3><p>${esc(l.answers[k])}</p></div>`).join('')}<div class="f"><label for="ld">Finished on</label><input id="ld" type="date" max="${P.today()}" data-date="${id}" value="${esc(l.date)}"></div><div class="menu">${S.books[l.book] ? `<button data-a="book" data-id="${l.book}">Notes and book details</button>` : ''}<button data-a="finish" data-id="${id}">${ans.length ? 'Edit your answers' : 'Answer the questions'}</button>${R.reviewable(l) ? `<button data-a="write" data-id="${id}">${l.review ? 'Edit or share the review' : 'Write a review'}</button>` : ''}${MV.rows(l)}<button class="red" data-a="unlog" data-id="${id}">Remove from history</button></div>${worth(i) ? remember(i) : ''}${i ? EX.notes(i, true) : ''}</div>`);
}
const ask = (title, text, buttons) => show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 8px">${esc(title)}</h2><p>${esc(text)}</p>${buttons}</div>`);
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const x = document.createElement('textarea'); x.value = t; (sheet.open ? sheet : document.body).append(x); x.select(); const ok = document.execCommand('copy'); x.remove(); return ok; } }
function chooseFile(accept, fn) { const f = document.createElement('input'); f.type = 'file'; f.accept = accept; f.onchange = async () => { if (f.files[0]) try { await fn(f.files[0]); } catch (e) { ask('That didn\'t work', e.message || 'The file couldn\'t be read. Nothing was changed.', '<button class="cta" data-a="close">OK</button>'); } }; window.__file = f; f.click(); }
let pending = null;

// ---- monthly top-up ----
let topRun = 0, topList = [];
const topSheet = (said = '') => show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Monthly top-up</h2><p class="s">Claude finds 20 titles for you. I check each one before it goes in.</p>
<h2>1. Ask Claude</h2><p class="s">The prompt holds your taste, your recent ratings and the titles to avoid. It leaves out your reviews, notes, books and friends' names.</p><details class="peek"><summary>See what it says</summary><p class="s pre">${esc(T.prompt())}</p></details><button class="cta" data-a="top-copy">Copy the prompt</button>
<h2>2. Paste the answer</h2><div class="f"><label for="tt">Claude's answer</label><textarea id="tt" rows="5" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste everything Claude wrote"></textarea></div><p id="toperr" class="warn" role="alert">${esc(said)}</p><button class="cta alt" data-a="top-check">Check them</button></div>`, () => { topRun++; });
function topResult() {
  const ok = topList.filter(r => r.ok === true), open = topList.filter(r => r.ok === 'open'), bad = topList.filter(r => !r.ok), line = (r, s) => `<span><span class="nm">${esc(r.t)}</span><span class="s">${KN[r.k]} · ${s}</span></span>`;
  show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">${ok.length} of ${topList.length} ready</h2>${ok.length ? `<div class="list">${ok.map(r => `<div class="log"><span class="thumb art">${art(r.i)}</span>${line(r, esc(r.i.by) + ' · ' + hm(r.i.min))}</div>`).join('')}</div>` : ''}
${open.length ? `<h2>Open these once</h2><p class="s">I can't read articles from here. Open each one, and if it's real and free, it joins the list.</p><div class="menu">${open.map(r => `<a data-a="top-open" data-k="${topList.indexOf(r)}" href="${esc(r.i.url)}" target="_blank" rel="noopener">${line(r, esc(r.i.at))}</a>`).join('')}</div>` : ''}
${bad.length ? `<h2>Left out</h2><div class="list">${bad.map(r => `<div class="log plain">${line(r, esc(r.why))}</div>`).join('')}</div>` : ''}
${ok.length ? `<button class="cta" data-a="top-add">Add ${ok.length === 1 ? 'it' : 'these ' + ok.length}</button>` : '<button class="cta alt" data-a="top">Back</button>'}</div>`);
}

let epList = [], epTap = 0; const epPicked = () => epList.slice(0, epList.indexOf($('#ep-to').value) + 1), epSay = () => { $('#ep-say').textContent = span(epPicked()); };

// ---- every tap ----
const A = {
  tab: e => { most = 200; tab = e.k; close(); hush(); render(true); },
  toast: () => { const f = undoState; undoState = null; toastEl.hidePopover(); f?.(); },
  close, next: () => { step++; render(true); }, back: () => { step--; if (step < 1 && S.kv.settings.setup) { step = 0; tab = 'me'; S.kv.redo = false; } render(true); },
  'setup-from': () => { close(); A.setup(); }, setup: () => { step = 1; S.kv.redo = true; render(true); },
  taste: e => { if (e.k) S.kv.taste[e.id] = e.k; else delete S.kv.taste[e.id]; e.el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b === e.el)); save(); },
  'finish-setup': async () => { S.kv.settings.setup = true; S.kv.redo = false; S.kv.firstUse ??= new Date().toISOString(); refit(); tab = 'today'; step = 0; navigator.storage?.persist?.().catch(() => {}); await save(); render(true); },
  about: e => about(e.d, e.k), log: e => logSheet(e.id), finish: e => finish(e.id), write: e => write(e.id), after: e => after(e.id),
  done: e => { const p = S.days[e.d]?.picks.find(x => x.k === e.k), i = P.item(p?.id), l = P.logFor(p?.id); if (!i) return; if (l) return logSheet(l.id); const n = P.addLog(i, e.d < P.today() ? e.d : P.today()); P.settle(n); save(); finish(n.id); },
  'ep-next': e => { if (epTap) return; epTap = setTimeout(() => { epTap = 0; }, 600); const i = P.item(e.id); if (!i || P.logFor(e.id)) return render(); act(() => P.addLog(i, P.today()), `Logged ${i.t}`); }, // a double tap logs one
  eps: () => { const i = P.item(P.nextEpisode()); if (!i) return; epList = S.lib.series.find(s => s.id === i.series).eps.filter(x => !P.logFor(x)); const by = {}; for (const x of epList) (by[P.item(x).s] ??= []).push(x);
    show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Watched several</h2><p class="s">${esc(from(i))}. You're up to season ${i.s}, episode ${i.n}.</p><div class="f"><label for="ep-to">Last episode you watched</label><select id="ep-to">${Object.entries(by).map(([s, xs]) => `<optgroup label="Season ${s}">${xs.map(x => `<option value="${esc(x)}"${x === epList[Math.min(1, epList.length - 1)] ? ' selected' : ''}>${P.item(x).n}. ${esc(P.item(x).t)}</option>`).join('')}</optgroup>`).join('')}</select></div><div class="f"><label for="ep-on">When?</label><input id="ep-on" type="date" max="${P.today()}" value="${P.today()}"></div><p id="ep-say" class="c" role="status" style="margin-top:18px;font-weight:600"></p><p id="ep-err" class="warn" role="alert"></p><button class="cta" data-a="eps-go">Log them</button></div>`); epSay(); },
  'eps-go': () => { const on = $('#ep-on').value, ids = epPicked(); if (!/^\d{4}-\d\d-\d\d$/.test(on) || on > P.today()) { $('#ep-err').textContent = 'Pick today or an earlier date.'; return; } const b = P.uid(), t = Date.now(), ls = ids.map((x, n) => P.addLog(P.item(x), on, 'done', { created: new Date(t + n).toISOString(), ...(ids.length > 1 ? { batch: b } : {}) })); save(); finish(ls.at(-1).id); },
  unlog: e => { const l = S.log[e.id]; if (!l) return; const ls = e.k === 'all' ? batch(l) : [l]; close(); act(() => { for (const x of ls) { delete S.log[x.id]; P.giveBack(x); if (x.book) Bk.unfinish(x); } P.relay(); }, ls.length > 1 ? `${ls.length} episodes removed` : 'Removed from history'); },
  rate: e => { const l = S.log[e.id], n = +e.k; l.rating = l.rating === n ? null : n; l.updated = new Date().toISOString(); save(); const s = sheet.querySelector('.stars'), t = document.createElement('div'); t.innerHTML = starsHTML(l); s.replaceWith(t.firstChild); sheet.querySelector(`[data-a=rate][data-k="${n}"]`)?.focus(); },
  swap: e => { const was = P.item(S.days[e.d].picks.find(p => p.k === e.k)?.id), n = P.best(e.k, e.d, was?.min); if (!n) return toast('Nothing left to swap it with yet.'); close(); act(() => P.swap(e.d, e.k, 'swap'), `Swapped for ${n.t}`); },
  seen: e => { close(); act(() => P.swap(e.d, e.k, 'seen'), 'Logged as seen'); }, no: e => { close(); act(() => P.swap(e.d, e.k, 'no'), 'Got it. Fewer like that.'); },
  drop: e => { const s = S.lib.series.find(x => x.id === e.id); close(); act(() => P.drop(e.id), `Dropped ${s.t}`); },
  must: e => { close(); act(() => { S.days[e.d].must = e.k; }, 'Must-do changed'); },
  move: e => show(`${nav(`<button data-a="about" data-d="${e.d}" data-k="${e.k}">Back</button>`)}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Move to which day?</h2><p class="s">It trades places with that day's ${KN[e.k].toLowerCase()}.</p><div class="menu">${futureDays().filter(d => d !== e.d && !P.logFor(S.days[d].picks.find(p => p.k === e.k)?.id)).map(d => `<button data-a="move-to" data-d="${e.d}" data-k="${e.k}" data-id="${d}"><span>${short(d)}</span><span class="s">${esc(P.item(S.days[d].picks.find(p => p.k === e.k)?.id)?.t || 'Free')}</span></button>`).join('')}</div></div>`),
  'move-to': e => { close(); act(() => P.move(e.d, e.k, e.id), `Moved to ${short(e.id)}`); },
  busy: e => { const day = S.days[e.d]; if (day.mode === 'busy') return act(() => P.busy(e.d), 'Back to the full day'); const ps = P.shown(day).filter(p => !P.logFor(p.id)).sort((a, b) => P.item(a.id).min - P.item(b.id).min); const mb = Bk.left(e.d) ? Bk.reading()[0] : null; if (!ps.length && !mb) return toast('You\'ve finished everything already.'); show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Keep just one</h2><p class="s">The rest moves to tomorrow, and your streak is safe.</p><div class="menu">${ps.map(p => `<button data-a="busy-set" data-d="${e.d}" data-k="${p.k}"><span>${esc(P.item(p.id).t)}<br><span class="s">${KN[p.k]}${p.k === day.must ? ', your must-do' : ''}</span></span><span class="s">${hm(P.item(p.id).min)}</span></button>`).join('')}${mb ? `<button data-a="busy-set" data-d="${e.d}" data-k="book"><span>${esc(mb.t)}<br><span class="s">Your book</span></span><span class="s">${hm(Bk.left(e.d))}</span></button>` : ''}</div></div>`); },
  'busy-set': e => { close(); act(() => P.busy(e.d, e.k), 'Busy day on'); },
  pause: () => show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Pause your plan</h2><p class="s">For travel, exams or illness. Your picks wait and nothing piles up.</p><div class="f"><label for="pu">Back on, if you know</label><input id="pu" type="date" min="${P.plus(P.today(), 1)}"></div><button class="cta" data-a="pause-go">Pause now</button></div>`),
  'pause-go': () => { const v = $('#pu').value, back = v > P.today() ? P.plus(v, -1) : null; close(); act(() => P.pause(P.today(), back), 'Paused'); },
  resume: () => act(() => P.resume(), 'Welcome back'),
  pace: e => act(() => { S.kv.paceAsked = P.today(); if (e.k) S.kv.settings.kinds = e.k.split(','); }, e.k ? 'Lighter plan on' : ''),
  addmode: e => { keep(); if (e.k === 'book') BK.reset(); addMode = e.k; render(); }, addkind: e => { keep(); addDraft.k = e.k; render(); },
  tip: e => { const r = S.recs[e.id]; show(`${nav()}<div class="body"><div class="poster art">${art(r)}</div><h2 id="sh" class="ttl c" style="margin:0">${esc(r.t)}</h2><p class="s c">${esc([KN[r.k], r.by, r.from ? 'from ' + r.from : ''].filter(Boolean).join(' · '))}</p>${link(r.url) ? openLink(r, 'cta', 'Open') : ''}<button class="cta alt" data-a="tip-done" data-id="${r.id}">I finished it</button><h2>Put it on a day</h2><p class="s">It takes the ${KN[r.k === 'series' ? 'film' : r.k].toLowerCase()} slot. What was there moves a day later.</p><div class="menu">${futureDays().map(d => `<button data-a="tip-day" data-id="${r.id}" data-d="${d}">${short(d)}</button>`).join('')}<button class="red" data-a="tip-del" data-id="${r.id}">Delete this tip</button></div></div>`); },
  'tip-done': e => { const n = P.addLog(S.recs[e.id], P.today()); P.take(n); save(); finish(n.id); }, 'tip-day': e => { close(); act(() => P.place(e.id, e.d), ok => ok ? `Planned for ${short(e.d)}` : 'That slot is already finished'); },
  'tip-del': e => { close(); act(() => { for (const x of Object.values(S.days)) for (const p of [...x.picks]) if (p.id === e.id) { const n = P.best(p.k, x.date, 60); if (n) p.id = n.id; else x.picks = x.picks.filter(q => q !== p); } delete S.recs[e.id]; }, 'Tip deleted'); },
  again: e => { const l = S.log[e.id], old = l.review; l.review = R.draft(l, ++turn); l.updated = new Date().toISOString(); $('#rev').value = l.review; save('Rearranged', () => { l.review = old; if ($('#rev')) $('#rev').value = old; save(); }); },
  copy: async e => toast(await copyText(S.log[e.id].review) ? 'Copied' : 'Couldn\'t copy. Select the text and copy it.'),
  'to-lb': async e => { const l = S.log[e.id], u = l.ids?.lb ? 'https://letterboxd.com/film/' + l.ids.lb + '/' : 'https://letterboxd.com/search/films/' + encodeURIComponent(l.t) + '/'; const w = window.open('', '_blank'); const ok = await copyText(l.review); if (w) { w.opener = null; w.location = u; } else location.href = u; toast(ok ? 'Copied. Paste it on Letterboxd.' : 'Couldn\'t copy. Select the text and copy it.'); },
  polish: async e => { const ok = await copyText(R.polish(S.log[e.id])); toast(ok ? 'Prompt copied. Paste it into Claude.' : 'Couldn\'t copy the prompt.', ok ? 'Open Claude' : '', () => window.open('https://claude.ai/new', '_blank', 'noopener')); },
  card: async e => { const l = S.log[e.id]; try { await IO.give('review-' + P.norm(l.t).slice(0, 30) + '.png', await R.card(l), 'image/png'); } catch { toast('Couldn\'t make the card.'); } },
  backup: async () => { const at = new Date().toISOString(); if (await IO.give(`marque-backup-${P.today()}.json`, IO.backup(), 'application/json')) { S.kv.lastBackup = at; await save('Backup made. Keep it in Files or iCloud Drive.'); render(); } },
  'backup-later': () => { S.kv.backupLater = P.today(); save(); render(); },
  restore: () => pickBackup(), 'backup-in': () => pickBackup(),
  'restore-go': async e => { const b = pending; pending = null; if (!b) return; sheet.querySelectorAll('[data-a=restore-go]').forEach(x => { x.disabled = true; if (x.dataset.k === e.k) x.textContent = 'Restoring'; }); // a year of entries takes a few seconds
    try { await IO.restore(b, e.k); step = 0; tab = 'today'; close(); render(true); toast(e.k === 'replace' ? 'Backup restored' : 'Backup added to your history'); } catch (x) { ask('Nothing was changed', x.message || 'The backup couldn\'t be restored.', '<button class="cta" data-a="close">OK</button>'); } },
  snaps: async () => { const l = (await file.get('snapshots')) || []; ask('Undo a restore', l.length ? 'I keep a copy of your history from just before each restore, and before the move to Day 1.' : 'There\'s nothing to undo. A safety copy appears here after you restore a backup.', l.length ? `<div class="menu">${l.map((x, n) => `<button data-a="snap-go" data-k="${n}"><span>${new Date(x.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span><span class="s">${Object.keys(x.data.log).length} entries</span></button>`).join('')}</div>` : ''); },
  'snap-go': async e => { const l = await file.get('snapshots'), d = l[+e.k].data; await snapshot('Before going back'); put(d); P.ensure(); await save(); close(); render(true); toast('Your earlier history is back'); },
  'sheet-out': () => IO.give(`marque-${P.today()}.csv`, IO.sheet(), 'text/csv'),
  'lb-out': () => IO.films().length ? IO.give(`letterboxd-${P.today()}.csv`, IO.letterboxd(), 'text/csv') : toast('Finish a film first, then export.'),
  'lb-in': () => chooseFile('.zip,.csv,application/zip,text/csv', async f => { const list = await IO.readLetterboxd(f); pending = list; ask(`${list.length} ${list.length === 1 ? 'film' : 'films'} found`, 'They go into your history with your dates, ratings and reviews. Films already there are skipped.', '<button class="cta" data-a="lb-go">Import them</button>'); }),
  'lb-go': () => { const l = pending; pending = null; close(); act(() => { const n = IO.addFilms(l, 'letterboxd'); replaceSeen(); return n; }, n => n ? `${n} ${n === 1 ? 'film' : 'films'} added` : 'They were all here already'); },
  paste: () => show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Titles you've seen</h2><p class="s">One title per line. Add the year if you know it, like Parasite 2019.</p><div class="f"><label class="vh" for="pt">Titles</label><textarea id="pt" rows="8"></textarea></div><button class="cta" data-a="paste-go">Add them</button></div>`),
  'paste-go': () => { const list = $('#pt').value.split(/\n/).map(x => x.trim()).filter(Boolean).map(IO.line).filter(x => x.t); if (!list.length) return toast('Add at least one title.'); close(); act(() => { const n = IO.addFilms(list, 'pasted'); IO.tidyPasted(); replaceSeen(); P.relay(); return n; }, n => n ? `${n} added as seen` : 'They were all here already'); },
  kinds: () => show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">What to plan each day</h2><p class="s">Turn off anything you never get to.</p><div class="menu">${P.KINDS.map(k => `<label><span>${KN[k]}</span><input type="checkbox" data-c="kind" value="${k}"${S.kv.settings.kinds.includes(k) ? ' checked' : ''}></label>`).join('')}</div></div>`),
  check: async () => { if (!navigator.onLine) return toast('You\'re offline. Your current picks still work.'); try { const r = await L.update(); await save(); render(); toast(r === 'new' ? 'New picks are in' : 'You have the latest picks'); } catch { toast('The new picks didn\'t pass the check, so I kept the old ones.'); } },
  top: () => topSheet(), 'stop-later': () => { S.kv.stopLater = P.plus(P.today(), 7); save(); render(); }, 'far-on': () => act(() => { S.kv.settings.far = true; }, 'Great films from anywhere are in'), 'few-later': () => { S.kv.fewLater = P.plus(P.today(), 7); save(); render(); },
  'top-copy': async () => { const ok = await copyText(T.prompt()); toast(ok ? 'Prompt copied. Paste it into Claude.' : 'Couldn\'t copy the prompt.', ok ? 'Open Claude' : '', () => window.open('https://claude.ai/new', '_blank', 'noopener')); },
  'top-check': async () => {
    const { items, odd } = T.parse($('#tt').value), err = m => { $('#toperr').textContent = m; }; if (!items.length) return err(odd ? 'I couldn\'t read those lines. Ask Claude to use the exact format, with | between the parts.' : 'Paste Claude\'s answer first.'); if (!navigator.onLine) return err('You\'re offline. I need the internet to check these.');
    show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Checking ${items.length} titles</h2><p class="s">This takes up to a minute or two. Keep this open.</p><progress id="topbar" max="${items.length}" value="0" aria-label="Titles checked"></progress><p class="s" id="topnow" role="status"></p></div>`, () => { topRun++; });
    const run = ++topRun, r = await T.checkAll(items, (n, all, t) => { if (run === topRun && $('#topbar')) { $('#topbar').value = n; $('#topnow').textContent = t; } }, () => run !== topRun); if (!r || run !== topRun) return; topList = r; topResult(); },
  'top-open': e => { const r = topList[+e.k]; if (!r) return; r.ok = true; r.i.chk = ''; setTimeout(() => { if (sheet.open) topResult(); }, 400); },
  'top-add': () => { const ok = topList.filter(r => r.ok === true); topList = []; close(); act(() => T.addAll(ok, P.today()), n => `${n} ${n === 1 ? 'pick' : 'picks'} added`); },
  reload: () => { newWorker?.postMessage('go'); },
  'lib-more': () => { most += 200; const y = scrollY; render(); scrollTo(0, y); }, 'lib-kind': e => { most = 200; libKind = e.k; render(); scrollTo(0, 0); }, 'lib-left': e => { most = 200; libLeft = !!e.k; render(); scrollTo(0, 0); }, 'lib-item': e => peek(e.id),
  'lib-books': () => { A['bk-open'](); A['bk-tab']({ k: 'discover' }); },
  'lib-done': e => { const n = P.addLog(P.item(e.id), P.today()); P.take(n); save(); finish(n.id); }, 'lib-seen': e => { close(); act(() => { P.addLog(P.item(e.id), null, 'seen'); }, 'Added to your history'); }, 'lib-no': e => { close(); act(() => { S.kv.no.push(e.id); }, 'Got it. Fewer like that.'); },
  'lib-days': e => show(`${nav(`<button data-a="lib-item" data-id="${esc(e.id)}">Back</button>`)}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Put it on which day?</h2><p class="s">What was there moves a day later.</p><div class="menu">${futureDays().map(d => `<button data-a="tip-day" data-id="${esc(e.id)}" data-d="${d}">${short(d)}</button>`).join('')}</div></div>`)
};
const BK = books({ $, esc, ic, show, nav, act, save, toast, render, close, chooseFile, short, hm, sheet, stars: R.stars, finishSheet: finish, onBooks: () => tab === 'books', go: (t, quietly) => { tab = t; if (!quietly) hush(); render(true); } });
Object.assign(A, BK.A);
const LB = lookback({ most: more, drawn, $, esc, ic, show, nav, act, save, toast, render, row: logRow, short, hm, art, KN }); Object.assign(A, LB.A);
const MV = mindview({ $, esc, ic, show, nav, save, render, close, art, face, KN }); Object.assign(A, MV.A);
const EX = explore({ $, esc, ic, show, nav, act, save, render, close, toast, art, short, hm, KN, finish, link }); Object.assign(A, EX.A);
const pickBackup = () => chooseFile('.json,application/json', async f => { const b = IO.readBackup(await f.text()); pending = b; const n = Object.keys(b.log).length, mine = P.logs().length; ask('Restore this backup?', `Made on ${new Date(b.exported).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}, with ${n} ${n === 1 ? 'entry' : 'entries'}. ${mine ? `You have ${mine} here now. I'll keep a safety copy first.` : ''}`, `${mine ? '<button class="cta" data-a="restore-go" data-k="merge">Add to what I have</button><button class="cta alt" data-a="restore-go" data-k="replace">Replace everything here</button>' : '<button class="cta" data-a="restore-go" data-k="replace">Restore it</button>'}`); });
function refit() { // after taste or services change: future picks they have seen, or can't get, are replaced
  if (!Object.keys(S.days).length) { P.ensure(); return; }
  for (const d of P.dates()) if (d >= P.live()) for (const p of [...S.days[d].picks]) { const i = P.item(p.id); if (!i || P.logFor(p.id) || p.k === 'episode' || i.from !== undefined || p.mine) continue; if (P.isSeen(i) || !P.canGet(i)) { const n = P.best(p.k, d, i.min); if (n) p.id = n.id; else S.days[d].picks = S.days[d].picks.filter(x => x !== p); } }
  P.relay();
}
function keep() { const f = $('#addform'); if (f) for (const x of f.elements) if (x.name) addDraft[x.name] = x.value; }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return; const f = A[el.dataset.a]; if (!f) return;
  try { f({ el, ...el.dataset }); } catch (x) { console.error(x); toast('Something went wrong there. Nothing was lost.'); }
});
document.addEventListener('submit', e => { e.preventDefault(); keep(); submitAdd(); });
document.addEventListener('input', e => {
  const t = e.target, D = t.dataset; if (BK.input(t)) return grow();
  if (D.q) { const l = S.log[D.id]; l.answers[D.q] = t.value; l.updated = new Date().toISOString(); save(); grow(); }
  else if (D.rev) { const l = S.log[D.rev]; l.review = t.value; l.updated = new Date().toISOString(); save(); grow(); }
  else if (t.id === 'find') { filter = t.value; $('#res').innerHTML = results(); }
  else if (t.form?.id === 'addform') keep();
});
document.addEventListener('change', e => {
  const t = e.target, D = t.dataset, set = (list) => t.checked ? [...new Set([...list, t.value])] : list.filter(x => x !== t.value);
  if (D.c === 'service') { S.kv.settings.services = set(S.kv.settings.services); save(); }
  if (D.c === 'anywhere') { S.kv.settings.far = t.checked; save(); } if (D.c === 'far') EX.far(D.id, t.checked);
  if (D.c === 'kind') { const n = P.KINDS.filter(k => set(S.kv.settings.kinds).includes(k)); if (!n.length) { t.checked = true; return toast('Keep at least one.'); } S.kv.settings.kinds = n; save(); }
  if (t.id === 'ep-to') epSay();
  if (D.date) { const l = S.log[D.date]; if (/^\d{4}-\d\d-\d\d$/.test(t.value) && t.value <= P.today()) { l.date = t.value; if (l.status === 'seen') l.status = 'done'; if (l.date < P.START || S.days[l.date]?.picks.some(p => p.id === l.lib)) P.settle(l); P.relay(); l.updated = new Date().toISOString(); save('Date changed'); } else t.value = l.date || ''; }
});
document.addEventListener('toggle', e => { const d = e.target.dataset?.day; if (d) e.target.open ? openDays.add(d) : openDays.delete(d); }, true);

// ---- drawing the screen ----
function render(top) {
  const setup = !S.kv.settings?.setup || !!S.kv.redo, y = scrollY;
  tabs.hidden = setup; document.body.classList.toggle('hello', setup && step === 0);
  app.innerHTML = setup ? setupView() : { today: todayView, week: weekView, books: BK.view, add: addView, library: libraryView, me: meView }[tab](); for (const ps of app.querySelectorAll('.pills')) { const on = ps.querySelector('[aria-pressed=true]'); if (on) ps.scrollLeft = on.offsetLeft - ps.offsetLeft - (ps.clientWidth - on.offsetWidth) / 2; }
  if (!setup) tabs.innerHTML = [['today', 'Today'], ['week', 'Week'], ['books', 'Books'], ['add', 'Add'], ['library', 'Library'], ['me', 'Me']].map(([k, n]) => `<button data-a="tab" data-k="${k}"${tab === k ? ' aria-current="page"' : ''}>${ic(k)}<span>${n}</span></button>`).join('');
  if (top === true) { app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter'); scrollTo(0, 0); app.focus({ preventScroll: true }); } else scrollTo(0, y);
}
async function newDay() { // midnight, or coming back after a while
  if (P.today() === shownDay || !S.lib) return; shownDay = P.today();
  if (S.kv.settings.setup) { P.ensure(); await save(); if (!sheet.open) render(true); }
}
setInterval(newDay, 20000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { newDay(); quiet(); } });
let lastCheck = 0;
async function quiet() { // at most one silent check an hour, never while a sheet is open
  if (!navigator.onLine || sheet.open || !S.kv.settings?.setup || Date.now() - lastCheck < 36e5) return; lastCheck = Date.now();
  try { if (await L.update() === 'new') { await save(); render(); } } catch { /* old library stays */ }
}
app.addEventListener('animationend', e => { if (e.target === app) app.classList.remove('enter'); });
async function start() {
  try { await open(); } catch (e) { app.innerHTML = `<div class="empty"><p><b>Your saved history couldn't be opened</b></p><p class="s">It hasn't been deleted. Close the app fully and open it again. Private browsing can also cause this.</p></div><button class="cta" onclick="location.reload()">Try again</button>`; app.querySelector('button').onclick = () => location.reload(); return; }
  try { await L.load(); } catch (e) { app.innerHTML = `<div class="empty"><p><b>The picks couldn't be opened</b></p><p class="s">Your history is safe. Connect to the internet once and try again.</p></div><button class="cta">Try again</button>`; app.querySelector('button').onclick = () => location.reload(); return; }
  [S.paths, S.bl, S.quiz] = await Promise.all([fetch('library/paths.json').then(r => r.json()).catch(() => null), fetch('library/books.json').then(r => r.json()).catch(() => []), fetch('library/quiz.json').then(r => r.json()).catch(() => null)]);
  if (S.kv.began !== P.START) { if (Object.keys(S.log).length || Object.keys(S.days).length) await snapshot('Before Day 1 moved').catch(() => {}); S.kv.began = P.START; } // a safety copy, before this version changes anything
  P.defaults(); Bk.repair(); Bk.refresh(); if (IO.tidyPasted() && S.kv.settings.setup) replaceSeen(); if (S.kv.settings.setup) P.ensure(); S.kv.redo = false; await save(); render(true); quiet(); BK.work();
}
start();

if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; let once = false;
  navigator.serviceWorker.register('sw.js').then(r => {
    const ready = w => { if (navigator.serviceWorker.controller) { newWorker = w; if (!sheet.open && S.lib && S.kv.settings?.setup) render(); } };
    if (r.waiting) ready(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); }); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if ((had || newWorker) && !once) { once = true; location.reload(); } });
}
