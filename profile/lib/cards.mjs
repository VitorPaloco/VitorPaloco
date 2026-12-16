import { Card } from './card.mjs';
import { iconSvg, pixelText } from './assets.mjs';
import { CYCLE, CLEAR, pct } from './anim.mjs';
import { esc, r2, rng, sha, ramp, mix, textWidth, wrap, fmtNum, fmtDate, monthName } from './util.mjs';

const FULL = 1280;
const HALF = 630;

/* ------------------------------------------------------------------ 1. Header */

export function header(cfg, t) {
  const c = new Card({
    id: 'header',
    w: FULL,
    h: 420,
    theme: t,
    title: `${cfg.name}: ${cfg.role}`,
    desc: `The name ${cfg.name} drawn in squares on a contribution graph. ${cfg.role}, ${cfg.location}.`,
  });
  const A = c.anim;

  // Name: 5×7 pixel font on a grid of contribution squares.
  const name = pixelText(cfg.name);
  const area = { x: 40, y: 36, w: FULL - 80 };
  const cols = Math.max(42, name.cols + 4);
  const rows = 9;
  const step = Math.min(28, area.w / cols);
  const s = step * 0.82;
  const gx = area.x + (area.w - cols * step) / 2;
  const gy = area.y;
  const off = Math.floor((cols - name.cols) / 2);
  const rand = rng(cfg.username + cfg.name);
  const lit = new Set(name.cells.map(([x, y]) => `${x + off},${y + 1}`));

  const L = t.levels;
  const bgShades =
    t.mode === 'light'
      ? [mix(t.card, L[0], 0.7), L[0], mix(L[0], L[1], 0.45)]
      : [mix(t.card, L[0], 0.6), L[0], mix(L[0], L[1], 0.4)];
  let grid = '';
  for (let x = 0; x < cols; x++)
    for (let y = 0; y < rows; y++) {
      const r = rand();
      // Background squares stay muted (close to the card) so the name stands out.
      const lvl = r < 0.55 ? 0 : r < 0.88 ? 1 : 2;
      grid += c.rect(gx + x * step, gy + y * step, s, s, bgShades[lvl], { rx: 3, cls: A.cls('pop', 0.15 + x * 0.02 + rand() * 0.3) });
    }
  c.add(`<g>${grid}</g>`);

  const nameColor = t.mode === 'light' ? t.levels[4] : t.levels[4];
  let litMarkup = '';
  let clip = '';
  for (const key of lit) {
    const [x, y] = key.split(',').map(Number);
    const X = gx + x * step;
    const Y = gy + y * step;
    litMarkup += c.rect(X, Y, s, s, nameColor, { rx: 3, cls: A.cls('pop', 1.5 + (x - off) * 0.04 + y * 0.012) });
    clip += `<rect x="${r2(X)}" y="${r2(Y)}" width="${r2(s)}" height="${r2(s)}" rx="3"/>`;
  }
  c.add(`<g>${litMarkup}</g>`);

  // Soft light sweeping across the lit squares (clipped to them). Resting position is off to the left: invisible.
  const nameX0 = gx + off * step;
  const nameW = name.cols * step;
  const bandW = 160;
  const shift = nameW + bandW * 2;
  const sw = (a, b) => `${pct(a)}{transform:translateX(0)}${pct(b)}{transform:translateX(${r2(shift)}px)}`;
  A.raw(
    `@keyframes sweep{0%{transform:translateX(0)}${sw(3.1, 4.5)}${pct(4.51)}{transform:translateX(0)}${sw(7.2, 8.6)}${pct(8.61)},100%{transform:translateX(0)}}` +
      `.sweep{animation:sweep ${CYCLE}s ease-in-out infinite}`,
  );
  c.add(
    `<defs><clipPath id="name"><g>${clip}</g></clipPath>` +
      `<linearGradient id="light" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="${t.mode === 'light' ? 0.45 : 0.6}"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient></defs>` +
      `<g clip-path="url(#name)"><rect class="sweep" x="${r2(nameX0 - bandW - 20)}" y="${gy}" width="${bandW}" height="${rows * step}" fill="url(#light)"/></g>`,
  );

  // Role and location, centred under the name.
  const ty = gy + rows * step + 62;
  c.add(c.text(FULL / 2, ty, cfg.role, { size: 30, weight: 700, anchor: 'middle', cls: A.cls('fade', 2.3) }));
  const locW = 26 + textWidth(cfg.location, 20);
  const lx0 = FULL / 2 - locW / 2;
  c.add(
    `<g class="${A.cls('fade', 2.55)}">` +
      pin(c, lx0, ty + 26, t.accent) +
      c.text(lx0 + 26, ty + 40, cfg.location, { size: 20, fill: t.muted }) +
      `</g>`,
  );

  // GitHub-style legend, bottom right.
  const lx = area.x + area.w - 5 * 16 - 50;
  let leg = c.text(lx - 10, 396, 'Less', { size: 12, fill: t.muted, anchor: 'end' });
  t.levels.forEach((col, i) => (leg += c.rect(lx + i * 16, 385, 12, 12, col, { rx: 2 })));
  leg += c.text(lx + 5 * 16 + 4, 396, 'More', { size: 12, fill: t.muted });
  c.add(`<g class="${A.cls('fade', 2.8)}">${leg}</g>`);
  return c;
}

/** Map pin made of squares. */
function pin(c, x, y, color) {
  const cells = ['01110', '11011', '11111', '01110', '00100'];
  let out = '';
  cells.forEach((row, j) => [...row].forEach((b, i) => b === '1' && (out += c.rect(x + i * 3.6, y + j * 3.6, 3, 3, color, { rx: 0.6 }))));
  return out;
}

/* ------------------------------------------------------------------ 2. About (git log --graph) */

export function about(cfg, t) {
  const items = cfg.about;
  const top = 108;
  const gap = 58;
  const h = top + (items.length - 1) * gap + 56;
  const c = new Card({
    id: 'about',
    w: FULL,
    h,
    theme: t,
    title: 'About me, as a git log',
    desc: items.map((i) => `${i.message} (${i.date})`).join('. '),
  });
  const A = c.anim;

  // Title bar.
  [0, 1, 2].forEach((i) => c.add(c.rect(28 + i * 20, 24, 12, 12, i === 0 ? t.accent : t.levels[i], { rx: 3, cls: A.cls('pop', 0.05 + i * 0.06) })));
  c.add(
    c.spans(100, 35, [['~/', { fill: t.muted }], [cfg.username.toLowerCase(), { fill: t.accent, weight: 700 }], [' $ git log --graph --oneline', { fill: t.muted }]], {
      size: 15,
      cls: A.cls('fade', 0.15),
    }),
  );
  c.add(`<rect x="1" y="58" width="${FULL - 2}" height="1" fill="${t.border}"/>`);

  const gxc = 52; // graph column centre
  const start = (i) => 0.45 + i * 0.5;
  items.forEach((it, i) => {
    const y = top + i * gap;
    const s = start(i);
    // Branch line between this commit and the next, drawn downward in small squares.
    if (i < items.length - 1) {
      const n = 5;
      for (let k = 0; k < n; k++) {
        const yy = y + 12 + k * ((gap - 24) / (n - 1)) - 3;
        c.add(c.rect(gxc - 3, yy, 6, 6, t.levels[2], { rx: 1.5, cls: A.cls('pop', s + 0.12 + k * 0.07) }));
      }
    }
    c.add(c.rect(gxc - 9, y - 9, 18, 18, i === 0 ? t.accent : t.levels[3], { rx: 4, cls: A.cls('pop', s) }));
    if (i === 0) c.add(c.rect(gxc - 14, y - 14, 28, 28, 'none', { rx: 7, cls: A.cls('pop', s + 0.1), extra: ` stroke="${t.accent}" stroke-opacity="0.4" stroke-width="2"` }));

    const hash = sha(`${it.message}|${it.date}`).slice(0, 7);
    const m = /^([a-z]+)(\([^)]*\))?:\s*(.*)$/i.exec(it.message);
    const parts = [[hash + ' ', { fill: t.accent, weight: 700 }]];
    if (i === 0) parts.push(['(', { fill: t.muted }], ['HEAD -> ', { fill: t.accent, weight: 700 }], ['main', { fill: t.text, weight: 700 }], [') ', { fill: t.muted }]);
    if (m) parts.push([`${m[1]}${m[2] ?? ''}: `, { fill: t.accent, weight: 700 }], [m[3]]);
    else parts.push([it.message]);
    c.add(c.spans(88, y + 6, parts, { size: 18, cls: A.cls('fade', s + 0.05) }));
    c.add(c.text(FULL - 40, y + 6, it.date, { size: 15, fill: t.muted, anchor: 'end', cls: A.cls('fade', s + 0.15) }));
  });
  return c;
}

/* ------------------------------------------------------------------ 3. Stack */

export function stack(cfg, t) {
  const per = 8;
  const tile = 136;
  const gap = 16;
  const x0 = (FULL - (per * tile + (per - 1) * gap)) / 2;
  const y0 = 84;
  const rows = Math.ceil(cfg.stack.length / per);
  const h = y0 + rows * tile + (rows - 1) * gap + 40;
  const c = new Card({ id: 'stack', w: FULL, h, theme: t, title: 'Tech stack', desc: cfg.stack.map((s) => s.name).join(', ') });
  const A = c.anim;
  c.add(c.heading(40, 52, 'stack', `${cfg.stack.length} tools`));
  cfg.stack.forEach((s, i) => {
    const x = x0 + (i % per) * (tile + gap);
    const y = y0 + Math.floor(i / per) * (tile + gap);
    const st = 0.3 + i * 0.1;
    let inner = c.rect(x, y, tile, tile, t.tile, { rx: 10, extra: ` stroke="${t.border}"` });
    inner += iconSvg(s.icon, x + tile / 2 - 24, y + 26, 48, t);
    const size = textWidth(s.name, 15) > tile - 16 ? 13 : 15;
    inner += c.text(x + tile / 2, y + 108, s.name, { size, weight: 700, anchor: 'middle' });
    c.add(`<g class="${A.cls('flip', st)}">${inner}</g>`);
  });
  return c;
}

/* ------------------------------------------------------------------ 4. Stats */

export function stats(data, t) {
  const items = [
    ['commits', data.totals.commits],
    ['PRs', data.totals.prs],
    ['issues', data.totals.issues],
    ['stars', data.totals.stars],
    ['repos', data.totals.repos],
  ];
  const c = new Card({
    id: 'stats',
    w: HALF,
    h: 420,
    theme: t,
    title: 'GitHub stats',
    desc: items.map(([k, v]) => `${fmtNum(v)} ${k}`).join(', ') + (data.sample ? ' (sample data)' : ''),
  });
  const A = c.anim;
  c.add(c.heading(32, 52, 'stats', 'all time'));
  if (data.sample) c.add(c.sampleChip());

  const maxRows = 9;
  const blk = 22;
  const bg = 4;
  const colW = (HALF - 64) / items.length;
  const base = 352;
  const max = Math.max(1, ...items.map(([, v]) => v));
  const colours = ramp(t.mode === 'light' ? [t.levels[1], t.levels[2], t.levels[3]] : [t.levels[1], t.levels[2], t.levels[3], t.levels[4]], maxRows);
  items.forEach(([label, v], i) => {
    // Log scale, so 3 issues still get a block next to 2,000 commits.
    const rows = v <= 0 ? 0 : Math.max(1, Math.round((Math.log10(v + 1) / Math.log10(max + 1)) * maxRows));
    const cx = 32 + colW * i + colW / 2;
    const tx = cx - (3 * blk + 2 * bg) / 2;
    const st = 0.35 + i * 0.22;
    let tower = '';
    if (rows === 0) tower += [0, 1, 2].map((k) => c.rect(tx + k * (blk + bg), base - blk, blk, blk, t.levels[0], { rx: 3 })).join('');
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < 3; k++)
        tower += c.rect(tx + k * (blk + bg), base - (r + 1) * blk - r * bg, blk, blk, colours[r], { rx: 3, cls: A.cls('drop', st + r * 0.1 + k * 0.03) });
    c.add(`<g>${tower}</g>`);
    const topY = base - Math.max(1, rows) * (blk + bg) - 12;
    c.add(c.text(cx, topY, fmtNum(v), { size: 22, weight: 700, anchor: 'middle', cls: A.cls('fade', st + rows * 0.1 + 0.15) }));
    c.add(c.text(cx, base + 34, label, { size: 15, fill: t.muted, anchor: 'middle', cls: A.cls('fade', st) }));
  });
  return c;
}

/* ------------------------------------------------------------------ 5. Languages */

export function languages(data, cfg, t) {
  const exclude = new Set(cfg.languages.excludeLanguages ?? []);
  const langs = data.languages.filter((l) => !exclude.has(l.name) && l.size > 0);
  const total = langs.reduce((a, l) => a + l.size, 0) || 1;
  const maxN = cfg.languages.max ?? 6;
  let shown = langs.slice(0, maxN);
  if (langs.length > maxN) {
    shown = langs.slice(0, maxN - 1);
    shown.push({ name: 'Other', size: langs.slice(maxN - 1).reduce((a, l) => a + l.size, 0), other: true });
  }
  // Largest-remainder rounding so the squares add up to exactly 100.
  const raw = shown.map((l) => (l.size / total) * 100);
  const pcts = raw.map(Math.floor);
  let left = 100 - pcts.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => left-- > 0 && pcts[i]++);

  const c = new Card({
    id: 'languages',
    w: HALF,
    h: 420,
    theme: t,
    title: 'Most used languages',
    desc: shown.map((l, i) => `${l.name} ${pcts[i]}%`).join(', ') + (data.sample ? ' (sample data)' : ''),
  });
  const A = c.anim;
  c.add(c.heading(32, 52, 'languages', 'by code size'));
  if (data.sample) c.add(c.sampleChip());

  const strong = t.mode === 'light' ? [t.levels[4], t.levels[3], t.levels[2], t.levels[1]] : [t.levels[4], t.levels[3], t.levels[2], t.levels[1]];
  const named = shown.filter((l) => !l.other).length;
  const palette = ramp(strong, Math.max(named, 2));
  const colorOf = (i) => (shown[i].other ? t.levels[0] : palette[i]);

  const sq = 24;
  const gp = 5;
  const x0 = 32;
  const y0 = 84;
  let k = 0;
  let cells = '';
  const firstAt = [];
  shown.forEach((l, i) => {
    firstAt[i] = k;
    for (let n = 0; n < pcts[i]; n++, k++) {
      const x = x0 + (k % 10) * (sq + gp);
      const y = y0 + Math.floor(k / 10) * (sq + gp);
      const stroke = shown[i].other ? ` stroke="${t.border}"` : '';
      cells += c.rect(x, y, sq, sq, colorOf(i), { rx: 4, cls: A.cls('pop', 0.3 + k * 0.02), extra: stroke });
    }
  });
  for (; k < 100; k++) cells += c.rect(x0 + (k % 10) * (sq + gp), y0 + Math.floor(k / 10) * (sq + gp), sq, sq, t.levels[0], { rx: 4 });
  c.add(`<g>${cells}</g>`);

  const lx = 350;
  const ly = 110;
  const step = Math.min(42, 260 / Math.max(1, shown.length));
  shown.forEach((l, i) => {
    const y = ly + i * step;
    const stroke = l.other ? ` stroke="${t.border}"` : '';
    let item = c.rect(lx, y - 13, 16, 16, colorOf(i), { rx: 3, extra: stroke });
    const nm = l.name.length > 12 ? l.name.slice(0, 11) + '…' : l.name;
    item += c.text(lx + 26, y, nm, { size: 16, weight: 700 });
    item += c.text(HALF - 32, y, `${pcts[i]}%`, { size: 16, fill: t.muted, anchor: 'end' });
    c.add(`<g class="${A.cls('fade', 0.3 + firstAt[i] * 0.02)}">${item}</g>`);
  });
  return c;
}

/* ------------------------------------------------------------------ 6. Streak */

export function streakStats(days) {
  const today = days.length ? days[days.length - 1].date : null;
  let longest = { len: 0, from: null, to: null, idx: [] };
  let run = [];
  days.forEach((d, i) => {
    if (d.count > 0) run.push(i);
    else run = [];
    if (run.length > longest.len) longest = { len: run.length, from: days[run[0]].date, to: d.date, idx: [...run] };
  });
  // Current streak: ends today, or yesterday if today has no contributions yet.
  let end = days.length - 1;
  if (end >= 0 && days[end].count === 0) end--;
  let i = end;
  while (i >= 0 && days[i].count > 0) i--;
  const curLen = end - i;
  const current = curLen > 0 ? { len: curLen, from: days[i + 1].date, to: days[end].date } : { len: 0, from: null, to: null };
  return { today, longest, current, total: days.reduce((a, d) => a + d.count, 0) };
}

export function streak(data, t) {
  const days = data.calendar.days;
  const st = streakStats(days);
  const total = data.calendar.total ?? st.total;
  const c = new Card({
    id: 'streak',
    w: FULL,
    h: 300,
    theme: t,
    title: 'Contributions and streaks',
    desc:
      `${fmtNum(total)} contributions in the last year. Current streak ${st.current.len} days, longest streak ${st.longest.len} days.` +
      (data.sample ? ' (sample data)' : ''),
  });
  const A = c.anim;
  c.add(c.heading(40, 52, 'contributions', 'last 12 months'));
  if (data.sample) c.add(c.sampleChip());

  const cell = 15;
  const sq = 12;
  const x0 = 40;
  const y0 = 108;
  // Lay days out in week columns, Sunday on top, like GitHub.
  const firstDow = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  const pos = days.map((d, i) => {
    const k = i + firstDow;
    return [Math.floor(k / 7), k % 7];
  });
  let g = '';
  let lastMonth = -1;
  days.forEach((d, i) => {
    const [col, row] = pos[i];
    g += c.rect(x0 + col * cell, y0 + row * cell, sq, sq, t.levels[d.level], { rx: 2.5, cls: A.cls('pop', 0.2 + col * 0.026 + row * 0.012) });
    const m = Number(d.date.slice(5, 7)) - 1;
    if (row === 0 && m !== lastMonth && col < 52) {
      if (lastMonth !== -1 || Number(d.date.slice(8, 10)) <= 7) g += c.text(x0 + col * cell, y0 - 10, monthName(m), { size: 12, fill: t.muted });
      lastMonth = m;
    }
  });
  c.add(`<g>${g}</g>`);

  // Longest streak lights up one day at a time.
  const L = st.longest.idx;
  const stepT = L.length ? Math.min(0.06, 2.4 / L.length) : 0;
  const glow = t.mode === 'light' ? t.accent : t.levels[4];
  let hl = '';
  L.forEach((di, j) => {
    const [col, row] = pos[di];
    const x = x0 + col * cell;
    const y = y0 + row * cell;
    hl += `<g class="${A.cls('pop', 2.0 + j * stepT)}">${c.rect(x - 1.5, y - 1.5, sq + 3, sq + 3, 'none', { rx: 3.5, extra: ` stroke="${glow}" stroke-opacity="0.45" stroke-width="1.5"` })}${c.rect(x, y, sq, sq, glow, { rx: 2.5 })}</g>`;
  });
  c.add(`<g>${hl}</g>`);

  const weeks = pos.length ? pos[pos.length - 1][0] + 1 : 53;
  // Legend under the graph.
  const lgx = x0 + weeks * cell - 5 * 16 - 40;
  let leg = c.text(x0, y0 + 7 * cell + 26, 'Longest streak highlighted', { size: 12, fill: t.muted });
  leg += c.rect(x0 + textWidth('Longest streak highlighted', 12) + 8, y0 + 7 * cell + 16, 12, 12, glow, { rx: 2.5 });
  leg += c.text(lgx - 8, y0 + 7 * cell + 26, 'Less', { size: 12, fill: t.muted, anchor: 'end' });
  t.levels.forEach((col, i) => (leg += c.rect(lgx + i * 16, y0 + 7 * cell + 16, 12, 12, col, { rx: 2.5 })));
  leg += c.text(lgx + 5 * 16 + 4, y0 + 7 * cell + 26, 'More', { size: 12, fill: t.muted });
  c.add(`<g class="${A.cls('fade', 1.6)}">${leg}</g>`);

  // Numbers panel.
  const px = 900;
  const range = (a, b) => (a ? (a === b ? fmtDate(a) : `${fmtDate(a, a.slice(0, 4) !== b.slice(0, 4))} – ${fmtDate(b)}`) : 'no streak yet');
  const blocks = [
    [fmtNum(total), 'contributions', days.length ? `${fmtDate(days[0].date)} – ${fmtDate(days[days.length - 1].date)}` : ''],
    [`${st.current.len}`, st.current.len === 1 ? 'day current streak' : 'days current streak', range(st.current.from, st.current.to)],
    [`${st.longest.len}`, st.longest.len === 1 ? 'day longest streak' : 'days longest streak', range(st.longest.from, st.longest.to)],
  ];
  c.add(c.rect(px - 30, 84, 1, 176, t.border, { rx: 0 }));
  blocks.forEach(([n, label, sub], i) => {
    const y = 108 + i * 64;
    c.add(
      `<g class="${A.cls('fade', 1.2 + i * 0.35)}">` +
        c.spans(px, y + 4, [[n, { fill: t.accent, weight: 700 }], [' ' + label, { fill: t.text }]], { size: 22 }) +
        c.text(px, y + 28, sub, { size: 13, fill: t.muted }) +
        `</g>`,
    );
  });
  return c;
}

/* ------------------------------------------------------------------ 7. Projects */

export function projectsHeading(cfg, t) {
  const c = new Card({ id: 'projects', w: FULL, h: 96, theme: t, title: 'Projects', desc: cfg.projects.map((p) => p.name).join(', ') });
  const A = c.anim;
  c.add(c.heading(40, 56, 'projects', `${cfg.projects.length} selected`));
  // A strip of squares building to the right.
  const n = 30;
  const rand = rng('projects');
  for (let i = 0; i < n; i++) {
    const lvl = [0, 1, 2, 3, 4][Math.min(4, Math.floor(rand() * 4 + i / n * 1.6))];
    c.add(c.rect(FULL - 40 - (n - i) * 18 + 4, 36, 14, 14, t.levels[lvl], { rx: 3, cls: A.cls('pop', 0.2 + i * 0.04) }));
  }
  return c;
}

export function project(p, i, t, langColor) {
  const c = new Card({
    id: `project-${i + 1}`,
    w: HALF,
    h: 230,
    theme: t,
    title: p.name,
    desc: `${p.description} ${p.language ? `Language: ${p.language}.` : 'Private repo.'} Tags: ${p.tags.join(', ')}.`,
  });
  const A = c.anim;
  // GitHub's "repo" book icon (Octicons repo-16, MIT) before the name.
  c.add(`<g class="${A.cls('pop', 0.1)}">${repoIcon(32, 39, 22, t.muted)}</g>`);
  c.add(c.text(64, 58, p.name, { size: 24, weight: 700, cls: A.cls('fade', 0.25) }));
  c.add(`<g class="${A.cls('fade', 0.4)}">${arrow(64 + textWidth(p.name, 24) + 12, 40, t.accent)}</g>`);
  const lines = wrap(p.description, 52, 3);
  lines.forEach((l, k) => c.add(c.text(32, 96 + k * 24, l, { size: 16, fill: t.muted, cls: A.cls('fade', 0.5 + k * 0.1) })));

  const by = 194;
  let foot = '';
  const lang = p.language ?? 'Private repo';
  if (p.language) foot += c.rect(32, by - 12, 14, 14, langColor, { rx: 3 });
  else foot += lock(c, 32, by - 14, t.muted);
  foot += c.text(54, by, lang, { size: 15, weight: 700, fill: p.language ? t.text : t.muted });
  let x = 54 + textWidth(lang, 15) + 24;
  for (const tag of p.tags) {
    const w = textWidth(tag, 13) + 18;
    if (x + w > HALF - 28) break;
    foot += c.rect(x, by - 17, w, 24, t.tile, { rx: 5, extra: ` stroke="${t.border}"` });
    foot += c.text(x + 9, by, tag, { size: 13, fill: t.accent });
    x += w + 8;
  }
  c.add(`<g class="${A.cls('fade', 0.8)}">${foot}</g>`);
  return c;
}

function repoIcon(x, y, size, color) {
  const d =
    'M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.25.25 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z';
  return `<path transform="translate(${x} ${y}) scale(${size / 16})" d="${d}" fill="${color}"/>`;
}

function arrow(x, y, color) {
  return `<path d="M${x} ${y + 12}L${x + 12} ${y}M${x + 3} ${y}H${x + 12}V${y + 9}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function lock(c, x, y, color) {
  return (
    `<path d="M${x + 3.5} ${y + 7}V${y + 4.5}a3.5 3.5 0 0 1 7 0V${y + 7}" fill="none" stroke="${color}" stroke-width="1.8"/>` +
    c.rect(x + 1, y + 7, 12, 9, color, { rx: 2 })
  );
}

/* ------------------------------------------------------------------ 8. Links */

export function link(l, i, t) {
  const W = 300;
  const H = 96;
  const c = new Card({ id: `link-${l.label.toLowerCase()}`, w: W, h: H, theme: t, title: l.label, desc: `${l.label}: ${l.handle}` });
  const A = c.anim;
  for (let k = 0; k < 4; k++) c.add(c.rect(14, 18 + k * 16, 6, 12, t.levels[1 + (k % 4)], { rx: 1.5, cls: A.cls('pop', 0.1 + k * 0.08) }));
  c.add(iconSvg(l.icon, 36, 30, 36, t, A.cls('pop', 0.35)));
  c.add(c.text(88, 46, l.label, { size: 20, weight: 700, cls: A.cls('fade', 0.5) }));
  const size = textWidth(l.handle, 13) > W - 100 ? 11 : 13;
  c.add(c.text(88, 68, l.handle, { size, fill: t.muted, cls: A.cls('fade', 0.6) }));
  return c;
}

/* ------------------------------------------------------------------ 9. Footer */

export function footer(cfg, t) {
  const c = new Card({ id: 'footer', w: FULL, h: 190, theme: t, title: 'git push origin main', desc: 'git push origin main: Everything up-to-date' });
  const A = c.anim;
  const cmd = 'git push origin main';
  c.add(c.spans(40, 56, [['$ ', { fill: t.accent, weight: 700 }]], { size: 20 }));
  // Typed in: a clip rect grows in character steps.
  const tw = textWidth(cmd, 20) + 4;
  c.add(`<defs><clipPath id="typed"><rect x="64" y="30" width="${r2(tw)}" height="36" class="${A.cls('type', 0.2, { timing: `steps(${cmd.length},end)`, dur: 1.0 })}"/></clipPath></defs>`);
  c.add(`<g clip-path="url(#typed)">${c.text(64, 56, cmd, { size: 20, weight: 700 })}</g>`);

  const n = 44;
  const step = 22;
  const bx = 40;
  const by = 84;
  for (let i = 0; i < n; i++) {
    const lvl = 1 + Math.min(3, Math.floor((i / n) * 4));
    c.add(c.rect(bx + i * step, by, 18, 18, t.levels[0], { rx: 3 }));
    c.add(c.rect(bx + i * step, by, 18, 18, t.levels[lvl], { rx: 3, cls: A.cls('pop', 1.35 + i * 0.035) }));
  }
  c.add(c.text(bx + n * step + 14, by + 15, '100%', { size: 16, weight: 700, fill: t.accent, cls: A.cls('fade', 1.35 + n * 0.035) }));
  c.add(c.text(bx + n * step + 70, by + 15, `(${n}/${n})`, { size: 14, fill: t.muted, cls: A.cls('fade', 1.45 + n * 0.035) }));
  c.add(c.text(40, 150, 'Everything up-to-date', { size: 20, weight: 700, fill: t.accent, cls: A.cls('fade', 3.2) }));
  c.add(c.text(FULL - 40, 150, `@${cfg.username}`, { size: 13, fill: t.muted, anchor: 'end', cls: A.cls('fade', 3.4) }));
  return c;
}
