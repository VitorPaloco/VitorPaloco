import { createHash } from 'node:crypto';

export const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Round to 2 decimals so the SVGs stay small and diffs stay stable. */
export const r2 = (n) => Math.round(n * 100) / 100;

export const sha = (s) => createHash('sha1').update(s).digest('hex');

/** Deterministic PRNG, so daily renders don't churn the header's random grid. */
export function rng(seed) {
  let a = parseInt(sha(String(seed)).slice(0, 8), 16) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

export const mix = (a, b, t) => {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A.map((v, i) => v + (B[i] - v) * t));
};

/** n colours evenly spaced along a multi-stop ramp. */
export function ramp(stops, n) {
  if (n === 1) return [stops[0]];
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = (i / (n - 1)) * (stops.length - 1);
    const k = Math.min(Math.floor(p), stops.length - 2);
    out.push(mix(stops[k], stops[k + 1], p - k));
  }
  return out;
}

/** JetBrains Mono advance width is 600/1000 em. */
export const textWidth = (s, size) => [...String(s)].length * size * 0.6;

export function wrap(text, maxChars, maxLines = 99) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].replace(/.{0,1}$/, '…');
    return kept;
  }
  return lines;
}

export const fmtNum = (n) => (n >= 100000 ? (n / 1000).toFixed(0) + 'k' : n >= 10000 ? (n / 1000).toFixed(1) + 'k' : n.toLocaleString('en-US'));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (i) => MONTHS[i];
export function fmtDate(iso, withYear = true) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}${withYear ? ', ' + y : ''}`;
}
