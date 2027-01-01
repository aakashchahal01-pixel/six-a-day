// Drawn covers, so films and articles have artwork without borrowing posters. Same title, same drawing, always.
const P = [['#7e1f17', '#e8a53a', '#220a0a', '#f6dcae'], ['#0e4b43', '#8fc7b5', '#062723', '#f2f6ee'], ['#1f3a68', '#f0b44c', '#0b1830', '#dfe8f7'], ['#e4a72c', '#93331f', '#3d120a', '#fff1d0'], ['#c9482f', '#f7d9b9', '#4a130b', '#ffb45e'], ['#1f6f78', '#f0b44c', '#0d2c30', '#cfeeea'], ['#d9a7a0', '#7b2b3a', '#35101a', '#fbe9e2'], ['#2c2c34', '#d8d3c4', '#0e0e12', '#e0532f'], ['#5c7a3f', '#f1e3a4', '#1f2d14', '#d9612b'], ['#26508f', '#ff7a59', '#0e2147', '#ffe2c9']];
export const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
const r = (x, y, w, h, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`, c = (x, y, q, f, o = '') => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" ${o}/>`, p = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
const M = {
  mind: ([a, b, d, e], h) => [46, 37, 28.5, 20.5, 13, 6].map((q, i) => c(50 + (h % 7 - 3) * i * .9, 50 + (h % 5 - 2) * i * 1.1, q, i % 2 ? a : i ? b : d)).join('') + c(50, 50, 2, e),
  crime: ([a, b, d, e], h) => c(62, 40, 25, b) + [18, 30, 42, 54, 66, 78].map(y => r(0, y, 100, 6, d, `transform="rotate(${-6 + h % 12} 50 50)"`)).join('') + p('M30 100V70q0-13 12-13t12 13v30z', d) + c(42, 48, 8, d),
  horror: ([a, b, d, e]) => p('M22 100V46q0-32 28-32t28 32v54z', d) + p('M34 100V52q0-22 16-22t16 22v48z', b) + p('M44 100V74q0-8 6-8t6 8v26z', d) + c(50, 58, 5, d),
  scifi: ([a, b, d, e], h) => c(66, 36, 21, b) + `<ellipse cx="66" cy="36" rx="34" ry="7" fill="none" stroke="${e}" stroke-width="2.4" transform="rotate(${-24 + h % 14} 66 36)"/>` + p('M0 74 24 62l18 10 22-14 36 20v22H0z', d) + [[14, 18], [30, 34], [22, 50], [90, 12]].map(([x, y]) => c(x, y, 1.1, e)).join(''),
  romance: ([a, b, d, e]) => c(38, 48, 25, b) + c(62, 48, 25, e, 'opacity=".82"') + p('M0 84h100v16H0z', d),
  india: ([a, b, d, e]) => c(50, 42, 27, b) + p('M0 100V72l16-6 14 4V52l10-8 3 3V34l7-9 7 9v13l3-3 10 8v18l14-4 16 6v28z', d) + p('M45 100V78q5-9 10 0v22z', b),
  doc: ([a, b, d, e]) => r(12, 26, 62, 46, d, 'rx="6"') + p('M74 42 92 32v34L74 56z', d) + c(43, 49, 16, b) + c(43, 49, 9, a) + c(47, 45, 3, e),
  comedy: ([a, b, d, e], h) => c(50, 50, 33, b) + c(38, 42, 4.5, d) + p('M57 42q5-6 10 0', 'none', `stroke="${d}" stroke-width="4" stroke-linecap="round"`) + p('M31 56q19 25 38 0z', d, `transform="rotate(${h % 16 - 8} 50 50)"`),
  world: ([a, b, d, e]) => c(50, 48, 22, b) + [58, 68, 78, 88].map((y, i) => p(`M0 ${y}q12.5-8 25 0t25 0 25 0 25 0V100H0z`, [e, b, a, d][i])).join(''),
  anim: ([a, b, d, e], h) => p('M50 14q30 12 24 42T40 88Q14 74 22 46T50 14z', b, `transform="rotate(${h % 40 - 20} 50 50)"`) + p('M50 24q-6 30-10 60', 'none', `stroke="${d}" stroke-width="3" stroke-linecap="round"`) + c(66, 30, 7, e),
  classic: ([a, b, d, e]) => r(14, 40, 72, 44, d, 'rx="4"') + `<g transform="rotate(-9 14 40)">${r(14, 26, 72, 13, e, 'rx="3"')}${[20, 38, 56, 74].map(x => p(`M${x} 26h9l-6 13h-9z`, d)).join('')}</g>` + c(50, 62, 11, b),
  drama: ([a, b, d, e], h) => p('M28 8h44v84H28z', b) + p('M48 8h4v84h-4zM28 46h44v4H28z', d) + p('M0 92h100v8H0z', d) + p(`M${36 + h % 8} 92V68q0-9 7-9t7 9v24z`, d) + c(43 + h % 8, 53, 5.5, d),
  article: ([a, b, d, e], h) => r(22, 14, 56, 90, e, 'rx="3"') + r(29, 24, 24 + h % 18, 7, d) + [38, 45, 52, 59, 66, 73, 80].map((y, i) => r(29, y, i == 6 ? 22 : 42 - (h >> i) % 7, 2.6, d, 'opacity=".45"')).join('') + c(78, 82, 13, b),
  record: ([a, b, d, e]) => c(50, 50, 38, d) + [32, 27, 22].map(q => `<circle cx="50" cy="50" r="${q}" fill="none" stroke="${a}" stroke-width=".8" opacity=".7"/>`).join('') + c(50, 50, 13, b) + c(50, 50, 2.4, d),
  play: ([a, b, d, e]) => c(50, 50, 32, b) + p('M42 34v32l27-16z', d),
  severance: () => r(0, 0, 100, 100, '#0e4b43') + p('M0 66 50 42l50 24v34H0z', '#16705f') + p('M49 14a22 22 0 0 0 0 44z', '#f2f6ee') + p('M53 14a22 22 0 0 1 0 44z', '#8fc7b5') + p('M26 80h21V64H34q-8 3-8 16zm27 0h21q0-13-8-16H53z', '#092e2a'),
  platform: () => { let s = ''; ['#5b6660', '#4b5650', '#3d4742', '#303935', '#242c29', '#1a211e', '#0c100e'].forEach((x, i) => { const w = 100 * .74 ** i; s += r(50 - w / 2, 50 - w / 2, w, w, x) + p(`M${50 - w / 2} ${50 + w / 2}h${w}l${-w * .13} ${-w * .13}h${-w * .74}z`, '#000', 'opacity=".22"'); }); return s + p('M26 66h48l8 7H18z', '#d8342c') + p('M18 73h64v3H18z', '#8e1a16') + `<ellipse cx="42" cy="69" rx="6" ry="1.7" fill="#f2d9a0"/><ellipse cx="60" cy="70" rx="7" ry="1.9" fill="#fff1d0"/>`; }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
function jacket(i, pal) { // a plain printed cover with the title, for books whose real cover isn't available
  const lines = []; for (const w of String(i.t).split(/\s+/)) { const l = lines.at(-1); if (l && (l + ' ' + w).length <= 11) lines[lines.length - 1] = l + ' ' + w; else lines.push(w); }
  const show = lines.slice(0, 5).map(x => x.length > 13 ? x.slice(0, 12) + '…' : x), y = 75 - (show.length - 1) * 7;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${r(0, 0, 100, 150, pal[2]) + r(0, 0, 7, 150, pal[0]) + r(18, 18, 24, 3, pal[1]) + r(18, 129, 64, 1.5, pal[1])}${show.map((x, n) => `<text x="18" y="${y + n * 14}" fill="${pal[3]}" font-family="-apple-system,Segoe UI,sans-serif" font-weight="700" font-size="11">${esc(x)}</text>`).join('')}</svg>`;
}
const ORDER = ['mind', 'horror', 'scifi', 'romance', 'anim', 'comedy', 'crime', 'thriller', 'mystery', 'doc', 'india', 'classic', 'world'];
export function draw(i, w = 100, h = 100) {
  const n = hash(i.series || i.t), pal = P[n % P.length]; if (i.k === 'book' && w === 100) return jacket(i, pal);
  let m = i.k === 'article' || i.k === 'book' ? 'article' : i.k === 'album' || i.k === 'podcast' ? 'record' : i.k === 'video' ? 'play' : ORDER.find(t => i.tags?.includes(t)) || 'drama';
  if (m === 'thriller' || m === 'mystery') m = 'crime'; if (i.series === 'severance') m = 'severance'; if (i.id === 'f-the-platform-2019' || i.lib === 'f-the-platform-2019') m = 'platform';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${r(-100, -100, 300, 300, m === 'platform' ? '#5b6660' : m === 'severance' ? '#0e4b43' : pal[0])}${M[m](pal, n)}</svg>`;
}
// a picture fades in over its own colour the first time it loads, and is simply there after that
const seen = new Set(), pic = (src, k, t) => `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" data-k="${esc(k)}" data-t="${esc(t)}"${seen.has(src) ? '' : ` class="wait" style="--tint:${P[hash(String(t)) % P.length][0]}"`}>`;
export const art = i => i.k === 'book' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(i.img || '') ? `<img src="${i.img}" alt="">` : i.k === 'book' ? Number.isInteger(i.c) ? pic(`https://covers.openlibrary.org/b/id/${i.c}-M.jpg?default=false`, 'book', i.t) : draw(i) : i.art && /^https:\/\/([a-z0-9-]+\.)?(mzstatic|ytimg)\.com\//.test(i.art) ? pic(i.art, i.k, i.t) : draw(i);
globalThis.document?.addEventListener('load', e => { const x = e.target; if (x.tagName === 'IMG' && x.dataset.k) { seen.add(x.getAttribute('src')); if (x.classList.contains('wait')) x.className = 'came'; } }, true);
// a cover that can't load (offline, or gone) is replaced by a drawing
globalThis.document?.addEventListener('error', e => { const x = e.target; if (x.tagName === 'IMG' && x.dataset.k) { const s = document.createElement('span'); s.innerHTML = draw({ k: x.dataset.k, t: x.dataset.t }); x.replaceWith(s.firstChild); } }, true);
