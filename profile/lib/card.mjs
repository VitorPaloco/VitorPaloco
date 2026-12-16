import { Anim } from './anim.mjs';
import { fontFace } from './assets.mjs';
import { esc, r2, mix, ramp } from './util.mjs';

/** One SVG card: collects body markup, the text it uses (for font subsetting) and its animation CSS. */
export class Card {
  constructor({ id, w, h, theme, title, desc }) {
    Object.assign(this, { id, w, h, theme, title, desc });
    this.parts = [];
    this.chars = title + desc;
    this.anim = new Anim('k');
    this.weights = new Set();
  }

  add(markup) {
    this.parts.push(markup);
    return this;
  }

  /** <text>; records its characters and weight for the embedded font. */
  text(x, y, str, { size = 16, weight = 400, fill = this.theme.text, anchor, cls, extra = '' } = {}) {
    this.chars += str;
    this.weights.add(weight);
    const a = anchor ? ` text-anchor="${anchor}"` : '';
    const c = cls ? ` class="${cls}"` : '';
    return `<text x="${r2(x)}" y="${r2(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}"${a}${c}${extra}>${esc(str)}</text>`;
  }

  /** Rich text line made of [string, {fill, weight}] spans. */
  spans(x, y, parts, { size = 16, cls, anchor } = {}) {
    let inner = '';
    for (const [str, o = {}] of parts) {
      this.chars += str;
      const w = o.weight ?? 400;
      this.weights.add(w);
      inner += `<tspan fill="${o.fill ?? this.theme.text}" font-weight="${w}">${esc(str)}</tspan>`;
    }
    const c = cls ? ` class="${cls}"` : '';
    const a = anchor ? ` text-anchor="${anchor}"` : '';
    return `<text x="${r2(x)}" y="${r2(y)}" font-size="${size}"${a}${c} xml:space="preserve">${inner}</text>`;
  }

  rect(x, y, w, h, fill, { rx = 3, cls, extra = '' } = {}) {
    const c = cls ? ` class="${cls}"` : '';
    return `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${rx}" fill="${fill}"${c}${extra}/>`;
  }

  /** Section heading used on every card: accent square, title, muted note. */
  heading(x, y, title, note) {
    const t = this.theme;
    let out = this.rect(x, y - 14, 14, 14, t.accent, { rx: 3, cls: this.anim.cls('pop', 0.05) });
    out += this.spans(x + 24, y, [[title, { weight: 700 }], ...(note ? [[`  ${note}`, { fill: t.muted }]] : [])], {
      size: 20,
      cls: this.anim.cls('fade', 0.15),
    });
    return out;
  }

  /** Small "Sample data" chip in the top-right corner. */
  sampleChip() {
    const t = this.theme;
    const label = 'Sample data';
    const w = label.length * 7.2 + 20;
    const x = this.w - 24 - w;
    return `<g>${this.rect(x, 22, w, 24, 'none', { rx: 4, extra: ` stroke="${t.border}" stroke-dasharray="3 3"` })}${this.text(x + w / 2, 38, label, {
      size: 12,
      fill: t.muted,
      anchor: 'middle',
    })}</g>`;
  }

  async render() {
    const t = this.theme;
    const font = await fontFace(this.chars, [...this.weights].sort());
    const css = [
      font,
      `text{font-family:'JBM','JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-variant-ligatures:none;font-feature-settings:'calt' 0,'liga' 0}`,
      this.anim.style(),
      `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`,
    ].join('\n');
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-labelledby="title desc">`,
      `<title id="title">${esc(this.title)}</title>`,
      `<desc id="desc">${esc(this.desc)}</desc>`,
      `<style>${css}</style>`,
      `<rect x="0.5" y="0.5" width="${this.w - 1}" height="${this.h - 1}" rx="12" fill="${t.card}" stroke="${t.border}"/>`,
      ...this.parts,
      `</svg>`,
    ].join('\n');
  }
}

/** Theme with derived colours. */
export function makeTheme(c, mode) {
  const L = c.levels;
  return {
    ...c,
    mode,
    tile: mix(c.card, L[0], mode === 'light' ? 0.35 : 0.5),
  };
}
