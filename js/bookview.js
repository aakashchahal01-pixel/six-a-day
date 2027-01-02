// The Books tab: what it shows and what each tap does. The rules live in books.js.
import { S } from './store.js';
import * as P from './plan.js'; import * as B from './books.js'; import * as IO from './io.js';
import { art } from './art.js'; import { discover } from './discover.js';
export function books(ui) {
  const { $, esc, ic, show, nav, act, save, toast, render, close, chooseFile, short, hm, finishSheet, stars, sheet } = ui;
  let sub = 'reading', draft = { q: '', list: null, pick: null, busy: false, err: '' }, working = false, stalled = false;
  const cov = (b, c = '') => `<span class="cov art ${c}">${art({ ...b, k: 'book' })}</span>`;
  const own = b => `<div class="halo art" aria-hidden="true">${art({ ...b, k: 'book' })}</div>`;
  const who = b => [b.by, B.year(b.y)].filter(Boolean).join(', '), pct = b => b.p ? Math.min(100, Math.round(b.page / b.p * 100)) : null;
  const at = b => `Page ${b.page}${b.p ? ' of ' + b.p : ''}`, day = d => P.asDate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', ...(d.slice(0, 4) !== P.today().slice(0, 4) && { year: 'numeric' }) });
  const body = (title, html, l, r) => show(`${nav(l, r)}<div class="body"><h2 id="sh" class="ttl" style="margin:0 0 6px">${esc(title)}</h2>${html}</div>`);
  const row = (b, extra = '') => `<button class="bk" data-a="book" data-id="${b.id}">${cov(b)}<span><span class="nm">${esc(b.t)}</span><span class="s">${esc(who(b))}</span>${extra}</span></button>`;
  const list = (h, bs, f, n) => bs.length ? `<h2>${h}${n ? ` <span class="s">${bs.length}</span>` : ''}</h2><div class="list">${bs.map(b => row(b, f?.(b) || '')).join('')}</div>` : '';
  const line = t => `<span class="s" style="display:block">${esc(t)}</span>`;
  const since = () => Math.max(0, Math.round((Date.now() - S.kv.timer.at) / 6e4));

  const DS = discover(ui, { cov, halo: own, who, body, list, line, day, book: id => book(id) });

  // ---- the pages ----
  function goalText(b) {
    const d = P.today(), m = B.minutesOn(d), g = B.cfg().goal, left = B.left(d);
    if (S.kv.pause) return '<b>Your plan is paused.</b> No goal until you\'re back.';
    if (B.resting(d)) return m ? `<b>Busy day, and you still read ${hm(m)}.</b>` : '<b>Busy day, so there\'s no goal.</b>';
    if (!left) return `<b>Done for today.</b> You read about ${hm(m)}.`;
    const n = Math.max(1, Math.round(left / B.perPage(b))); return `<b>Today: ${m ? 'about ' + hm(left) + ' left' : hm(g)}, about ${n} ${n === 1 ? 'page' : 'pages'}.</b>`;
  }
  function endText(b) {
    if (!b.p) return 'Add the number of pages to see when you\'ll finish.'; const e = B.ends(b); if (!e) return '';
    return B.pace(b).real ? `At your pace you'll finish around ${day(e)}.` : `If you keep to your goal, you'll finish around ${day(e)}.`;
  }
  function readingPage() {
    const [a, b] = B.reading(), t = S.kv.timer, g = B.newGoal();
    if (!a) { const next = B.all().some(x => x.st === 'unread' && B.mine(x)); return `<div class="empty">${ic('books')}<p><b>What are you reading?</b></p><p class="s">Keep one main book, and a second if you like.</p></div><button class="cta" data-a="bk-add">Add a book</button>${next ? '<button class="cta alt" data-a="bk-tab" data-k="mine">Choose from my books</button>' : ''}<button class="cta alt" data-a="bk-tab" data-k="next">Help me choose</button>`; }
    const on = t?.b === a.id;
    return `<section class="now"><button class="top" data-a="book" data-id="${a.id}">${cov(a)}<span><span class="s">Main book</span><span class="ttl">${esc(a.t)}</span><span class="s">${esc(a.by)}</span></span></button>${a.p ? `<div class="bar"><i style="width:${pct(a)}%"></i></div>` : ''}<div class="two s"${a.p ? '' : ' style="margin-top:12px"'}><span>${at(a)}</span><span>${a.p ? pct(a) + '%' : ''}</span></div><p class="why">${goalText(a)} ${endText(a)}</p>
${on ? `<p class="why"><b>Timer: <span id="tmr">${hm(since())}</span></b></p><div class="acts b"><button class="pill k" data-a="bk-stop">Stop and save</button><button class="pill" data-a="bk-cancel">Cancel timer</button></div>` : `<div class="acts b"><button class="pill k" data-a="bk-plus" data-id="${a.id}" aria-label="Add 10 pages">+10 pages</button><button class="pill" data-a="bk-page" data-id="${a.id}">Set page</button><button class="pill" data-a="bk-timer" data-id="${a.id}">Timer</button></div>`}</section>
${g ? `<div class="note"><div><b>Make your goal ${hm(g)} a day?</b><p class="s">That's closer to how much you read.</p></div><button data-a="bk-goal" data-k="${g}">Yes</button><button data-a="bk-goal" class="s">No</button></div>` : ''}
${b ? list('Second book', [b], x => line(at(x) + (x.p ? `, ${pct(x)}%` : ''))) : ''}
<div class="menu" style="margin-top:24px"><button data-a="bk-goals"><span>Daily goal</span><span class="s">${hm(B.cfg().goal)}</span></button>${b ? '' : '<button data-a="bk-tab" data-k="mine">Pick a second book</button>'}</div>`;
  }
  function minePage() {
    const all = B.all(), on = s => all.filter(b => b.st === s && B.mine(b)).sort((a, b) => s === 'finished' ? (a.updated > b.updated ? -1 : 1) : P.norm(a.t) < P.norm(b.t) ? -1 : 1), ask = all.filter(b => b.m === 'ask'), wait = all.filter(b => b.m === 'wait').length;
    const top = '<div class="acts b"><button class="pill k" data-a="bk-add">Add a book</button><button class="pill" data-a="bk-list">Add a list</button></div>';
    if (!all.some(B.mine)) return `${top}<div class="empty">${ic('books')}<p><b>No books yet</b></p><p class="s">Add one, or paste every book you own in one go.</p></div>`;
    return `${top}${wait ? `<p class="s" role="status" style="margin-top:14px">${stalled || !navigator.onLine ? `${wait} ${wait === 1 ? 'book is' : 'books are'} waiting to be looked up. I'll try again when you're online.` : `Looking up ${wait} ${wait === 1 ? 'book' : 'books'}. You can carry on.`}</p>` : ''}
${ask.length ? `<h2>Is this the right book?</h2><p class="s" style="margin-bottom:8px">I wasn't sure about ${ask.length === 1 ? 'this one' : 'these'}.</p><div class="list">${ask.map(b => `<button class="bk" data-a="bk-which" data-id="${b.id}">${cov(b)}<span><span class="nm">${esc(b.t)}</span><span class="s">${esc(b.by || 'Tap to choose')}</span></span></button>`).join('')}</div>` : ''}
${list('Reading', on('reading'), b => line(at(b)))}${list('Not read yet', on('unread').filter(b => b.m !== 'ask'), b => line([b.page ? `Set aside on page ${b.page}` : b.p ? b.p + ' pages' : '', b.lang].filter(Boolean).join(' · ')), 1)}${list('Finished', on('finished'), b => { const l = P.logs().find(x => x.book === b.id && x.rating); return l ? `<span class="s" style="display:block" aria-label="${l.rating} out of 5">${stars(l.rating)}</span>` : line([B.SAID[b.op], b.lang].filter(Boolean).join(' · ')); }, 1)}${list('Dropped', on('dropped'), b => line([b.page ? `Stopped on page ${b.page}` : '', b.lang].filter(Boolean).join(' · ')), 1)}`;
  }
  const notesOf = b => [...b.notes].sort((x, y) => (x.p ?? 1e9) - (y.p ?? 1e9) || (x.at < y.at ? -1 : 1)).map(n => `<button class="box nt" data-a="bk-note" data-id="${b.id}" data-k="${n.id}"><span class="s">${n.k === 'quote' ? 'Quote' : 'Thought'}${n.p ? ', page ' + n.p : ''}</span><span class="tx">${n.k === 'quote' ? '“' + esc(n.t) + '”' : esc(n.t)}</span></button>`).join('');
  function notesPage() {
    const bs = B.all().filter(b => b.notes.length).sort((a, b) => a.notes.at(-1).at > b.notes.at(-1).at ? -1 : 1);
    return `${B.all().length ? '<button class="cta" data-a="bk-note">Add a note</button>' : ''}${bs.length ? bs.map(b => `<h2>${esc(b.t)}</h2>${notesOf(b)}`).join('') : `<div class="empty">${ic('books')}<p><b>No notes yet</b></p><p class="s">Save a quote or a thought with its page, so you can find it again.</p></div>`}`;
  }
  const view = () => `<h1>Books</h1><div class="pills" role="group" aria-label="Books sections">${[['reading', 'Reading'], ['mine', 'My books'], ['discover', 'Discover'], ['buy', 'To buy'], ['next', 'Read next'], ['notes', 'Notes']].map(([k, n]) => `<button class="pill" data-a="bk-tab" data-k="${k}" aria-pressed="${k === sub}">${n}</button>`).join('')}</div>${{ reading: readingPage, mine: minePage, notes: notesPage, ...DS.views }[sub]()}`;

  // ---- Today ----
  const showing = d => { const a = B.reading()[0], x = S.days[d]; return a && !S.kv.pause && (x?.mode !== 'busy' || x.must === 'book' || a.reads.some(r => r.d === d)) ? a : null; };
  function card(d, eye) {
    const a = showing(d); if (!a) return ''; const left = B.left(d), x = S.days[d], we = [0, 6].includes(P.asDate(d).getDay()), p = x?.picks.find(q => q.k === 'article');
    const full = left && x?.mode !== 'busy' && eye + left > (we ? 250 : 200) && p && !P.logFor(p.id) && x.must !== 'article' && !x.keepArticle && S.kv.settings.kinds.includes('article');
    return `<button class="cont" data-a="bk-open">${cov(a)}<span><span class="s">Continue reading</span><span class="nm">${esc(a.t)}</span><span class="s">Page ${a.page}. ${left ? hm(left) + (B.minutesOn(d) ? ' left' : '') + ' today' : B.resting(d) ? 'No goal today' : 'Done for today'}</span></span>${ic('go')}</button>${full ? `<div class="note"><div><b>It's a full day</b><p class="s">Read your book instead of the article?</p></div><button data-a="bk-instead">Yes</button><button data-a="bk-keep" class="s">No</button></div>` : ''}`;
  }
  const recallNote = d => { const b = B.due(d); return b ? `<div class="note"><div><b>What do you remember from ${esc(b.t)}?</b><p class="s">Say it out loud, then check.</p></div><button data-a="bk-recall" data-id="${b.id}">Check</button><button data-a="bk-recall-later" data-id="${b.id}" class="s">Later</button></div>` : ''; };

  // ---- a book's own page ----
  function book(id) {
    const b = S.books[id]; if (!b) return close(); const l = P.logs().filter(x => x.book === id).sort((x, y) => (x.date || '') < (y.date || '') ? 1 : -1)[0], r = b.st === 'reading', f = b.st === 'finished', wish = !B.mine(b);
    show(`${nav()}<div class="body">${own(b)}${cov(b, 'hero')}<h2 id="sh" class="ttl c" style="margin:0">${esc(b.t)}</h2><p class="s c">${esc(who(b))}</p><p class="s c">${esc([b.p ? b.p + ' pages' : '', b.lang, b.d, b.g, b.from].filter(Boolean).join(' · '))}</p>
${r ? `${b.p ? `<div class="bar"><i style="width:${pct(b)}%"></i></div>` : ''}<div class="two s"${b.p ? '' : ' style="margin-top:12px"'}><span>${at(b)}</span><span>${b.p ? pct(b) + '%' : ''}</span></div><p class="s" style="margin-top:4px">${b.slot === 1 || B.pace(b).real ? endText(b) : ''}</p><button class="cta" data-a="bk-page" data-id="${id}">Set page</button><button class="cta alt" data-a="bk-finish" data-id="${id}">I finished it</button>`
      : f ? `${l?.rating ? `<p class="c" style="color:var(--star);font-size:1.3rem;margin-top:8px" aria-label="${l.rating} out of 5">${stars(l.rating)}</p>` : ''}${l?.review ? `<div class="box"><p>${esc(l.review)}</p></div>` : ''}${l ? `<button class="cta" data-a="log" data-id="${l.id}">Your rating and review</button>` : ''}<button class="cta alt" data-a="bk-start" data-id="${id}">Read it again</button>`
      : wish ? DS.buy(b) : `<button class="cta" data-a="bk-start" data-id="${id}">${b.page ? 'Pick it up again' : 'Start reading'}</button><button class="cta alt" data-a="bk-read" data-id="${id}">I've already read it</button>`}
${B.SAID[b.op] && !l?.rating ? `<p class="s c" style="margin-top:12px">You said: ${B.SAID[b.op].toLowerCase()}</p>` : ''}${DS.about(b)}
${f ? `<h2>Three things worth remembering</h2>${b.mem.some(x => x.trim()) ? b.mem.filter(x => x.trim()).map(x => `<div class="box"><p>${esc(x)}</p></div>`).join('') : ''}<button class="cta alt" data-a="bk-mem" data-id="${id}">${b.mem.some(x => x.trim()) ? 'Change them' : 'Write them down'}</button>` : ''}
<h2>Notes</h2>${notesOf(b)}<button class="cta alt" data-a="bk-note" data-id="${id}">Add a note</button>
<div class="menu" style="margin-top:28px"><button data-a="bk-edit" data-id="${id}">Edit details</button>${r && b.slot === 2 ? `<button data-a="bk-main" data-id="${id}">Make it my main book</button>` : ''}${r ? `<button data-a="bk-aside" data-id="${id}">Set it aside for now</button><button data-a="bk-drop" data-id="${id}">Drop it</button>` : b.st === 'unread' && b.page ? `<button data-a="bk-drop" data-id="${id}">Drop it</button>` : ''}<button class="red" data-a="bk-del" data-id="${id}">Remove from my ${wish ? 'to-buy list' : 'books'}</button></div></div>`);
  }
  function pageSheet(id, min) {
    const b = S.books[id]; if (!b) return close();
    body('Where did you stop?', `<p class="s">${esc(b.t)}</p><div class="f"><label for="pg">Page</label><input id="pg" inputmode="numeric" autocomplete="off" enterkeyhint="done" value="${min == null ? '' : b.page}" placeholder="You were on ${b.page}"></div><div class="f"><label for="pm">Minutes, if you know</label><input id="pm" inputmode="numeric" autocomplete="off" value="${min ?? ''}"></div><div class="f"><label for="pt">Pages in your copy</label><input id="pt" inputmode="numeric" autocomplete="off" value="${b.p || ''}"></div><p id="pgerr" class="warn" role="alert"></p><button class="cta" data-a="bk-page-save" data-id="${id}">Save page</button>`);
    $('#pg').focus(); $('#pg').select?.();
  }
  function savePage(id) {
    const b = S.books[id], v = s => $(s).value.trim(), whole = s => /^\d{1,4}$/.test(s), bad = (s, m) => { $('#pgerr').textContent = m; $(s).focus(); }, pg = v('#pg'), pt = v('#pt'), pm = v('#pm');
    if (pt && (!whole(pt) || +pt < 1)) return bad('#pt', 'Write the number of pages, like 320.'); if (pm && !whole(pm)) return bad('#pm', 'Write the minutes as a number.');
    if (!whole(pg)) return bad('#pg', 'Write the page number, like 48.'); if (pt && +pg > +pt) return bad('#pg', `That's past the last page. If your copy is longer, change ${pt} below.`);
    close(); moved(id, () => { const x = S.books[id]; x.p = pt ? +pt : null; if (S.kv.timer?.b === id) S.kv.timer = null; B.setPage(x, +pg, +pm || 0); });
  }
  function moved(id, fn) { act(fn, () => `Page ${S.books[id].page} saved`); const b = S.books[id]; if (b.p && b.page >= b.p) body('Is that the end?', `<p>You've reached the last page of ${esc(b.t)}.</p><button class="cta" data-a="bk-finish" data-id="${id}">I finished it</button><button class="cta alt" data-a="close">Not yet</button>`); }

  // ---- adding ----
  const choice = (x, n) => `<button class="bk" data-a="bk-choose" data-k="${n}">${cov(x)}<span><span class="nm">${esc(x.t)}</span><span class="s">${esc(who(x))}</span>${B.have(x) ? '<span class="tag">Already in your books</span>' : ''}</span></button>`;
  const found = () => `${draft.busy ? '<p class="s" role="status">Looking…</p>' : ''}${draft.err ? `<p class="warn" role="alert">${esc(draft.err)}</p>` : ''}${draft.list ? draft.list.length ? `<div class="list">${draft.list.map(choice).join('')}</div>` : '<p class="s">Nothing matches that. Check the spelling, or add it as you typed it.</p>' : ''}${draft.list || draft.err ? '<button class="cta alt" data-a="bk-typed">Add it as I typed it</button>' : ''}`;
  const addForm = () => `<div class="f"><label for="bq">Title, author or ISBN</label><input id="bq" autocomplete="off" autocapitalize="words" enterkeyhint="search" value="${esc(draft.q)}" placeholder="Samskara Ananthamurthy"></div><button class="cta" data-a="bk-find">Find it</button><div id="bres" style="margin-top:16px">${found()}</div>`;
  const redraw = () => { if ($('#bres')) $('#bres').innerHTML = found(); };
  async function find() {
    const q = draft.q.trim(); if (!q) { draft.err = ''; $('#bq')?.focus(); return; } const mine = ++find.n; $('#bq')?.blur();
    const near = (S.bl || []).filter(b => P.norm(b.t + b.by).includes(P.norm(q)) || B.readings(q).some(w => B.inLibrary(w) === b)).map(b => ({ ...b, key: '' })); Object.assign(draft, { list: near.length ? near : null, busy: true, err: '' }); redraw();
    try { const r = await B.search(q); if (mine !== find.n) return; draft.list = [...near, ...r.filter(x => !near.some(n => B.same(n, x)))].slice(0, 8); } catch { if (mine !== find.n) return; draft.err = navigator.onLine ? 'The book catalogue isn\'t answering. Try again, or add it as you typed it.' : 'You\'re offline. Add it as you typed it, and I\'ll look it up later.'; }
    draft.busy = false; redraw();
  } find.n = 0;
  function shelf(x) { // where should it go?
    draft.pick = x; const h = B.have(x); if (h) return book(h.id);
    show(`${nav()}<div class="body">${own(x)}${cov(x, 'hero')}<h2 id="sh" class="ttl c" style="margin:0">${esc(x.t)}</h2><p class="s c">${esc(who(x))}</p><button class="cta" data-a="bk-put" data-k="unread">I have it, not read yet</button><button class="cta alt" data-a="bk-put" data-k="reading">I'm reading it now</button><button class="cta alt" data-a="bk-put" data-k="finished">I've already read it</button><button class="cta alt" data-a="bk-put" data-k="want">I want to buy it</button></div>`);
  }
  function startSheet(id) {
    const b = S.books[id], cur = B.reading().filter(x => x.id !== id), again = b.st === 'finished', slot = (n, t, s) => `<button class="cta${n === (cur.some(x => x.slot === 1) ? 2 : 1) ? '' : ' alt'}" data-a="bk-start-go" data-id="${id}" data-k="${n}">${t}</button>${s ? `<p class="s c" style="margin-top:6px">${esc(s)}</p>` : ''}`, held = n => cur.find(x => x.slot === n);
    body(b.t, `<div class="f"><label for="sp">Which page are you on?</label><input id="sp" inputmode="numeric" autocomplete="off" value="${again ? 0 : b.page}"></div><p id="sperr" class="warn" role="alert"></p>${slot(1, 'Make it my main book', held(1) ? `${held(1).t} goes back to your shelf with its page kept.` : '')}${cur.length ? slot(2, 'Make it my second book', held(2) ? `${held(2).t} goes back to your shelf with its page kept.` : '') : ''}`);
  }

  // ---- looking up typed books, one a second so the free catalogue isn't strained ----
  async function work() {
    if (working || !navigator.onLine) return; working = true; stalled = false; let changed = false;
    try {
      for (;;) {
        const b = B.all().find(x => x.m === 'wait'); if (!b) break; const id = b.id;
        const m = await B.lookup(b.raw || b.t), x = S.books[id]; // undo may have replaced it meanwhile
        if (x?.m === 'wait') { if (m.sure) B.settle(x, m.sure); else { x.m = 'ask'; x.cand = m.ask; } changed = true; await save(); if (!sheet.open && ui.onBooks()) render(); }
        await new Promise(r => setTimeout(r, 1000));
      }
    } catch { stalled = true; }
    working = false; if ((changed || stalled) && !sheet.open && ui.onBooks()) render();
  }
  addEventListener('online', work);
  const added = r => r.added ? `${r.added} ${r.added === 1 ? 'book' : 'books'} added${r.dup ? `, ${r.dup} already here` : ''}` : r.dup ? 'They were all here already' : 'I couldn\'t find any titles there';

  // ---- a private list, and covers ----
  let inbox = null;
  function shelfSheet(l) { // says what's in the file before anything is added
    inbox = l; const n = s => l.filter(x => x.st === s).length, c = l.filter(x => B.have(x)).length;
    body(`${l.length} ${l.length === 1 ? 'book' : 'books'} in this list`, `<div class="menu">${[['Read', n('finished')], ['Dropped', n('dropped')], ['Not read yet', n('unread')]].map(([t, v]) => `<div><span>${t}</span><span class="s">${v}</span></div>`).join('')}</div><p class="s">They go into My books. I won't use them to guess your taste.${c ? ` ${c} ${c === 1 ? 'is' : 'are'} already here, and your history there stays as it is.` : ''}</p><button class="cta" data-a="bk-shelf">Add them</button>`);
  }
  async function coverSheet(id) {
    const b = S.books[id], put = h => { if ($('#cvs')?.dataset.id === id) $('#cvs').innerHTML = h; };
    body('Change the cover', `<p class="s">${esc(b.t)}</p><button class="cta" data-a="bk-photo" data-id="${id}">Use a photo of my copy</button><button class="cta alt" data-a="bk-cover-set" data-id="${id}">Use a plain cover</button><h2>Other covers</h2><div id="cvs" data-id="${id}"><p class="s" role="status">Looking…</p></div>`);
    try { const cs = await B.covers(b); put(cs.length ? `<div class="cvs">${cs.map((c, i) => `<button data-a="bk-cover-set" data-id="${id}" data-k="${c}" aria-label="Cover ${i + 1}">${cov({ t: b.t, c })}</button>`).join('')}</div>` : '<p class="s">Open Library has no covers for this one.</p>'); } catch { put(`<p class="s">${navigator.onLine ? 'The book catalogue isn\'t answering. Try again in a while.' : 'You\'re offline, so I can\'t look for covers.'}</p>`); }
  }
  async function shrink(f) { // small enough to live in the backup
    const im = new Image(), u = URL.createObjectURL(f); try { im.src = u; await im.decode(); const w = 300, h = 450, k = Math.max(w / im.naturalWidth, h / im.naturalHeight), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, (w - im.naturalWidth * k) / 2, (h - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); return c.toDataURL('image/jpeg', .8); } catch { throw Error('That picture couldn\'t be read. Nothing was changed.'); } finally { URL.revokeObjectURL(u); }
  }

  // ---- notes ----
  function noteSheet(id, nid) {
    const keep = S.kv.noteDraft, n = nid ? S.books[id]?.notes.find(x => x.id === nid) : null, cur = id || keep?.b || B.reading()[0]?.id, bs = B.all().sort((a, b) => (b.st === 'reading') - (a.st === 'reading') || (P.norm(a.t) < P.norm(b.t) ? -1 : 1));
    const d = n ? { ...n } : S.kv.noteDraft = keep && (!id || keep.b === id) ? keep : { b: S.books[cur] ? cur : bs[0]?.id, k: 'thought', t: '', p: '' };
    body(n ? 'Your note' : 'Add a note', `${n || id ? `<p class="s">${esc(S.books[id].t)}</p>` : `<div class="f"><label for="nb">Book</label><select id="nb">${bs.map(b => `<option value="${b.id}"${b.id === d.b ? ' selected' : ''}>${esc(b.t)}</option>`).join('')}</select></div>`}<div class="kinds" role="group" aria-label="Kind of note" style="margin-top:12px">${[['thought', 'Thought'], ['quote', 'Quote']].map(([k, t]) => `<button data-a="bk-nk" data-k="${k}" aria-pressed="${d.k === k}">${t}</button>`).join('')}</div><div class="f"><label for="nt">What do you want to keep?</label><textarea id="nt" rows="4">${esc(d.t)}</textarea></div><p class="s">Type, or use the microphone on your keyboard.</p><div class="f"><label for="np">Page, if you like</label><input id="np" inputmode="numeric" autocomplete="off" value="${d.p || ''}"></div><p id="nerr" class="warn" role="alert"></p><button class="cta" data-a="bk-note-save" data-id="${id || ''}" data-k="${nid || ''}">Save note</button>${n ? `<button class="cta alt" style="color:var(--bad)" data-a="bk-note-del" data-id="${id}" data-k="${nid}">Delete note</button>` : ''}`);
  }
  const memSheet = id => { const b = S.books[id]; body('Three things worth remembering', `<p class="s">An idea, a scene, a line. I'll ask you about them in three weeks.</p>${[0, 1, 2].map(i => `<div class="f"><label for="m${i}">${['First', 'Second', 'Third'][i]}</label><textarea id="m${i}" data-mem="${i}" data-id="${id}" rows="2">${esc(b.mem[i])}</textarea></div>`).join('')}<button class="cta" data-a="close">Done</button>`, '', '<button data-a="close">Done</button>'); };
  const edit = id => { const b = S.books[id]; body('Edit details', `${[['t', 'Title', b.t], ['by', 'Author', b.by], ['y', 'Year first published', b.y], ['p', 'Pages in your copy', b.p], ['g', 'Genre', b.g]].map(([k, n, v]) => `<div class="f"><label for="e-${k}">${n}</label><input id="e-${k}" autocomplete="off"${'yp'.includes(k) ? ' inputmode="numeric"' : ''} value="${esc(v)}"></div>`).join('')}<div class="f"><label for="e-op">What you thought of it</label><select id="e-op"><option value="">Nothing yet</option>${Object.entries(B.SAID).map(([k, n]) => `<option value="${k}"${b.op === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div><p id="eerr" class="warn" role="alert"></p><button class="cta" data-a="bk-edit-save" data-id="${id}">Save</button><button class="cta alt" data-a="bk-cover" data-id="${id}">Change the cover</button><button class="cta alt" data-a="bk-relook" data-id="${id}">Wrong book? Look it up again</button>`); };

  const A = {
    'bk-tab': e => { sub = e.k; render(true); }, 'bk-open': () => { sub = 'reading'; ui.go('books'); }, book: e => book(e.id),
    'bk-plus': e => moved(e.id, () => { const b = S.books[e.id]; B.setPage(b, Math.min(b.p || 9999, b.page + 10)); }),
    'bk-page': e => pageSheet(e.id), 'bk-page-save': e => savePage(e.id),
    'bk-timer': e => { S.kv.timer = { b: e.id, at: Date.now() }; save('Timer on. You can close the app.'); render(); },
    'bk-stop': () => { const t = S.kv.timer; if (t) pageSheet(t.b, Math.min(since(), 240)); }, 'bk-cancel': () => act(() => { S.kv.timer = null; }, 'Timer cancelled'),
    'bk-goal': e => act(() => { const c = B.cfg(); c.asked = P.today(); if (e.k) c.goal = +e.k; }, e.k ? `Your goal is ${hm(+e.k)} a day` : ''),
    'bk-goals': () => body('Daily goal', `<p class="s">Across your main and second book.</p><div class="menu">${[5, 10, 15, 20, 30, 45, 60].map(n => `<button data-a="bk-goal-set" data-k="${n}"><span>${hm(n)}</span><span class="s">${B.cfg().goal === n ? 'Now' : ''}</span></button>`).join('')}</div>`), 'bk-goal-set': e => { close(); act(() => { B.cfg().goal = +e.k; }, `Your goal is ${hm(+e.k)} a day`); },
    'bk-instead': () => act(() => { const x = S.days[P.today()], a = x.picks.find(p => p.k === 'article'), off = () => { x.picks = x.picks.filter(p => p.k !== 'article'); }; off(); if (a) P.insert('article', [a], P.plus(x.date, 1)); off(); x.keepArticle = true; }, 'The article moves to tomorrow'), 'bk-keep': () => { S.days[P.today()].keepArticle = true; save(); render(); },
    'bk-add': () => { draft = { q: '', list: null, pick: null, busy: false, err: '' }; body('Add a book', addForm()); $('#bq').focus(); }, 'bk-find': find,
    'bk-choose': e => shelf(draft.list[+e.k]), 'bk-typed': () => { const q = draft.q.trim(), w = B.readings(q)[0]; if (!q) return; shelf(B.isbn(q) ? { t: 'ISBN ' + B.isbn(q), by: '', m: 'wait', raw: B.isbn(q) } : { ...w, m: 'wait', raw: q }); },
    'bk-put': e => { const x = draft.pick; draft.pick = null; close(); let b; act(() => { b = B.add(e.k === 'want' ? { ...x, owned: false } : x, e.k === 'finished' ? 'finished' : 'unread'); }, e.k === 'want' ? 'On your to-buy list' : 'Added to your books'); sub = e.k === 'reading' ? 'reading' : e.k === 'want' ? 'buy' : 'mine'; ui.go('books'); if (e.k === 'reading') startSheet(b.id); else if (e.k === 'finished') finishSheet(P.logs().find(l => l.book === b.id).id); work(); },
    'bk-list': () => body('Add a list', `<p class="s">One book on each line, like Samskara by Ananthamurthy. I'll mark them as not read yet. Put (read) after any you've finished.</p><div class="f"><label class="vh" for="bl">Your books</label><textarea id="bl" rows="8"></textarea></div><button class="cta" data-a="bk-list-go">Add them</button><button class="cta alt" data-a="bk-file">Choose a file instead</button><p class="s" style="margin-top:12px">A text file, a spreadsheet saved as CSV, or Goodreads' export. To find each book, I send its title and author to Open Library, and nothing else.</p>`),
    'bk-list-go': () => { const t = $('#bl').value; if (!t.trim()) return toast('Add at least one title.'); close(); act(() => B.addLines(t), added); work(); },
    'bk-file': () => chooseFile('.csv,.txt,.json,text/csv,text/plain,application/json', async f => { const t = await f.text(), mineList = B.readShelf(t); if (mineList) return shelfSheet(mineList); if (/^\s*\{/.test(t)) throw Error('That file isn\'t a list of books. If it\'s a backup, restore it in Me.'); const rows = /\.csv$/i.test(f.name) || /^"?(title|name|book|book id)"?\s*,/i.test(t.replace(/^\ufeff/, '')) ? IO.csv(t) : null; if (rows && !rows.some(r => r.title || r.name || r.book)) throw Error('I need a column called Title in that file.'); close(); act(() => rows ? B.addRows(rows) : B.addLines(t), added); work(); }),
    'bk-shelf': () => { const l = inbox; inbox = null; close(); if (!l) return; act(() => B.addShelf(l), r => { const n = r.added + r.filled; return n ? `${n} ${n === 1 ? 'book' : 'books'} added${r.dup ? `, ${r.dup} already here` : ''}` : 'They were all here already'; }); sub = 'mine'; ui.go('books', true); },
    'bk-cover': e => coverSheet(e.id), 'bk-cover-set': e => { close(); act(() => { const b = S.books[e.id]; delete b.img; b.c = e.k ? +e.k : null; b.updated = new Date().toISOString(); B.sync(b); }, 'Cover changed'); },
    'bk-photo': e => chooseFile('image/*', async f => { const u = await shrink(f); close(); act(() => { const b = S.books[e.id]; b.img = u; b.updated = new Date().toISOString(); }, 'Cover changed'); }),
    'bk-which': e => { const b = S.books[e.id], c = b.cand || []; draft = { q: b.raw || b.t, list: null, err: '', busy: false }; body('Which book is it?', `<p class="s">You wrote: ${esc(b.raw || b.t)}</p>${c.length ? `<div class="list" style="margin-top:12px">${c.map((x, n) => `<button class="bk" data-a="bk-which-go" data-id="${e.id}" data-k="${n}">${cov(x)}<span><span class="nm">${esc(x.t)}</span><span class="s">${esc(who(x))}</span></span></button>`).join('')}</div>` : '<p style="margin-top:12px">I couldn\'t find it in the catalogue.</p>'}<button class="cta${c.length ? ' alt' : ''}" data-a="bk-asis" data-id="${e.id}">Keep it as I wrote it</button><button class="cta alt" data-a="bk-edit" data-id="${e.id}">Correct what I wrote</button><button class="cta alt" style="color:var(--bad)" data-a="bk-del" data-id="${e.id}">Remove it</button>`); },
    'bk-which-go': e => { close(); act(() => { const b = S.books[e.id]; return B.settle(b, b.cand[+e.k]); }, k => k ? 'Got it' : 'You already have that one, so I kept one copy'); }, 'bk-asis': e => { close(); act(() => { const b = S.books[e.id]; b.m = 'typed'; delete b.cand; }, 'Kept as you wrote it'); },
    'bk-start': e => startSheet(e.id),
    'bk-start-go': e => { const v = $('#sp').value.trim() || '0', b = S.books[e.id]; if (!/^\d{1,4}$/.test(v) || (b.p && +v > b.p)) { $('#sperr').textContent = b.p ? `Write a page from 0 to ${b.p}.` : 'Write the page as a number.'; return; } close(); act(() => B.start(S.books[e.id], +v, +e.k), 'Happy reading'); sub = 'reading'; ui.go('books'); },
    'bk-read': e => { let l; act(() => { l = B.markRead(S.books[e.id]); }, ''); finishSheet(l.id); },
    'bk-finish': e => { const l = B.finish(S.books[e.id]); save(); finishSheet(l.id); },
    'bk-main': e => { close(); act(() => B.swapMain(S.books[e.id]), 'Main book changed'); }, 'bk-aside': e => { close(); act(() => B.setAside(S.books[e.id]), 'Set aside. Your page is kept.'); },
    'bk-drop': e => { close(); act(() => B.drop(S.books[e.id]), 'Dropped. On to a better one.'); },
    'bk-del': e => { close(); act(() => { const b = S.books[e.id]; if (S.kv.timer?.b === e.id) S.kv.timer = null; if (S.kv.noteDraft?.b === e.id) S.kv.noteDraft = null; delete S.books[e.id]; if (b.st === 'reading') B.repair(); }, 'Removed'); },
    'bk-mem': e => memSheet(e.id), 'bk-edit': e => edit(e.id),
    'bk-edit-save': e => { const v = k => $('#e-' + k).value.trim(), y = v('y'), p = v('p'), bad = m => { $('#eerr').textContent = m; }; if (!v('t')) return bad('A book needs a title.'); if (y && !/^-?\d{1,4}$/.test(y)) return bad('Write the year as a number, like 1965.'); if (p && (!/^\d{1,4}$/.test(p) || +p < 1)) return bad('Write the pages as a number, like 320.'); if (p && +p < S.books[e.id].page && S.books[e.id].st === 'reading') return bad(`You're already on page ${S.books[e.id].page}.`);
      const op = $('#e-op').value; close(); act(() => { const b = S.books[e.id]; if (op) b.op = op; else delete b.op; Object.assign(b, { t: v('t'), by: v('by'), y: y ? +y : null, p: p ? +p : null, g: v('g'), updated: new Date().toISOString() }); if (b.m === 'ask') { b.m = 'wait'; b.raw = b.by ? b.t + ' by ' + b.by : b.t; delete b.cand; } B.sync(b); }, 'Saved'); work(); },
    'bk-relook': e => { close(); act(() => { const b = S.books[e.id]; b.m = 'wait'; b.raw = [b.t, b.by].filter(Boolean).join(' by '); b.c = null; b.key = ''; delete b.img; }, 'Looking it up again'); work(); },
    'bk-note': e => { if (!B.all().length) return toast('Add a book first.'); noteSheet(e.id, e.k); }, 'bk-nk': e => { e.el.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === e.el)); keepNote(); },
    'bk-note-save': e => { const t = $('#nt').value.trim(), p = $('#np').value.trim(), k = sheet.querySelector('[data-a=bk-nk][aria-pressed=true]').dataset.k, id = e.id || $('#nb').value; if (!t) { $('#nerr').textContent = 'Write something first.'; return; } if (p && !/^\d{1,4}$/.test(p)) { $('#nerr').textContent = 'Write the page as a number.'; return; }
      close(); act(() => { const b = S.books[id], o = e.k && b.notes.find(x => x.id === e.k); if (o) Object.assign(o, { k, t, p: p ? +p : null }); else { b.notes.push({ id: 'n-' + P.uid(), k, t, p: p ? +p : null, at: new Date().toISOString() }); S.kv.noteDraft = null; } b.updated = new Date().toISOString(); }, 'Note saved'); },
    'bk-note-del': e => { close(); act(() => { const b = S.books[e.id]; b.notes = b.notes.filter(x => x.id !== e.k); b.updated = new Date().toISOString(); }, 'Note deleted'); },
    'bk-recall': e => { const b = S.books[e.id]; if (!b) return; body(b.t, `<p class="s">You wrote these when you finished it.</p>${b.mem.filter(x => x.trim()).map(x => `<div class="box"><p>${esc(x)}</p></div>`).join('')}<button class="cta" data-a="bk-recall-ok" data-id="${b.id}">Got it</button>`); },
    'bk-recall-ok': e => { B.recalled(S.books[e.id]); save(); close(); }, 'bk-recall-later': e => { S.books[e.id].due = P.plus(P.today(), 3); save(); render(); }
  };
  function keepNote() { const t = $('#nt'); if (!t || !S.kv.noteDraft || sheet.querySelector('[data-a=bk-note-del]')) return; Object.assign(S.kv.noteDraft, { t: t.value, p: $('#np').value, k: sheet.querySelector('[data-a=bk-nk][aria-pressed=true]').dataset.k, ...($('#nb') && { b: $('#nb').value }) }); save(); }
  Object.assign(A, DS.A);
  function input(t) { // true when this screen handled it
    if (DS.input(t)) return true; if (t.id === 'bq') draft.q = t.value; else if (t.dataset.mem) { B.setMem(S.books[t.dataset.id], +t.dataset.mem, t.value); save(); } else if (['nt', 'np', 'nb'].includes(t.id)) keepNote(); else return false; return true;
  }
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'bq') { e.preventDefault(); find(); } else if (e.key === 'Enter' && ['pg', 'pm', 'pt'].includes(e.target.id)) { e.preventDefault(); sheet.querySelector('[data-a=bk-page-save]')?.click(); } });
  setInterval(() => { if (S.kv.timer && $('#tmr')) $('#tmr').textContent = hm(since()); }, 15000);
  const hits = q => B.all().filter(b => !P.logs().some(l => l.book === b.id) && P.norm(b.t + b.by + (b.aka || []).join(' ') + b.notes.map(n => n.t).join(' ')).includes(P.norm(q)));
  const addPage = () => `${B.reading().length ? `<div class="menu">${B.reading().map(b => `<button data-a="bk-page" data-id="${b.id}"><span>Log reading</span><span class="s">${esc(b.t)}</span></button>`).join('')}</div>` : ''}${addForm()}<button class="cta alt" data-a="bk-list">Add a list</button>`;
  return { A, view, card, showing, recallNote, input, work, hits, row, mem: memSheet, addPage, reset: () => { draft = { q: '', list: null, pick: null, busy: false, err: '' }; } };
}
