// The Marque mark: a bookmark ribbon turned upside down, which makes an M. Seven strips, one for each kind of thing.
export const EMBER = ['#fff0d6', '#ffd796', '#ffb55c', '#ff8d3f', '#f0622f', '#cb3e2c', '#942a31'];
export const GLOW = ['#ffbe68', '#ffa64c', '#ff8d3f', '#f5742f', '#e6552c', '#cb3e2c', '#942a31']; // for light backgrounds, where the palest strip would vanish
// n strips, the first `on` of them lit. On Today it fills as things get finished.
export function mark(n = 7, on = n, { w = 70, h = 72, dip = 30, gap = 2.2, off = 'var(--mk)', ramp = GLOW, cls = 'mk' } = {}) {
  const s = (w - gap * (n - 1)) / n, top = x => dip * (1 - Math.abs(2 * x / w - 1)), f = v => +v.toFixed(2);
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = i * (s + gap), b = a + s, mid = w / 2, peak = a < mid - .01 && b > mid + .01 ? `L${f(mid)} ${f(top(mid))}` : '', c = i < on ? (ramp[n === 1 ? 3 : Math.round(i * 6 / (n - 1))]) : off;
    out += `<path style="--i:${i}" d="M${f(a + .7)} ${f(h - .7)}L${f(a + .7)} ${f(top(a) + .9)}${peak}L${f(b - .7)} ${f(top(b) + .9)}L${f(b - .7)} ${f(h - .7)}z" fill="${c}" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/>`;
  }
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" aria-hidden="true">${out}</svg>`;
}
