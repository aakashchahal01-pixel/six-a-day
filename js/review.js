// Turns the person's own answers into a short review. It only arranges and tidies; it never adds an opinion.
import { draw } from './art.js';
import { EMBER } from './mark.js';
const Q = {
  film: [['feel', 'How did it leave you feeling?', 'Tense, amused, a bit broken'], ['friend', 'How would you sell it to a friend in one line?', 'One line is enough']],
  series: [['feel', 'How did it leave you feeling?', 'A few words'], ['friend', 'How would you sell it to a friend in one line?', 'One line is enough']],
  book: [['feel', 'How did it leave you feeling, or thinking?', 'A few words'], ['friend', 'How would you sell it to a friend in one line?', 'One line is enough']],
  episode: [['feel', 'What are you suspicious of now?', 'A theory, even a bad one']],
  album: [['feel', 'Which track do you want to replay, and why?', 'Name one'], ['friend', 'Where does this album belong?', 'Gym, night drive, headphones']],
  podcast: [['friend', 'What will you repeat to someone?', 'One thing worth telling']],
  video: [['friend', 'What one idea will you use?', 'One idea']],
  article: [['friend', 'What was the main point, in your words?', 'One sentence']]
};
export const questions = l => [['own', l.ask || (l.k === 'film' ? 'Which moment is still in your head?' : 'What stayed with you?'), l.k === 'film' ? 'A scene, a face, a line' : 'A few words'], ...(Q[l.k] || Q.video)];
const tidy = s => { s = (s || '').replace(/\s+/g, ' ').trim(); if (!s) return ''; s = s[0].toLocaleUpperCase() + s.slice(1); return /[.!?…"')\]\p{Emoji_Presentation}]$/u.test(s) ? s : s + '.'; };
export const reviewable = l => ['film', 'series', 'album', 'book'].includes(l.k);
export function draft(l, turn = 0) {
  const a = l.answers || {}, one = tidy(a.friend), own = tidy(a.own), feel = tidy(a.feel);
  // the first question is often about the story, so its answer only leads when it is all there is
  const orders = one || feel ? [[one, feel], [own, one, feel], [feel, own, one]] : [[own], [own], [own]];
  return orders[turn % 3].filter(Boolean).join(' ');
}
export function polish(l) { // for pasting into Claude. No outside data goes in, only their words and the title.
  const lines = questions(l).map(([k, q]) => l.answers?.[k] ? `- ${q} ${l.answers[k]}` : '').filter(Boolean).join('\n');
  return `Rewrite my notes as a short, witty review in my voice, two or three sentences.\n\nTitle: ${l.t}${l.by ? ' (' + l.by + ')' : ''}\n${l.rating ? 'My rating: ' + l.rating + ' out of 5\n' : ''}My notes:\n${lines}\n${l.review ? '\nMy current draft: ' + l.review + '\n' : ''}\nUse only the opinions in my notes. Don't add facts, plot points or opinions I didn't give. No spoilers. Plain words, no hashtags. Give me just the review.`;
}
export const stars = n => '★'.repeat(Math.floor(n || 0)) + (n % 1 ? '½' : '');
export async function card(l) { // 1080 x 1350 picture made on the device, with drawn art only
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  x.fillStyle = '#121214'; x.fillRect(0, 0, 1080, 1350);
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(draw({ ...l, k: l.k }, 920, 560)); await img.decode();
  x.save(); x.beginPath(); x.roundRect ? x.roundRect(80, 80, 920, 560, 44) : x.rect(80, 80, 920, 560); x.clip(); x.drawImage(img, 80, 80, 920, 560); x.restore();
  const on = '#ffffff', soft = '#b4b4bb', F = '-apple-system, "SF Pro Display", "Segoe UI", sans-serif'; x.textBaseline = 'top'; x.fillStyle = on;
  const wrap = (t, size, w, max, weight, y, lh = 1.2) => { x.font = `${weight} ${size}px ${F}`; const out = []; let line = ''; for (const word of t.split(/\s+/)) { const n = line ? line + ' ' + word : word; if (x.measureText(n).width > w && line) { out.push(line); line = word; } else line = n; } out.push(line); if (out.length > max) { out.length = max; let s = out[max - 1]; while (x.measureText(s + '…').width > w) s = s.slice(0, -1); out[max - 1] = s.trimEnd() + '…'; } out.forEach((s, i) => x.fillText(s, 80, y + i * size * lh)); return y + out.length * size * lh; };
  let y = wrap(l.t, 76, 920, 2, 700, 690, 1.08); x.fillStyle = soft; y = wrap(l.by || '', 38, 920, 1, 500, y + 10); x.fillStyle = on;
  if (l.rating) { x.fillStyle = '#ffc24b'; y = wrap(stars(l.rating), 58, 920, 1, 400, y + 22); x.fillStyle = on; }
  if (l.review) { const len = l.review.length, size = len < 140 ? 48 : len < 260 ? 40 : 34; wrap(l.review, size, 920, Math.floor((1290 - y - 36) / (size * 1.38)), 400, y + 36, 1.38); }
  EMBER.forEach((e, n) => { const a = 944 + n * 8, t = 1258 + 18 * (1 - Math.abs(n - 3) / 3); x.fillStyle = e; x.beginPath(); x.moveTo(a, n < 3 ? t - 6 : t); x.lineTo(a + 7, n > 3 ? t - 6 : t); x.lineTo(a + 7, 1300); x.lineTo(a, 1300); x.fill(); });
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
