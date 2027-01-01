// Screens for remembering and retelling: quizzes, sixty seconds, and Talk about it.
import { S } from './store.js';
import * as P from './plan.js';
import * as M from './mind.js';
import { stars } from './review.js';
import { mark } from './mark.js';
export function mindview({ $, esc, ic, show, nav, save, render, close, art, face, KN }) {
  const name = l => l.k === 'episode' && l.by ? l.by.split(',')[0] : l.t, things = (n, a) => `${n} ${a}${n === 1 ? '' : 's'}`, still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  // ---- quiz ----
  let q = null; // { list, at, got, again, said }
  const begin = (list, again) => { q = { list, at: 0, got: 0, again, said: null, seen: [] }; ask(); };
  const top = l => `<div class="qt"><span class="thumb art">${art(face(l))}</span><span><span class="nm">${esc(name(l))}</span><span class="s">${esc([l.k === 'episode' ? 'Series' : KN[l.k], q.again && l.date ? 'finished ' + P.asDate(l.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' }) : ''].filter(Boolean).join(' · '))}</span></span></div>`;
  function ask() {
    const x = q.list[q.at], l = S.log[x.id]; if (!l) return close(); const done = q.said !== null, last = q.at === q.list.length - 1;
    show(`${nav(`<span class="s" style="padding-left:8px">${q.at + 1} of ${q.list.length}</span>`)}<div class="body">${top(l)}<h2 id="sh" class="ttl qq" tabindex="-1">${esc(x.q)}</h2>${x.open
      ? done ? `${x.open.map(o => `<div class="box"><h3>${esc(o.h)}</h3><p>${esc(o.t)}</p></div>`).join('')}<div class="two"><button class="cta alt" data-a="qz-open" data-k="0">I'd forgotten</button><button class="cta" data-a="qz-open" data-k="1">I knew it</button></div>` : '<p class="s">There\'s nothing to type.</p><button class="cta" data-a="qz-show">Check</button>'
      : `<div class="opts">${x.all.map((o, n) => { const right = o === x.right, mine = q.said === n; return `<button data-a="qz" data-k="${n}"${done ? ' disabled' : ''} class="${done ? right ? 'yes' : mine ? 'no' : 'dim' : ''}"><span>${esc(o)}</span>${done && right ? `<b>${mine ? 'Yes' : 'This one'}</b>` : done && mine ? '<b>Not quite</b>' : ''}</button>`; }).join('')}</div><p class="vh" role="status">${done ? x.all[q.said] === x.right ? 'Right.' : 'Not quite. It was ' + esc(x.right) : ''}</p>${done ? `<button class="cta" data-a="qz-next">${last ? 'Finish' : 'Next'}</button>` : ''}`}</div>`, render);
    if (done) $('dialog .cta')?.focus({ preventScroll: true });
  }
  const mark1 = ok => { const x = q.list[q.at]; if (ok) q.got++; M.answer(x, ok, q.again); save(); };
  const next = () => { q.said = null; if (++q.at < q.list.length) return ask(); end(); };
  function end() {
    const n = q.got, of = q.list.length, l = S.log[q.list[0].id], t = n === of ? 'You kept all of it' : n ? 'Most of it stuck'.replace('Most', n * 2 >= of ? 'Most' : 'Some') : 'Gone, for now';
    show(`${nav()}<div class="body c"><div class="won">${mark(of, n, { w: 84, h: 84, dip: 34, gap: 4 })}</div><h2 id="sh" class="ttl">${t}</h2><p>${n} of ${of}</p><p class="s" style="margin-top:8px">${n === of ? q.again ? 'I\'ll ask once more in about two months.' : 'I may ask again in three weeks.' : q.again ? 'The ones that slipped come back in a week.' : 'I\'ll ask again in two weeks.'}</p><button class="cta" data-a="close">Done</button>${!q.again && l ? `<button class="cta alt" data-a="tell" data-id="${l.id}">Explain it in 60 seconds</button>` : ''}</div>`, render); q = null;
  }

  // ---- sixty seconds ----
  let clock = null, lock = null, ends = 0, rest = 60, lit = -1, skipped = [];
  const stop = () => { clearInterval(clock); clock = null; lock?.release?.().catch(() => {}); lock = null; };
  const phase = (l, t) => M.parts(l).find(p => t < p.to) || M.parts(l).at(-1);
  const strips = t => mark(7, Math.min(7, Math.ceil(t / 60 * 7)), { w: 150, h: 120, dip: 50, gap: 5 });
  function tellSheet(id) {
    stop(); rest = 60; lit = -1; const l = S.log[id] || M.tell(); if (!l) return show(`${nav()}<div class="body"><div class="empty">${ic('me')}<p><b>Nothing to tell yet</b></p><p class="s">Finish something you like, then practise telling it here.</p></div></div>`);
    show(`${nav()}<div class="body c"><p class="s">Explain it in 60 seconds</p><h2 id="sh" class="ttl" style="margin:0">${esc(name(l))}</h2><div id="clock" class="clock">${strips(0)}<b id="secs">60</b></div><div id="part" class="part"><h3>Say it out loud</h3><p class="s">To a friend, a mirror or the wall. Nothing is recorded.</p></div><button class="cta" data-a="tell-go" data-id="${l.id}">Start</button><ol class="beats">${M.parts(l).map((p, n, a) => `<li><b>${p.h}</b><span class="s">${n ? a[n - 1].to : 0} to ${p.to} s</span><span>${p.s}</span></li>`).join('')}</ol>${id ? '' : '<div class="menu"><button data-a="tell-other" data-id="' + l.id + '">Give me another title</button></div>'}</div>`, () => { stop(); skipped = []; render(); });
  }
  function run(id) {
    const l = S.log[id]; if (!l) return; const b = $('[data-a=tell-go]'); if (clock) { rest = Math.max(0, (ends - Date.now()) / 1000); stop(); b.textContent = 'Carry on'; return; }
    ends = Date.now() + rest * 1000; b.textContent = 'Pause'; navigator.wakeLock?.request('screen').then(x => { if (clock) lock = x; else x.release(); }).catch(() => {});
    const tick = () => { const left = Math.max(0, (ends - Date.now()) / 1000), t = 60 - left, p = phase(l, t); if (!$('#secs')) return stop(); $('#secs').textContent = Math.ceil(left); const n = Math.ceil(t / 60 * 7); if (n !== lit) { lit = n; $('#clock svg').outerHTML = strips(t); } if ($('#part').dataset.h !== p.h) { $('#part').dataset.h = p.h; $('#part').innerHTML = `<h3 role="status">${p.h}</h3><p>${p.s}</p>`; } if (left <= 0) { stop(); check(id); } };
    document.querySelector('.beats')?.setAttribute('hidden', ''); clock = setInterval(tick, 200); tick();
  }
  function check(id) { const l = S.log[id], i = P.item(l.lib), say = M.opinion(l); show(`${nav()}<div class="body"><h2 id="sh" class="ttl c">Time</h2><p class="c">How did it go?</p><div class="two"><button class="cta alt" data-a="tell-done" data-id="${id}" data-k="stuck">I got stuck</button><button class="cta" data-a="tell-done" data-id="${id}" data-k="well">It went well</button></div>${say ? `<div class="box"><h3>You could have used your own line</h3><p>${esc(say)}</p></div>` : ''}${i?.fact ? `<div class="box"><h3>${i.top ? 'Or a fact, from Claude' : 'Or a checked fact'}</h3><p>${esc(i.fact)}</p></div>` : ''}<div class="menu"><button data-a="tell" data-id="${id}">Try it again</button></div></div>`, () => { skipped = []; render(); }); }

  // ---- talk about it ----
  let turn = 0;
  function talkSheet() {
    const { list, more } = M.talk(P.today(), turn);
    show(`${nav()}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 4px">Talk about it</h2>${list.length ? `<p class="s">${list.length === 1 ? 'One thing' : ({ 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five' })[list.length] + ' things'} to bring up. Your take, and a fact to go with it.</p>${list.map(x => card(x)).join('')}${more ? '<button class="cta alt" data-a="talk-more">Show me others</button>' : ''}` : `<div class="empty">${ic('library')}<p><b>Nothing to bring up yet</b></p><p class="s">Finish something and write one line about it. It'll be waiting here before you meet friends.</p></div>`}</div>`);
  }
  const card = ({ l, say, story, fact, matter, claude }) => `<article class="tk"><div class="qt"><span class="thumb art">${art(face(l))}</span><span><h3 class="nm">${esc(name(l))}</h3><span class="s">${esc([l.k === 'episode' ? 'Series' : KN[l.k], l.k === 'episode' ? '' : l.by].filter(Boolean).join(' · '))}</span>${l.rating ? `<span class="gold" aria-label="${l.rating} out of 5">${stars(l.rating)}</span>` : ''}</span></div>
${say ? `<p class="take">${esc(say)}</p>${story ? '<p class="s">This one may give away the story.</p>' : ''}` : ''}${fact ? `<p class="fct"><b>${claude ? 'A fact, from Claude' : 'Did you know?'}</b> ${esc(fact)}</p>` : matter ? `<p class="fct"><b>Why it matters</b> ${esc(matter)}</p>` : ''}<div class="acts">${say ? '' : `<button class="pill" data-a="finish" data-id="${l.id}" aria-label="Add your opinion of ${esc(name(l))}">Add your opinion</button>`}<button class="pill" data-a="tell" data-id="${l.id}" aria-label="Practise telling ${esc(name(l))}">Practise</button></div></article>`;

  // ---- ways in ----
  const note = d => { const o = S.quiz && M.offer(d); if (!o) return ''; const t = o.kind === 'quiz' ? ['What do you still remember?', 'Three questions about things you finished weeks ago.', '<button data-a="qz-back">Try</button>'] : [`Could you explain ${esc(name(o.l))}?`, 'Sixty seconds, out loud, to nobody.', `<button data-a="tell" data-id="${o.l.id}">Try</button>`]; return `<div class="note"><div><b>${t[0]}</b><p class="s">${t[1]}</p></div>${t[2]}<button data-a="mind-later" class="s">Later</button></div>`; };
  const foot = () => M.talk().list.length >= 3 ? '<div class="menu"><button data-a="talk"><span>Meeting friends?</span><span class="s">Talk about it</span></button></div>' : '';
  const mine = () => { const t = M.tally(), n = M.due().length; return `<h2>Remember and retell</h2><div class="menu"><button data-a="talk"><span>Talk about it</span><span class="s">Before you meet friends</span></button><button data-a="qz-back"><span>Quick questions</span><span class="s">${t.of ? `${t.ok} of ${t.of} right` : n ? 'Ready' : 'From week three'}</span></button><button data-a="tell"><span>Explain it in 60 seconds</span><span class="s">${t.told ? things(t.told, 'time') : 'Practise'}</span></button></div>`; };
  const has = l => !!S.quiz && !!M.quiz(l), after = l => has(l) ? `<button class="cta alt" data-a="qz-go" data-id="${l.id}">Quiz me: three questions</button>` : '';
  const rows = l => l.k === 'book' ? '' : `${has(l) ? `<button data-a="qz-go" data-id="${l.id}">Quiz me: three questions</button>` : ''}<button data-a="tell" data-id="${l.id}">Explain it in 60 seconds</button>`;
  return { note, foot, mine, after, rows, A: {
    'qz-go': e => { const l = S.log[e.id], a = l && M.quiz(l); if (a) begin(a, false); }, 'qz-back': () => { const a = M.back(); if (a) return begin(a, true); show(`${nav()}<div class="body"><div class="empty">${ic('library')}<p><b>Nothing to ask just now</b></p><p class="s">Three weeks after you finish something, a question about it can come back. To be asked sooner, open a title in Library and tap Quiz me.</p></div></div>`); },
    qz: e => { if (!q || q.said !== null) return; q.said = +e.k; const x = q.list[q.at]; mark1(x.all[q.said] === x.right); const y = $('dialog .body').scrollTop; ask(); $('dialog .body').scrollTop = y; }, 'qz-next': next, 'qz-show': () => { q.said = 0; ask(); }, 'qz-open': e => { mark1(e.k === '1'); next(); },
    tell: e => tellSheet(e.id), 'tell-go': e => run(e.id), 'tell-other': e => { skipped.push(e.id); const keep = skipped, l = M.tell(P.today(), keep); if (!l) skipped = []; tellSheetNext(l); }, 'tell-done': e => { M.told(S.log[e.id], e.k); save(); close(); },
    talk: () => { turn = 0; talkSheet(); }, 'talk-more': () => { turn++; talkSheet(); }, 'mind-later': () => { M.later(); save(); render(); }
  } };
  function tellSheetNext(l) { const keep = skipped; tellSheet(l?.id); skipped = keep; const b = $('dialog .body'); if (b && l) b.insertAdjacentHTML('beforeend', `<div class="menu"><button data-a="tell-other" data-id="${l.id}">Give me another title</button></div>`); }
}
