/**
 * Loop timeline shared by every card.
 *
 * Every animated element runs a 12 s keyframe loop with no animation-delay:
 * its own start time is baked into the keyframe percentages. That keeps
 * every element in lock-step: build (0–~3 s), hold, clear (~10.5–11.4 s),
 * empty for a moment, build again. The element's un-animated style is the
 * finished card, which is what prefers-reduced-motion shows.
 */
export const CYCLE = 12;
export const CLEAR = 10.4;

const pct = (t) => `${Math.max(0, Math.min(100, (t / CYCLE) * 100)).toFixed(2)}%`;
const q = (t) => Math.round(t * 50) / 50; // 20 ms buckets keep the keyframe count small

const KINDS = {
  // Square pops in with a small overshoot.
  pop: {
    origin: 'center',
    hidden: 'transform:scale(0);opacity:0',
    shown: 'transform:scale(1);opacity:1',
    mid: [[0.22, 'transform:scale(1.18);opacity:1']],
    dur: 0.36,
  },
  // Text / groups fade up.
  fade: {
    hidden: 'transform:translateY(6px);opacity:0',
    shown: 'transform:translateY(0);opacity:1',
    dur: 0.45,
  },
  // Plain opacity (for things that must not move, e.g. overlays).
  show: { hidden: 'opacity:0', shown: 'opacity:1', dur: 0.3 },
  // Blocks fall into place with a small bounce.
  drop: {
    hidden: 'transform:translateY(-70px);opacity:0',
    shown: 'transform:translateY(0);opacity:1',
    mid: [[0.7, 'transform:translateY(3px);opacity:1']],
    dur: 0.42,
  },
  // Tile flips around its vertical axis.
  flip: {
    origin: 'center',
    hidden: 'transform:scaleX(0);opacity:0',
    shown: 'transform:scaleX(1);opacity:1',
    mid: [[0.6, 'transform:scaleX(1.08);opacity:1']],
    dur: 0.45,
  },
  // Grows downward from its top edge (branch line segments).
  grow: {
    origin: 'top',
    hidden: 'transform:scaleY(0);opacity:0',
    shown: 'transform:scaleY(1);opacity:1',
    dur: 0.3,
  },
  // Reveals left to right, in character-sized steps (typing).
  type: {
    origin: 'left',
    hidden: 'transform:scaleX(0)',
    shown: 'transform:scaleX(1)',
    dur: 0.9,
    timing: 'steps(22,end)',
  },
};

export class Anim {
  constructor(prefix) {
    this.prefix = prefix;
    this.map = new Map();
    this.css = [];
  }

  /** Class name for an element of `kind` that starts building at `start` seconds. */
  cls(kind, start, opts = {}) {
    const k = KINDS[kind];
    const dur = opts.dur ?? k.dur;
    const s = q(start);
    const clear = q(opts.clear ?? CLEAR + Math.min(start, 3) * 0.12);
    const key = `${kind}|${s}|${dur}|${clear}|${opts.timing ?? ''}`;
    if (this.map.has(key)) return this.map.get(key);
    const name = `${this.prefix}${this.map.size.toString(36)}`;
    this.map.set(key, name);

    const timing = opts.timing ?? k.timing;
    const frames = [`0%,${pct(s)}{${k.hidden}${timing ? `;animation-timing-function:${timing}` : ''}}`];
    for (const [f, style] of k.mid ?? []) frames.push(`${pct(s + dur * f)}{${style}}`);
    frames.push(`${pct(s + dur)},${pct(clear)}{${k.shown}}`);
    frames.push(`${pct(clear + 0.4)},100%{${k.hidden}}`);

    const origin = k.origin ? `transform-origin:${k.origin};transform-box:fill-box;` : '';
    this.css.push(`@keyframes ${name}{${frames.join('')}}`);
    this.css.push(`.${name}{animation:${name} ${CYCLE}s ease-out infinite;${origin}}`);
    return name;
  }

  /** Raw keyframes for one-off effects (e.g. the light sweep). */
  raw(css) {
    this.css.push(css);
  }

  style() {
    return this.css.join('\n');
  }
}

export { pct };
