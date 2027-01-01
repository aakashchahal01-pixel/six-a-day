// Discover, To buy and Read next: what they show and what each tap does. The rules live in suggest.js.
import { S } from './store.js';
import * as P from './plan.js'; import * as B from './books.js'; import * as G from './suggest.js';
export function discover(ui, own) {
  const { $, esc, ic, show, nav, act, close, render, toast, finishSheet } = ui, { cov, halo, who, body, list, line, day } = own;
  let at = null, q = '', turn = 0;
  const TILE = ['#3d4a73', '#8a4a1f', '#6b3a62', '#9c3b3b', '#2f6158', '#7a3030', '#23587d', '#5a5226', '#343c8f', '#4a2338', '#55407f', '#a3481f'];
  const TAG = { unread: 'In your books', reading: 'You\'re reading it', finished: 'You\'ve read it', dropped: 'You dropped it', want: 'On your to-buy list', nope: 'Not for you' };
  const facts = x => [x.p ? x.p + ' pages' : '', x.d].filter(Boolean).join(' · ');
  const row = x => { const s = G.status(x); return `<button class="bk" data-a="ds-book" data-id="${x.id}">${cov(x)}<span><span class="nm">${esc(x.t)}</span><span class="s">${esc(who(x))}</span>${line(facts(x))}${s ? `<span class="tag${s === 'nope' ? ' off' : ''}">${TAG[s]}</span>` : ''}</span></button>`; };
  const part = (h, xs, s = '') => xs.length ? `<h2>${h}</h2>${s ? `<p class="s" style="margin-bottom:8px">${s}</p>` : ''}<div class="list">${xs.map(row).join('')}</div>` : '';
  const results = () => q.trim().length < 2 ? '' : (r => r.length ? `<div class="list" style="margin-top:12px">${r.map(row).join('')}</div>` : '<p class="s" style="margin-top:12px">Nothing in the library matches that.</p>')(G.find(q));

  function discoverPage() {
    if (!S.bl?.length) return `<div class="empty">${ic('books')}<p><b>The library didn't load</b></p><p class="s">Close the app and open it again.</p></div>`;
    const back = `<button class="pill" data-a="ds-go" style="margin-top:16px">All genres</button>`;
    if (at === 'life') return `${back}${part('If I could only read 25 books', G.life(), 'A mix of every genre. Read them in any order.')}`;
    if (at) { const g = G.genre(at); return `${back}<h2 style="font-size:1.3rem">${esc(at)}</h2><p class="s">${g.n} books${g.known ? `, ${g.known} in your books` : ''}</p>${part('Start here', g.start)}${part('The other essentials', g.five)}${part('More worth your time', g.rest)}${part('Not for you', g.no)}`; }
    return `<div class="f" style="margin-top:16px"><label class="vh" for="dq">Search the library</label><input id="dq" type="search" autocomplete="off" enterkeyhint="search" value="${esc(q)}" placeholder="Title, author or topic"></div><div id="dres">${results()}</div>
<button class="cont" data-a="ds-go" data-k="life"><span class="fan">${G.life().slice(0, 3).map(b => cov(b)).join('')}</span><span><span class="nm">If I could only read 25 books</span><span class="s">The short list</span></span>${ic('go')}</button>
<h2>${S.bl.length} books in ${G.genres().length} genres</h2><div class="menu tiles">${G.genres().map((g, i) => { const n = G.genre(g), top = n.start[0] || n.five[0] || n.rest[0]; return `<button data-a="ds-go" data-k="${esc(g)}" style="--t:${TILE[i % TILE.length]}"><span>${esc(g)}</span><span class="s">${n.known ? `${n.known} of ` : ''}${n.n}</span>${top ? cov(top) : ''}</button>`; }).join('')}</div>`;
  }
  const priceText = b => b.price ? `₹${b.price.n.toLocaleString('en-IN')} at ${b.price.shop}, checked ${day(b.price.d)}` : '';
  function buyPage() {
    const w = G.wishes(); if (!w.length) return `<div class="empty">${ic('books')}<p><b>Nothing to buy yet</b></p><p class="s">Tap "Want to buy" on a book in Discover, and it waits here.</p></div><button class="cta" data-a="bk-tab" data-k="discover">Look around</button>`;
    return list(`${w.length} ${w.length === 1 ? 'book' : 'books'} to buy`, w, b => line(priceText(b) || facts(b)));
  }
  function nextPage() {
    const mood = B.cfg().mood || 'any', three = S.bl?.length ? G.next(mood, turn) : [];
    return `<h2>What are you in the mood for?</h2><div class="kinds" role="group" aria-label="Mood">${G.MOODS.map(([k, n]) => `<button data-a="ds-mood" data-k="${k}" aria-pressed="${k === mood}">${n}</button>`).join('')}</div>
${three.map(c => `<section class="now"><button class="top" data-a="${c.id ? 'book' : 'ds-book'}" data-id="${c.id || c.lib}">${cov(c.x)}<span><span class="tag${c.own ? '' : ' off'}">${c.own ? 'You own it' : c.id ? 'On your to-buy list' : 'Worth buying'}</span><span class="ttl">${esc(c.x.t)}</span><span class="s">${esc(c.x.by)}</span>${line(facts(c.x))}</span></button>${c.x.why ? `<p class="why">${esc(c.x.why)}</p>` : ''}<p class="s" style="margin-top:8px">${esc(c.why)}</p></section>`).join('') || '<p class="s" style="margin-top:16px">Nothing fits that mood yet. Try another one.</p>'}
${three.length ? '<button class="cta alt" data-a="ds-more">Show me three others</button>' : ''}<p class="s c" style="margin-top:12px">These get better as you rate the books you finish.</p>`;
  }
  const about = x => `${x.why ? `<div class="box"><h3>Why it's worth your time</h3><p>${esc(x.why)}</p>${x.note ? `<p class="s" style="margin-top:10px">${esc(x.note)}</p>` : ''}${x.warn ? `<p class="warn">Contains: ${esc(x.warn[0].toLowerCase() + x.warn.slice(1))}</p>` : ''}</div>` : ''}${x.tr ? `<div class="box"><h3>Translation to get</h3><p>${esc(x.tr)}</p></div>` : ''}`;
  const extra = x => x?.tags?.length ? `<p class="s c">${esc(x.tags.join(' · '))}</p>` : '';
  function libBook(id) {
    const x = G.byId(id); if (!x) return close(); const h = B.owns(x); if (h) return own.book(h.id); const no = G.nope()[id], b = (a, t, c = ' alt') => `<button class="cta${c}" data-a="${a}" data-id="${id}">${t}</button>`;
    show(`${nav()}<div class="body">${halo(x)}${cov(x, 'hero')}<h2 id="sh" class="ttl c" style="margin:0">${esc(x.t)}</h2><p class="s c">${esc(who(x))}</p><p class="s c">${esc([facts(x), x.g].filter(Boolean).join(' · '))}</p>${extra(x)}${x.start || x.e || x.life ? `<p class="tag c" style="margin-top:6px">${x.start ? 'Start here' : x.e ? 'One of the five essentials' : 'One of the 25'}</p>` : ''}
${b('ds-want', 'Want to buy', '')}${b('ds-have', 'I own it')}${b('ds-read', 'Already read')}${no ? b('ds-back', 'Put it back in the list') : b('ds-nope', 'Not for me')}${about(x)}</div>`);
  }
  const buy = b => `<button class="cta" data-a="ds-got" data-id="${b.id}">I've got it now</button><button class="cta alt" data-a="bk-read" data-id="${b.id}">I've already read it</button><h2>Where to get it</h2><div class="menu">${G.shops(b).map(([n, u, s]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><span>${n}</span><span class="s">${s || 'Search'}</span></a>`).join('')}</div>${b.y && b.y <= 1930 ? '<p class="s">A free copy may be an older translation.</p>' : ''}<div class="menu"><button data-a="ds-price" data-id="${b.id}"><span>${b.price ? 'Price' : 'Note a price'}</span><span class="s">${esc(priceText(b))}</span></button></div>`;
  const priceSheet = id => { const b = S.books[id], p = b.price; body('Note a price', `<p class="s">${esc(b.t)}. I'll save it with today's date.</p><div class="f"><label for="pr">Price in rupees</label><input id="pr" inputmode="numeric" autocomplete="off" value="${p?.n ?? ''}"></div><div class="f"><label for="ps">Shop</label><input id="ps" autocomplete="off" autocapitalize="words" value="${esc(p?.shop || 'Amazon')}"></div><p id="prerr" class="warn" role="alert"></p><button class="cta" data-a="ds-price-save" data-id="${id}">Save</button>${p ? `<button class="cta alt" data-a="ds-price-off" data-id="${id}">Remove the price</button>` : ''}`); };
  const put = (id, o, msg) => { const x = G.byId(id); close(); let b; act(() => { delete G.nope()[id]; b = B.add({ ...x, key: '', ...o }, o.st); }, msg); return b; };
  const A = {
    'ds-go': e => { at = e.k || null; q = ''; render(true); }, 'ds-book': e => libBook(e.id),
    'ds-want': e => put(e.id, { owned: false }, 'On your to-buy list'), 'ds-have': e => put(e.id, {}, 'Added to your books'), 'ds-read': e => put(e.id, { st: 'finished' }, 'Marked as read. Rate it in My books.'),
    'ds-nope': e => { close(); act(() => { G.nope()[e.id] = P.today(); }, 'I won\'t suggest it'); }, 'ds-back': e => { close(); act(() => { delete G.nope()[e.id]; }, 'Back in the list'); },
    'ds-got': e => { close(); act(() => { const b = S.books[e.id]; b.owned = true; b.updated = new Date().toISOString(); }, 'Moved to your books'); },
    'ds-mood': e => { B.cfg().mood = e.k; turn = 0; ui.save(); render(); }, 'ds-more': () => { turn++; render(true); },
    'ds-price': e => priceSheet(e.id), 'ds-price-off': e => { close(); act(() => { delete S.books[e.id].price; }, 'Price removed'); },
    'ds-price-save': e => { const n = $('#pr').value.replace(/[₹,\s]/g, ''), s = $('#ps').value.trim(); if (!/^\d{1,6}$/.test(n) || !+n) { $('#prerr').textContent = 'Write the price as a number, like 399.'; return; } if (!s) { $('#prerr').textContent = 'Which shop was it?'; return; } close(); act(() => { const b = S.books[e.id]; b.price = { n: +n, shop: s.slice(0, 40), d: P.today() }; b.updated = new Date().toISOString(); }, 'Price saved'); }
  };
  const input = t => { if (t.id !== 'dq') return false; q = t.value; $('#dres').innerHTML = results(); return true; };
  return { A, input, buy, about, extra, views: { discover: discoverPage, buy: buyPage, next: nextPage } };
}
