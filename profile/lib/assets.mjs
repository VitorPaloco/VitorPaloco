import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const require = createRequire(import.meta.url);

/* ---------- Font: JetBrains Mono, subset per card, embedded as base64 ---------- */

const FONT_FILES = {
  400: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  700: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
};
const fontBuffers = Object.fromEntries(Object.entries(FONT_FILES).map(([w, p]) => [w, readFileSync(p)]));

// The Fontsource "latin" file covers Basic Latin, Latin-1 (ç, ã, é…) and general punctuation.
const COVERED = /^[ -~ -ÿ -⁯€™]$/u;

export async function fontFace(text, weights = [400, 700]) {
  const chars = [...new Set([...text])].filter((c) => c.trim()).sort().join('') + ' ';
  const missing = [...chars].filter((c) => !COVERED.test(c));
  if (missing.length) console.warn(`  ! characters not in the embedded font: ${missing.join(' ')}`);
  const faces = [];
  for (const w of weights) {
    const buf = await subsetFont(fontBuffers[w], chars, { targetFormat: 'woff2' });
    faces.push(
      `@font-face{font-family:'JBM';font-weight:${w};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`,
    );
  }
  return faces.join('\n');
}

/* ---------- Icons: simple-icons, with hand-drawn line icons as fallback ---------- */

// Hand-drawn 24×24 icons, in brand colours, for logos simple-icons doesn't ship
// (Java and LinkedIn were removed at their owners' request), plus a generic fallback.
// Each part: [d, { stroke } | { fill }].
const DRAWN = {
  java: [
    ['M5 10h11v4.5a5.5 5.5 0 0 1-5.5 5.5h0A5.5 5.5 0 0 1 5 14.5z', { stroke: '#5382A1' }],
    ['M16 11.5h1.5a2.5 2.5 0 0 1 0 5H15.5', { stroke: '#5382A1' }],
    ['M8.5 2.5c-1.2 1.4 1.2 2.6 0 4.5', { stroke: '#E76F00' }],
    ['M12 2.5c-1.2 1.4 1.2 2.6 0 4.5', { stroke: '#E76F00' }],
    ['M3.5 22h15', { stroke: '#5382A1' }],
  ],
  linkedin: [
    ['M4.5 2h15A2.5 2.5 0 0 1 22 4.5v15a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 19.5v-15A2.5 2.5 0 0 1 4.5 2z', { fill: '#0A66C2' }],
    ['M7.5 10.5V17.5', { stroke: '#FFFFFF', width: 2.6 }],
    ['M7.5 6.6v.1', { stroke: '#FFFFFF', width: 3 }],
    ['M11.5 17.5v-7', { stroke: '#FFFFFF', width: 2.6 }],
    ['M11.5 13.6a2.9 2.9 0 0 1 5.8 0v3.9', { stroke: '#FFFFFF', width: 2.6 }],
  ],
  code: [
    ['M8 7l-5 5 5 5', { stroke: 'currentColor' }],
    ['M16 7l5 5-5 5', { stroke: 'currentColor' }],
    ['M13.5 4.5l-3 15', { stroke: 'currentColor' }],
  ],
};

const slugKey = (slug) => 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);

/** Returns { kind: 'fill' | 'drawn', ... } in a 24×24 box. */
export function icon(slug) {
  const s = String(slug || '').toLowerCase();
  const si = simpleIcons[slugKey(s)];
  if (si) return { kind: 'fill', path: si.path, hex: '#' + si.hex, source: 'simple-icons' };
  if (DRAWN[s]) return { kind: 'drawn', parts: DRAWN[s], source: 'drawn' };
  return { kind: 'drawn', parts: DRAWN.code, source: 'fallback' };
}

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Logo in its brand colour; near-black logos (GitHub…) use the text colour in dark mode so they stay visible. */
export function iconSvg(slug, x, y, size, theme, cls = '') {
  const ic = icon(slug);
  const s = size / 24;
  const c = cls ? ` class="${cls}"` : '';
  const fix = (col) => {
    if (col === 'currentColor') return theme.text;
    const l = lum(col);
    if (theme.mode === 'dark' && l < 0.05) return theme.text;
    if (theme.mode === 'light' && l > 0.85) return theme.text;
    return col;
  };
  if (ic.kind === 'fill') {
    return `<g${c}><path transform="translate(${x} ${y}) scale(${s})" d="${ic.path}" fill="${fix(ic.hex)}"/></g>`;
  }
  const parts = ic.parts
    .map(([d, o]) =>
      o.fill
        ? `<path d="${d}" fill="${fix(o.fill)}"/>`
        : `<path d="${d}" fill="none" stroke="${o.stroke === '#FFFFFF' ? '#FFFFFF' : fix(o.stroke)}" stroke-width="${o.width ?? 1.8}" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    .join('');
  return `<g${c}><g transform="translate(${x} ${y}) scale(${s})">${parts}</g></g>`;
}

/* ---------- 5×7 pixel font for the header name ---------- */

const GLYPHS = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '10001', '11001', '10101', '10011', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

/** Lit cells of `text` in the pixel font: { cols, cells: [[col,row], ...] }. */
export function pixelText(text) {
  const cells = [];
  let col = 0;
  for (const ch of String(text).toUpperCase()) {
    const g = GLYPHS[ch] ?? GLYPHS[' '];
    g.forEach((row, y) => [...row].forEach((b, x) => b === '1' && cells.push([col + x, y])));
    col += 6;
  }
  return { cols: Math.max(0, col - 1), cells };
}
