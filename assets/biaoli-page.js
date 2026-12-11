/* “表里”页面脚本。数据：biaoli.js（由 tools/make_biaoli.py 算出）；“解剖”一章另外按需读取“看数”的逐月数据（assets/ks/）。 */
"use strict";
// ================================================================ 数据
const BL = window.AGU_BL;
const MON = BL.months, NW = MON.length, LAST = NW - 1;
const SECT = BL.sec.map(([k, n], i) => ({ i, k, n }));
const CO = BL.co;
const FINK = new Set(['bank', 'broker', 'insur']), CYCK = new Set(['estate', 'build', 'bmat', 'steel', 'coal', 'metal', 'oil', 'chem']);
const grpOf = s => (s == null || s === 255 || !SECT[s]) ? 2 : FINK.has(SECT[s].k) ? 0 : CYCK.has(SECT[s].k) ? 1 : 2;
const GRPV = ['--c3', '--c4', '--c1'];
const secName = s => (s == null || s === 255 || s < 0 || !SECT[s]) ? '—' : SECT[s].n;
const asObj = (cols, r) => Object.fromEntries(cols.map((k, i) => [k, r[i]]));
let DARK = false;
// ================================================================ 格式
const $ = id => document.getElementById(id);
const cssv = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = v => v != null && isFinite(v);
const minus = s => s.replace('-', '−');
const pct0 = v => num(v) ? minus(Math.round(v).toString()) + '%' : '—';
const pct1 = v => num(v) ? minus(v.toFixed(1)) + '%' : '—';
const sgn = (v, d = 1) => !num(v) ? '—' : Math.abs(v) < 0.05 ? '0.0' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d);
const sgnp = (v, d = 1) => num(v) ? sgn(v, d) + '%' : '—';
const x2 = v => num(v) ? minus(v.toFixed(2)) : '—';
const xm = v => num(v) ? '×' + (v >= 10 ? v.toFixed(1) : v.toFixed(2)) : '—';
const cnt = n => n.toLocaleString('zh-CN');
const fmtYi = v => { if (!num(v)) return '—'; const a = Math.abs(v); return a >= 10000 ? (a / 10000).toFixed(a >= 100000 ? 1 : 2) + '万亿' : (a >= 100 ? Math.round(a).toLocaleString('zh-CN') : a >= 10 ? a.toFixed(1) : a.toFixed(2)) + '亿'; };
const ym = t => { const [y, m] = MON[t].split('-'); return `${y}年${+m}月`; };
const ymS = s => { const [y, m] = s.split('-'); return `${y}年${+m}月`; };
const dayS = s => { const [y, m, d] = s.split('-'); return `${y}年${+m}月${+d}日`; };
const median = a => d3.median(a.filter(num));
const mean = a => d3.mean(a.filter(num));
const CNN = ['零', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十'];

// ================================================================ 图表小工具（与其他页同一套）
const tt = $('tt');
function tip(html, cx, cy) {
  tt.innerHTML = html; tt.hidden = false;
  const w = tt.offsetWidth, h = tt.offsetHeight;
  tt.style.left = Math.max(6, Math.min(cx + 14, innerWidth - w - 8)) + 'px';
  tt.style.top = Math.max(6, (cy + 16 + h > innerHeight ? cy - h - 12 : cy + 16)) + 'px';
}
const untip = () => { tt.hidden = true; };
function svgIn(el, h, label) {
  el.textContent = '';
  const w = Math.max(120, el.clientWidth);
  const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', label || '');
  return { svg, w, h };
}
const narrow = () => innerWidth < 640;
const rows = (...r) => r.filter(Boolean).map(([k, v, c]) => `<div class="r"><span>${c ? `<i style="background:${c}"></i>` : ''}${k}</span><b>${v}</b></div>`).join('');
function nearest(svg, pts, px, py, box, show, click) {
  if (!pts.length) return;
  const del = d3.Delaunay.from(pts, px, py);
  const halo = svg.append('circle').attr('r', 8).attr('fill', 'none').attr('stroke', cssv('--fg')).attr('stroke-width', 2).attr('visibility', 'hidden').style('pointer-events', 'none');
  let cur = 0;
  const at = (i, cx, cy) => { cur = Math.max(0, Math.min(pts.length - 1, i)); const d = pts[cur]; halo.attr('cx', px(d)).attr('cy', py(d)).attr('visibility', 'visible');
    if (cx === undefined) { const r = svg.node().getBoundingClientRect(); cx = r.left + px(d); cy = r.top + py(d); }
    tip(show(d), cx, cy); };
  const hit = svg.append('rect').attr('x', box.l).attr('y', box.t).attr('width', Math.max(1, box.r - box.l)).attr('height', Math.max(1, box.b - box.t)).attr('fill', 'transparent').attr('tabindex', 0)
    .on('pointermove pointerdown', ev => { const [x, y] = d3.pointer(ev, svg.node()); at(del.find(x, y), ev.clientX, ev.clientY); })
    .on('pointerleave blur', () => { halo.attr('visibility', 'hidden'); untip(); })
    .on('focus', () => at(cur)).on('keydown', ev => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[ev.key]; if (d) { ev.preventDefault(); at(cur + d); } if (ev.key === 'Enter' && click) click(pts[cur]); });
  if (click) hit.style('cursor', 'pointer').on('click', ev => { const [x, y] = d3.pointer(ev, svg.node()); click(pts[del.find(x, y)]); });
}
function placeLabels(svg, items, bounds, obstacles) {
  const placed = (obstacles || []).map(o => ({ x0: o.x - o.r + 1, x1: o.x + o.r - 1, y0: o.y - o.r + 1, y1: o.y + o.r - 1 }));
  const hitAny = b => placed.some(p => !(b.x1 < p.x0 || b.x0 > p.x1 || b.y1 < p.y0 || b.y0 > p.y1));
  for (const it of items) {
    const w = it.text.length * 12.5 + 4, h = 15, opts = [[it.r + 5, 4, 'start'], [-(it.r + 5), 4, 'end'], [0, -(it.r + 6), 'middle'], [0, it.r + 15, 'middle']];
    for (const [dx, dy, anchor] of opts) {
      const x = it.x + dx, y = it.y + dy, x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2, b = { x0, x1: x0 + w, y0: y - h + 3, y1: y + 3 };
      if (b.x0 < bounds.l || b.x1 > bounds.r || b.y0 < bounds.t || b.y1 > bounds.b || hitAny(b)) continue;
      placed.push(b); svg.append('text').attr('class', 'lab hp' + (it.bold ? ' b' : '')).attr('x', x).attr('y', y).attr('text-anchor', anchor).style('pointer-events', 'none').text(it.text); break;
    }
  }
}
const barPath = (x0, y, w, h) => { const r = Math.min(4, Math.abs(w) / 2, h / 2); return w >= 0 ? `M${x0},${y}h${w - r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${-(w - r)}z` : `M${x0},${y}h${w + r}a${r},${r} 0 0 0 ${-r},${r}v${h - 2 * r}a${r},${r} 0 0 0 ${r},${r}h${-(w + r)}z`; };
const colPath = (x, y0, w, hgt) => { const r = Math.min(3, w / 2, Math.abs(hgt) / 2); return hgt >= 0 ? `M${x},${y0}v${-(hgt - r)}a${r},${r} 0 0 1 ${r},${-r}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${hgt - r}z` : `M${x},${y0}v${-hgt - r}a${r},${r} 0 0 0 ${r},${r}h${w - 2 * r}a${r},${r} 0 0 0 ${r},${-r}v${hgt + r}z`; };
function seg(el, opts, cur, on) {
  el.innerHTML = opts.map((o, i) => `<button data-i="${i}" aria-pressed="${i === cur}">${o}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => { el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); on(+b.dataset.i); });
}
function yearAxis(svg, x, y0, t0, t1, every) {
  const g = svg.append('g').attr('class', 'axis');
  for (let t = t0; t <= t1; t++) {
    if (!MON[t].endsWith('-01')) continue;
    const yr = +MON[t].slice(0, 4);
    if (yr % every) continue;
    g.append('text').attr('x', x(t)).attr('y', y0 + 16).attr('text-anchor', 'middle').text(yr);
    g.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', y0).attr('y2', y0 + 4).attr('stroke', cssv('--line-2'));
  }
}
const tLast = ym(LAST);
document.querySelectorAll('.lastM').forEach(e => e.textContent = tLast);
$('hDay').textContent = dayS(BL.day);
const H = BL.hero;
const pctRank = (arr, v) => { const a = arr.filter(num); return a.length ? a.filter(x => x < v).length / a.length * 100 : NaN; };
const KC = { pe: '--kpe', pb: '--kpb', roe: '--kroe', dy: '--kdy', turn: '--kturn' };
const x1 = v => num(v) ? minus(v.toFixed(1)) : '—';
const fit = (xs, ys) => { const n = xs.length, mx = d3.mean(xs), my = d3.mean(ys); let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; } const b = sxy / sxx; return { a: my - b * mx, b }; };
function rangeCtl(el, list, cur, label, on) {
  el.innerHTML = `<input type="range" min="0" max="${list.length - 1}" step="1" value="${cur}" aria-label="${label}"><b class="rv"></b>`;
  const inp = el.querySelector('input'), out = el.querySelector('.rv');
  const set = () => { out.textContent = ymS(list[+inp.value]); };
  set(); inp.oninput = () => { set(); on(+inp.value); };
}
function lineChart(el, H0, label, series, opt) {
  // series: [{v: [...NW], c, w, dash, y2}]，opt: {log, fmt, t0, t1, y2fmt, band: [t0,t1], zero, every, min, max, hover}
  const { svg, w, h } = svgIn(el, H0, label);
  const m = { l: opt.ml || 38, r: opt.y2 ? 40 : 12, t: 12, b: 24 };
  const t0 = opt.t0 || 0, t1 = opt.t1 == null ? LAST : opt.t1;
  const x = d3.scaleLinear([t0, t1], [m.l, w - m.r]);
  const vals = series.filter(s => !s.y2).flatMap(s => s.v.slice(t0, t1 + 1)).filter(v => num(v) && (!opt.log || v > 0));
  let lo = opt.min != null ? opt.min : d3.min(vals), hi = opt.max != null ? opt.max : d3.max(vals);
  if (!num(lo)) { lo = 0; hi = 1; }
  if (lo === hi) { lo = lo * 0.9; hi = hi * 1.1 + 1e-6; }
  const y = (opt.log ? d3.scaleLog([lo * 0.92, hi * 1.08], [h - m.b, m.t]) : d3.scaleLinear([Math.min(0, lo) - (hi - lo) * 0.04, hi + (hi - lo) * 0.08], [h - m.b, m.t])).clamp(true);
  if (opt.band) svg.append('rect').attr('x', x(Math.max(t0, opt.band[0]))).attr('width', Math.max(0, x(Math.min(t1, opt.band[1])) - x(Math.max(t0, opt.band[0])))).attr('y', m.t).attr('height', h - m.b - m.t).attr('fill', cssv('--band'));
  const ticks = opt.log ? y.ticks(4).filter((v, i, a) => a.length < 6 || [1, 2, 5].includes(+String(v)[0])) : y.ticks(4);
  for (const v of ticks) {
    svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text((opt.fmt || (d => d))(v));
  }
  yearAxis(svg, x, h - m.b, t0, t1, opt.every || (narrow() ? 4 : 2));
  let y2 = null;
  if (opt.y2) {
    const v2 = series.filter(s => s.y2).flatMap(s => s.v.slice(t0, t1 + 1)).filter(num);
    y2 = d3.scaleLinear([opt.y2min != null ? opt.y2min : Math.min(0, d3.min(v2)), opt.y2max != null ? opt.y2max : d3.max(v2) * 1.08], [h - m.b, m.t]);
    for (const v of y2.ticks(4)) svg.append('text').attr('class', 'tick').attr('x', w - m.r + 5).attr('y', y2(v) + 4).style('fill', cssv(opt.y2c || '--fg-3')).text((opt.y2fmt || (d => d))(v));
  }
  for (const s of series) {
    const sc = s.y2 ? y2 : y;
    if (s.bars) {
      const bw = Math.max(1, (x(t0 + 1) - x(t0)) * 0.8);
      s.v.forEach((v, t) => { if (t < t0 || t > t1 || !num(v)) return; svg.append('rect').attr('x', x(t) - bw / 2).attr('width', bw).attr('y', Math.min(sc(0), sc(v))).attr('height', Math.abs(sc(v) - sc(0))).attr('fill', v >= 0 ? cssv('--malachite') : cssv('--cinnabar')).attr('opacity', 0.45); });
      continue;
    }
    svg.append('path').attr('d', d3.line().defined((v, i) => num(v) && (!opt.log || s.y2 || v > 0) && i >= t0 && i <= t1).x((_, i) => x(i)).y(v => sc(v))(s.v))
      .attr('fill', 'none').attr('stroke', cssv(s.c)).attr('stroke-width', s.w || 1.8).attr('stroke-dasharray', s.dash || null);
  }
  if (opt.hover) nearest(svg, d3.range(t0, t1 + 1), t => x(t), t => { const v = series[0].v[t]; return num(v) && (!opt.log || v > 0) ? y(v) : h - m.b; }, { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, opt.hover);
  return { svg, x, y, y2, w, h, m };
}

// ================================================================ 页首：五个刻度
const DIALS = [
  ['pe', '市盈率', '市值 ÷ 利润', 'pe', 'mpe', v => x1(v) + '倍'],
  ['pb', '市净率', '市值 ÷ 净资产', 'pb', 'mpb', v => x2(v) + '倍'],
  ['roe', '回报率', '净资产收益率', 'roe', 'mroe', v => x1(v) + '%'],
  ['dy', '股息率', '近12个月', 'dy', 'mdy', v => x2(v) + '%'],
  ['turn', '换手率', '一年换手几遍', 'turn', 'mturn', v => x1(v) + '遍']
];
let dialMode = 0;
function drawDials() {
  $('dials').innerHTML = DIALS.map(([k, nm, sub]) => `<div class="dial"><div class="nm k-${k}">${nm}<small>${sub}</small></div><div class="sp" id="sp_${k}"></div><div class="v" id="dv_${k}"></div></div>`).join('');
  const notes = [];
  for (const [k, nm, , a, b, fmt] of DIALS) {
    const arr = H[dialMode ? b : a], v = arr[LAST], p = pctRank(arr, v);
    $('dv_' + k).innerHTML = `${fmt(v)}<small>比${pct0(p)}的月份高</small>`;
    const el = $('sp_' + k), { svg, w, h } = svgIn(el, 40, nm + '的走势');
    const vals = arr.map((v, i) => [i, v]).filter(d => num(d[1]));
    const x = d3.scaleLinear([0, LAST], [2, w - 6]), y = d3.scaleLinear(d3.extent(vals, d => d[1]), [h - 4, 4]);
    svg.append('path').attr('d', d3.line().x(d => x(d[0])).y(d => y(d[1]))(vals)).attr('fill', 'none').attr('stroke', cssv(KC[k])).attr('stroke-width', 1.6);
    svg.append('circle').attr('cx', x(LAST)).attr('cy', y(v)).attr('r', 3).attr('fill', cssv(KC[k]));
    nearest(svg, vals, d => x(d[0]), d => y(d[1]), { l: 0, r: w, t: 0, b: h }, d => `<div class="t">${ym(d[0])}末</div>` + rows([nm + (dialMode ? '（中位数）' : '（整体法）'), fmt(d[1])]));
    if (p >= 85) notes.push(`${nm}比历史上${pct0(p)}的月份高`);
    if (p <= 15) notes.push(`${nm}比历史上${pct0(100 - p)}的月份低`);
  }
  $('dialNote').innerHTML = `${tLast}末，2013年5月以来的位置。${dialMode ? '中位数看的是一家典型的公司：' : '整体法是市值合计 ÷ 利润（净资产）合计，由大公司主导：'}${notes.length ? notes.join('；') + '。' : '五个数都不在极端位置。'}点右边的图可以看每个月的数。`;
}

// ================================================================ 快照（解压）
let SN = null;
async function inflate(b64) {
  const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const st = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(st).arrayBuffer());
}
async function loadSnap() {
  const buf = await inflate(BL.snap.z), n = BL.snap.n, P = {}; let off = 0;
  for (const [name, dt] of BL.snap.cols) {
    if (dt.includes('16')) {
      const lo = buf.subarray(off, off + n), hi = buf.subarray(off + n, off + 2 * n), a = new Uint16Array(n);
      for (let i = 0; i < n; i++) a[i] = lo[i] | (hi[i] << 8);
      P[name] = dt.startsWith('int') ? new Int16Array(a.buffer) : a; off += 2 * n;
    } else { P[name] = buf.slice(off, off + n); off += n; }
  }
  const lg = a => Float32Array.from(a, q => Math.pow(10, (q - 20000) / 6000));
  const sc = (a, k) => Float32Array.from(a, q => q === -32768 ? NaN : q / k);
  SN = { n, j: P.j, si: P.si, pe: lg(P.pe), pb: lg(P.pb), roe5: sc(P.roe5, 10), cap: lg(P.cap), sec: P.sec, dy: sc(P.dy, 100), turn: sc(P.turn, 100) };
}
const snapRows = si => { const out = []; if (!SN) return out; for (let i = 0; i < SN.n; i++) if (SN.si[i] === si) out.push(i); return out; };
const SNM = BL.snap.months;

// ================================================================ 第一章 · 方程
let identSi = SNM.length - 1;
function drawIdent() {
  const el = $('pIdent');
  el.style.minHeight = (narrow() ? 360 : 440) + 'px';   // 先占住位置，解压完不跳
  if (!SN) { el.textContent = '正在解压数据……'; return; }
  const allI = snapRows(identSi).filter(i => SN.pb[i] / SN.pe[i] > 0.005);
  const rowsI = allI.filter(i => { const r = SN.pb[i] / SN.pe[i] * 100; return r >= 1 && r <= 80 && SN.pe[i] >= 3 && SN.pe[i] <= 400; });
  const Hh = narrow() ? 360 : 440;
  const { svg, w, h } = svgIn(el, Hh, '回报率与市盈率，斜线是市净率相同的公司');
  const m = { l: 44, r: 14, t: 22, b: 34 };
  const x = d3.scaleLog([1, 80], [m.l, w - m.r]), y = d3.scaleLog([3, 400], [h - m.b, m.t]);
  for (const v of [1, 2, 5, 10, 20, 50]) {
    svg.append('line').attr('class', 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t).attr('y2', h - m.b);
    svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - m.b + 16).attr('text-anchor', 'middle').text(v + '%');
  }
  for (const v of [5, 10, 20, 50, 100, 200]) {
    svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '倍');
  }
  svg.append('text').attr('class', 'tick').attr('x', w - m.r).attr('y', h - 2).attr('text-anchor', 'end').text('回报率（净资产收益率）→');
  svg.append('text').attr('class', 'tick').attr('x', m.l).attr('y', m.t - 6).text('↑ 市盈率');
  const clip = 'clipI' + Math.random().toString(36).slice(2, 8);
  svg.append('defs').append('clipPath').attr('id', clip).append('rect').attr('x', m.l).attr('y', m.t).attr('width', w - m.r - m.l).attr('height', h - m.b - m.t);
  // 市净率相同的斜线：市盈率 = 市净率 ÷ 回报率
  for (const p of [0.5, 1, 2, 4, 8, 16]) {
    const xa = 1, xb = 80, ya = p / (xa / 100), yb = p / (xb / 100);
    svg.append('line').attr('clip-path', `url(#${clip})`).attr('x1', x(xa)).attr('y1', y(ya)).attr('x2', x(xb)).attr('y2', y(yb)).attr('stroke', cssv('--kpb')).attr('stroke-dasharray', '3 4').attr('opacity', 0.55);
    // 标签放在斜线进入上边的地方；从右边出去的，标在右边
    const lx = p / 4 * 100;
    if (lx <= 50) svg.append('text').attr('class', 'lab dim hp').attr('x', x(lx) + 4).attr('y', m.t + 12).style('fill', cssv('--kpb')).text(narrow() ? `${p}倍` : `市净率${p}倍`);
    else if (yb >= 3) svg.append('text').attr('class', 'lab dim hp').attr('x', w - m.r - 2).attr('y', y(yb) - 6).attr('text-anchor', 'end').style('fill', cssv('--kpb')).text(`${p}倍`);
  }
  const rr = d3.scaleSqrt([0, d3.max(rowsI, i => SN.cap[i])], [1.2, narrow() ? 14 : 20]);
  const pts = rowsI.map(i => ({ i, roe: SN.pb[i] / SN.pe[i] * 100, pe: SN.pe[i], cap: SN.cap[i] })).sort((a, b) => b.cap - a.cap);
  svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', d => x(d.roe)).attr('cy', d => y(d.pe)).attr('r', d => rr(d.cap))
    .attr('fill', d => cssv(GRPV[grpOf(SN.sec[d.i])])).attr('fill-opacity', 0.42).attr('stroke', d => cssv(GRPV[grpOf(SN.sec[d.i])])).attr('stroke-width', 0.6).attr('stroke-opacity', 0.8);
  // 拟合：ln 市盈率 = a + b ln 回报率（回报率 2%–40%）
  const fitPts = pts.filter(d => d.roe > 2 && d.roe < 40);
  const F = fit(fitPts.map(d => Math.log(d.roe)), fitPts.map(d => Math.log(d.pe)));
  const xa = 2, xb = 40;
  svg.append('line').attr('x1', x(xa)).attr('y1', y(Math.exp(F.a + F.b * Math.log(xa)))).attr('x2', x(xb)).attr('y2', y(Math.exp(F.a + F.b * Math.log(xb)))).attr('stroke', cssv('--fg')).attr('stroke-width', 2).attr('stroke-dasharray', '7 4');
  placeLabels(svg, pts.slice(0, narrow() ? 4 : 8).map(d => ({ x: x(d.roe), y: y(d.pe), r: rr(d.cap), text: CO[SN.j[d.i]][1], bold: true })), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, pts.slice(0, 30).map(d => ({ x: x(d.roe), y: y(d.pe), r: rr(d.cap) })));
  nearest(svg, pts, d => x(d.roe), d => y(d.pe), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    d => { const i = d.i; return `<div class="t">${esc(CO[SN.j[i]][1])} <span class="s">${CO[SN.j[i]][0]}</span></div><div class="s">${secName(SN.sec[i])}</div>` + rows(['市盈率', x1(SN.pe[i]) + ' 倍', cssv('--kpe')], ['市净率', x2(SN.pb[i]) + ' 倍', cssv('--kpb')], ['回报率（期末）', pct1(d.roe), cssv('--kroe')], ['五年平均回报率', pct1(SN.roe5[i])], ['股息率', num(SN.dy[i]) ? SN.dy[i].toFixed(2) + '%' : '—', cssv('--kdy')], ['一年换手', num(SN.turn[i]) ? x1(SN.turn[i]) + ' 遍' : '—', cssv('--kturn')]); },
    d => { jumpStock(CO[SN.j[d.i]][0]); });
  const peX = Math.pow(2, F.b), pbX = Math.pow(2, 1 + F.b);
  $('identSub').textContent = `${ymS(SNM[identSi])}末，利润和净资产都为正的${cnt(allI.length)}家公司（图里画出${cnt(pts.length)}家，回报率不到1%或市盈率超过400倍的没画）；虚线是回报率2%–40%之间的拟合线。点一家公司，到“解剖”里拆开看。`;
  $('sIdent').innerHTML = `这个月，回报率高一倍的公司，市盈率平均是另一家的<b>${peX.toFixed(2)}倍</b>，市净率只高<b>${pct0((pbX - 1) * 100)}</b>。如果市场相信回报率会一直保持，虚线应该是平的（市净率高一倍）；如果市场认为回报率很快会被拉平，虚线会顺着斜线走（市净率一样）。真实的线落在两者之间。`;
  if (identSi === SNM.length - 1) $('tFc1').innerHTML = `${tLast}末，虚线的斜率是${F.b.toFixed(2)}：回报率高一倍，市盈率要打<b>${(peX * 10).toFixed(1)}折</b>，市净率只多出${pct0((pbX - 1) * 100)}。市场默认高回报率会往下掉、低回报率会往上爬；第三章会看到，这个默认大体是对的。<b>问题在于打多少折，而折扣本身也在变</b>，那是第二章。`;
}

// ================================================================ 第二章 · 质量的价格
const Q = BL.qual;
const qp = t => (Math.pow(2, Q.b[t]) - 1) * 100;
function drawQual() {
  const P = d3.range(NW).map(qp);
  const r = lineChart($('pQual'), narrow() ? 260 : 300, '质量的价格与此后三年', [{ v: P, c: '--c1', w: 2.4 }, { v: Q.s36, y2: true, bars: true }],
    { min: 0, fmt: v => v + '%', y2: true, y2fmt: v => (v > 0 ? '+' : '') + v, y2min: -40, y2max: 40,
      hover: t => `<div class="t">${ym(t)}末</div>` + rows(['回报率高一倍，市净率高', pct0(P[t]), cssv('--c1')], ['此后三年高减低', num(Q.s36[t]) ? sgn(Q.s36[t]) + ' 个百分点' : '还没到三年'], ['此后一年高减低', num(Q.s12[t]) ? sgn(Q.s12[t]) + ' 个百分点' : '还没到一年']) });
  const iMin = d3.minIndex(P), iMax = d3.maxIndex(P);
  for (const [i, dy] of [[iMin, -10], [iMax, -10], [LAST, -10]]) {
    r.svg.append('circle').attr('cx', r.x(i)).attr('cy', r.y(P[i])).attr('r', 3.5).attr('fill', cssv('--c1'));
    r.svg.append('text').attr('class', 'lab hp b').attr('x', r.x(i)).attr('y', r.y(P[i]) + dy).attr('text-anchor', i === LAST ? 'end' : 'middle').text(`${ym(i)} ${pct0(P[i])}`);
  }
  const lowM = d3.range(NW).filter(t => num(Q.s36[t]) && P[t] < 15), highM = d3.range(NW).filter(t => num(Q.s36[t]) && P[t] > 30);
  $('sQual').innerHTML = `质量最便宜的时候是${ym(iMin)}（回报率高一倍，市净率只高${pct0(P[iMin])}），最贵的时候是${ym(iMax)}（高${pct0(P[iMax])}）。“质量的价格”在15%以下的${lowM.length}个月里，此后三年高回报率公司平均比低回报率公司多赚<b>${sgn(d3.mean(lowM, t => Q.s36[t]))}</b>个百分点；在30%以上的${highM.length}个月里，平均<b>${sgn(d3.mean(highM, t => Q.s36[t]))}</b>个百分点。两条线的相关系数是${Q.corr36.toFixed(2)}。`;
  $('tZl1').innerHTML = `${ym(iMin)}，回报率高一倍的公司市净率只高${pct0(P[iMin])}，几乎是“好坏一个价”；${ym(iMax)}，高到${pct0(P[iMax])}，人人都在买“核心资产”。此后三年，在前一个时点买高回报率公司、卖低回报率公司，多赚${x1(Q.s36[iMin])}个百分点；在后一个时点这样做，${Q.s36[iMax] < 0 ? '亏掉' + x1(-Q.s36[iMax]) : '多赚' + x1(Q.s36[iMax])}个百分点。<b>好生意是不是好投资，取决于那一刻市场为“好”收多少钱。</b>${tLast}末，这个价格是${pct0(P[LAST])}，在历史上偏低的位置。`;
}
let qualSi = SNM.length - 1;
function drawQsnap() {
  const el = $('pQsnap');
  el.style.minHeight = (narrow() ? 320 : 380) + 'px';
  if (!SN) { el.textContent = '正在解压数据……'; return; }
  const mo = SNM[qualSi], t = MON.indexOf(mo);
  const rowsQ = snapRows(qualSi).filter(i => SN.roe5[i] >= 1 && SN.roe5[i] <= 60 && SN.pb[i] >= 0.2 && SN.pb[i] <= 40);
  const Hh = narrow() ? 320 : 380;
  const { svg, w, h } = svgIn(el, Hh, '五年平均回报率与市净率');
  const m = { l: 44, r: 14, t: 22, b: 34 };
  const x = d3.scaleLog([1, 60], [m.l, w - m.r]), y = d3.scaleLog([0.2, 40], [h - m.b, m.t]);
  for (const v of [1, 2, 5, 10, 20, 50]) { svg.append('line').attr('class', 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t).attr('y2', h - m.b); svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - m.b + 16).attr('text-anchor', 'middle').text(v + '%'); }
  for (const v of [0.5, 1, 2, 5, 10, 20]) { svg.append('line').attr('class', v === 1 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '倍'); }
  svg.append('text').attr('class', 'tick').attr('x', w - m.r).attr('y', h - 2).attr('text-anchor', 'end').text('五年平均回报率 →');
  svg.append('text').attr('class', 'tick').attr('x', m.l).attr('y', m.t - 6).text('↑ 市净率');
  svg.append('g').selectAll('circle').data(rowsQ).join('circle').attr('cx', i => x(SN.roe5[i])).attr('cy', i => y(SN.pb[i])).attr('r', 2.2)
    .attr('fill', i => cssv(GRPV[grpOf(SN.sec[i])])).attr('fill-opacity', 0.35);
  const L = v => Math.exp(Q.a[t] + Q.b[t] * Math.log(v));
  svg.append('path').attr('d', d3.line().x(v => x(v)).y(v => y(L(v)))(d3.range(2, 40.5, 0.5))).attr('fill', 'none').attr('stroke', cssv('--fg')).attr('stroke-width', 2.4);
  // 分档中位数
  const B = Q.bins, md = Q.bmed[mo];
  md.forEach((v, k) => { if (!num(v)) return; const xc = Math.sqrt(B[k] * B[k + 1]); svg.append('rect').attr('x', x(B[k]) + 1).attr('width', x(B[k + 1]) - x(B[k]) - 2).attr('y', y(v) - 1.5).attr('height', 3).attr('fill', cssv('--c4')); });
  nearest(svg, rowsQ, i => x(SN.roe5[i]), i => y(SN.pb[i]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    i => `<div class="t">${esc(CO[SN.j[i]][1])} <span class="s">${CO[SN.j[i]][0]}</span></div>` + rows(['五年平均回报率', pct1(SN.roe5[i])], ['市净率', x2(SN.pb[i]) + ' 倍'], ['线上同样回报率的市净率', x2(L(Math.min(40, Math.max(2, SN.roe5[i])))) + ' 倍'], ['比线' + (SN.pb[i] > L(Math.min(40, Math.max(2, SN.roe5[i]))) ? '贵' : '便宜'), pct0(Math.abs(SN.pb[i] / L(Math.min(40, Math.max(2, SN.roe5[i]))) - 1) * 100)]),
    i => { jumpStock(CO[SN.j[i]][0]); });
  const lo = md[0], hi = md[md.length - 1];
  $('qualSub').innerHTML = `${ymS(mo)}末：黑线是拟合线，金色短横是每一档回报率的市净率中位数。五年平均回报率2%–5%的公司，市净率中位数${x2(lo)}倍；30%–40%的，${x2(hi)}倍。`;
}

// ================================================================ 第三章 · 重力
const G = BL.grav;
function drawGrav() {
  const Hh = narrow() ? 280 : 320;
  const { svg, w, h } = svgIn($('pGrav'), Hh, '回报率的重力');
  const m = { l: 38, r: narrow() ? 52 : 70, t: 12, b: 26 };
  const x = d3.scaleLinear([0, 10], [m.l, w - m.r]), y = d3.scaleLinear([-15, 40], [h - m.b, m.t]).clamp(true);
  for (const v of [-10, 0, 10, 20, 30, 40]) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); }
  for (let k = 0; k <= 10; k += narrow() ? 2 : 1) svg.append('text').attr('class', 'tick').attr('x', x(k)).attr('y', h - m.b + 16).attr('text-anchor', 'middle').text(k === 0 ? '起点' : `${k}年后`);
  const col = d3.scaleLinear([0, G.labels.length - 1], [cssv('--mute'), cssv('--kroe')]);
  const ends = [];
  G.med.forEach((arr, i) => {
    const pts = arr.map((v, k) => [k, v]).filter(d => num(d[1]));
    svg.append('path').attr('d', d3.line().x(d => x(d[0])).y(d => y(d[1]))(pts)).attr('fill', 'none').attr('stroke', col(i)).attr('stroke-width', i === G.labels.length - 1 ? 2.6 : 1.8);
    pts.forEach(d => svg.append('circle').attr('cx', x(d[0])).attr('cy', y(d[1])).attr('r', 2.2).attr('fill', col(i)));
    const last = pts[pts.length - 1]; ends.push({ i, y: y(last[1]), x: x(last[0]) });
  });
  ends.sort((a, b) => a.y - b.y); for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 13) ends[k].y = ends[k - 1].y + 13;
  ends.forEach(e => svg.append('text').attr('class', 'lab dim').attr('x', e.x + 6).attr('y', e.y + 4).style('font-size', '11px').text(G.labels[e.i]));
  const pts = G.med.flatMap((arr, i) => arr.map((v, k) => ({ i, k, v })).filter(d => num(d.v)));
  nearest(svg, pts, d => x(d.k), d => y(d.v), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    d => `<div class="t">起点回报率 ${G.labels[d.i]}</div>` + rows([d.k ? `${d.k}年后的中位数` : '起点的中位数', pct1(d.v)], ['四分之一到四分之三', `${pct1(G.p25[d.i][d.k])} – ${pct1(G.p75[d.i][d.k])}`], ['起点样本', cnt(G.n0[d.i])]));
  const top = G.med[G.med.length - 1], loss = G.med[0];
  const tail = G.med.map(a => a[10]).filter(num);
  $('tZh1').innerHTML = `某一年回报率30%以上的公司，第二年中位数就掉到<b>${pct1(top[1])}</b>，第三年${pct1(top[2])}，五年后${pct1(top[5])}；某一年亏损的，五年后也爬回了${pct1(loss[5])}。十年后，七档都挤在${pct1(d3.min(tail))}到${pct1(d3.max(tail))}之间。<b>这就是第一章里那条线的来历：市场不肯为今天的高回报率付全价，因为它大多留不住。</b>`;
  $('sGrav').innerHTML = `越高的起点掉得越快：30%以上的一档，第一年就丢掉了${x1(top[0] - top[1])}个百分点。注意中位数背后的分散很大：悬停可以看每一档的四分位范围。`;
}
function drawSurv() {
  const S = G.surv, Hh = narrow() ? 190 : 210;
  const { svg, w, h } = svgIn($('pSurv'), Hh, '高回报率的存活曲线');
  const m = { l: 36, r: 8, t: 16, b: 24 };
  const x = d3.scaleBand(S.map(d => d[0]), [m.l, w - m.r]).padding(0.22), y = d3.scaleLinear([0, 100], [h - m.b, m.t]);
  for (const v of [0, 25, 50, 75, 100]) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); }
  S.forEach(([k, p]) => {
    svg.append('path').attr('d', colPath(x(k), y(0), x.bandwidth(), y(0) - y(p))).attr('fill', cssv('--kroe')).attr('opacity', 0.85);
    if (!narrow() || k % 2 === 1) svg.append('text').attr('class', 'lab hp').style('font-size', '11px').attr('x', x(k) + x.bandwidth() / 2).attr('y', y(p) - 4).attr('text-anchor', 'middle').text(Math.round(p) + '%');
    svg.append('text').attr('class', 'tick').attr('x', x(k) + x.bandwidth() / 2).attr('y', h - m.b + 15).attr('text-anchor', 'middle').text(narrow() && k % 2 === 0 ? '' : `${k}年`);
  });
  nearest(svg, S, d => x(d[0]) + x.bandwidth() / 2, d => y(d[1]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, d => `<div class="t">连续${d[0]}年</div>` + rows(['每年都在15%以上', pct1(d[1])], ['样本', cnt(d[2])]));
}
function drawInd() {
  const D = G.ind, rowH = 21, Hh = D.length * rowH + 8;
  const { svg, w } = svgIn($('pInd'), Hh, '各行业高回报率的持久性');
  const lw = narrow() ? 92 : 118, x = d3.scaleLinear([0, 100], [lw, w - 56]);
  D.forEach(([si, p, n], i) => {
    const yy = 4 + i * rowH;
    svg.append('text').attr('class', 'lab').attr('x', lw - 8).attr('y', yy + 12).attr('text-anchor', 'end').text(secName(si));
    svg.append('path').attr('d', barPath(x(0), yy + 3, Math.max(3, x(p) - x(0)), 11)).attr('fill', cssv('--kroe')).attr('opacity', 0.45 + p / 160);
    svg.append('text').attr('class', 'lab dim').attr('x', x(p) + 6).attr('y', yy + 12).text(`${Math.round(p)}%${narrow() ? '' : ' · ' + n + '次'}`);
  });
  const top = D.slice(0, 3).map(d => `${secName(d[0])}${Math.round(d[1])}%`).join('、'), bot = D.slice(-3).map(d => `${secName(d[0])}${Math.round(d[1])}%`).join('、');
  $('sInd').innerHTML = `守得住的是${top}：品牌、渠道、牌照，别人进不来。守不住的是${bot}：回报率高，往往只是因为价格在周期的顶上。<b>同样是20%的回报率，在家电和在煤炭，值的不是一个价。</b>`;
}

// ================================================================ 第四章 · 一元
const O = BL.one;
const OB = O.buckets.map(r => asObj(O.bucketCols, r));
function drawOne() {
  const rowH = 34, Hh = OB.length * rowH + 30;
  const { svg, w, h } = svgIn($('pOne'), Hh, '一元测试');
  const lw = narrow() ? 96 : 130, m = { r: 46 };
  const x = d3.scaleLinear([-2.2, 3.8], [lw, w - m.r]).clamp(true);
  for (const v of [-2, -1, 0, 1, 2, 3]) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', 2).attr('y2', h - 20); svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - 6).attr('text-anchor', 'middle').text(v + '元'); }
  svg.append('line').attr('x1', x(1)).attr('x2', x(1)).attr('y1', 2).attr('y2', h - 20).attr('stroke', cssv('--fg')).attr('stroke-width', 1.4).attr('stroke-dasharray', '4 3');
  OB.forEach((d, i) => {
    const yy = 6 + i * rowH, fin = i === OB.length - 1;
    svg.append('text').attr('class', 'lab' + (fin ? ' dim' : '')).attr('x', lw - 8).attr('y', yy + 15).attr('text-anchor', 'end').text(fin ? (narrow() ? '金融' : d.label) : `回报率${d.label}`);
    svg.append('path').attr('d', barPath(x(0), yy + 5, x(d.ratio) - x(0), 14)).attr('fill', d.ratio >= 1 ? cssv('--malachite') : d.ratio >= 0 ? cssv('--mute') : cssv('--cinnabar')).attr('opacity', fin ? 0.6 : 0.9);
    svg.append('circle').attr('cx', x(d.med)).attr('cy', yy + 12).attr('r', 4).attr('fill', cssv('--fg')).attr('stroke', cssv('--panel')).attr('stroke-width', 1.5);
    svg.append('text').attr('class', 'lab b hp').attr('x', d.ratio >= 0 ? Math.max(x(d.ratio), x(d.med)) + 8 : x(0) + 8).attr('y', yy + 16).text(`${x2(d.ratio)}元`);
  });
  nearest(svg, OB, d => x(d.ratio), d => 6 + OB.indexOf(d) * rowH + 12, { l: lw, r: w - m.r, t: 0, b: h - 20 },
    d => `<div class="t">${OB.indexOf(d) === OB.length - 1 ? d.label : '十年平均回报率 ' + d.label}</div>` + rows(['公司', d.n + ' 家'], ['净资产增加', fmtYi(d.dE)], ['市值增加', fmtYi(d.dC)], ['每1元净资产换来', x2(d.ratio) + ' 元'], ['单家公司的中位数', x2(d.med) + ' 元'], ['分红率', pct0(d.payout)]));
  // 跨过1元的回报率（按档的中点插值）
  const mids = { '0–5%': 2.5, '5–8%': 6.5, '8–12%': 10, '12–15%': 13.5, '15–20%': 17.5, '20%以上': 25 };
  let cross = null; const nf = OB.filter(d => mids[d.label] != null);
  for (let k = 1; k < nf.length; k++) if (nf[k - 1].ratio < 1 && nf[k].ratio >= 1) { const a = mids[nf[k - 1].label], b = mids[nf[k].label]; cross = a + (1 - nf[k - 1].ratio) / (nf[k].ratio - nf[k - 1].ratio) * (b - a); }
  const T = O.tot;
  $('tYy1').innerHTML = `十年里，这${cnt(T[4])}家公司的净资产合计增加了${fmtYi(T[0])}，市值只增加了${fmtYi(T[1])}：<b>每留下（或新募）1元，平均只换来${x2(T[1] / T[0])}元市值</b>。分档看，跨过1元的门槛在回报率<b>${cross ? cross.toFixed(0) : '—'}%</b>左右：低于它，留下的钱在市场上打了折；回报率0–5%的公司，净资产越长，市值反而越少。这个门槛，就是市场替A股算出的资本成本。`;
  $('sOne').innerHTML = `这和第一章的方程是同一件事：市值 = 净资产 × 市净率。回报率低于资本成本，市净率就会往1以下走，留下的1元净资产只能卖不到1元；高于资本成本，市净率大于1，留下来的钱被放大。`;
  // 分红率
  const P2 = OB.filter(d => num(d.payout));
  const r2 = svgIn($('pPay'), P2.length * 26 + 10, '各档的分红率');
  const x2s = d3.scaleLinear([0, 70], [lw, r2.w - 50]);
  P2.forEach((d, i) => {
    const yy = 4 + i * 26, fin = d.label.includes('银行');
    r2.svg.append('text').attr('class', 'lab' + (fin ? ' dim' : '')).attr('x', lw - 8).attr('y', yy + 14).attr('text-anchor', 'end').text(fin ? (narrow() ? '金融' : d.label) : `回报率${d.label}`);
    r2.svg.append('path').attr('d', barPath(x2s(0), yy + 4, x2s(d.payout) - x2s(0), 13)).attr('fill', cssv('--kdy')).attr('opacity', 0.75);
    r2.svg.append('text').attr('class', 'lab b').attr('x', x2s(d.payout) + 6).attr('y', yy + 15).text(pct0(d.payout));
  });
}
function drawOneInd() {
  const D = O.ind, rowH = 20, Hh = D.length * rowH + 26;
  const { svg, w, h } = svgIn($('pOneInd'), Hh, '各行业的一元测试');
  const lw = narrow() ? 92 : 118, x = d3.scaleLinear([-2, 6], [lw, w - 60]).clamp(true);
  for (const v of [-2, 0, 1, 2, 4, 6]) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', 0).attr('y2', h - 18); svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - 4).attr('text-anchor', 'middle').text(v + '元'); }
  svg.append('line').attr('x1', x(1)).attr('x2', x(1)).attr('y1', 0).attr('y2', h - 18).attr('stroke', cssv('--fg')).attr('stroke-dasharray', '4 3');
  D.forEach(([si, n, ratio, roe], i) => {
    const yy = 2 + i * rowH;
    svg.append('text').attr('class', 'lab').attr('x', lw - 8).attr('y', yy + 12).attr('text-anchor', 'end').text(secName(si));
    svg.append('path').attr('d', barPath(x(0), yy + 3, x(ratio) - x(0), 11)).attr('fill', ratio >= 1 ? cssv('--malachite') : ratio >= 0 ? cssv('--mute') : cssv('--cinnabar')).attr('opacity', 0.85);
    const lt = `${x2(ratio)}${narrow() ? '' : ' · 回报率' + roe.toFixed(1) + '%'}`;
    if (ratio > 6) svg.append('text').attr('class', 'lab b').attr('x', x(6) - 6).attr('y', yy + 12).attr('text-anchor', 'end').style('fill', '#fff').text(lt + ' →');
    else svg.append('text').attr('class', 'lab dim hp').attr('x', Math.max(x(ratio), x(0)) + 6).attr('y', yy + 12).text(lt);
  });
}
function calc() {
  const roe = +$('cRoe').value / 100, pb = +$('cPb').value, pay = +$('cPay').value / 100;
  $('vRoe').textContent = (roe * 100).toFixed(0) + '%'; $('vPb').textContent = pb.toFixed(1) + '倍'; $('vPay').textContent = (pay * 100).toFixed(0) + '%';
  const ret = p => p * roe / pb + (1 - p) * roe;
  const dy = pay * roe / pb, g = (1 - pay) * roe, r = ret(pay), d10 = 0.1 * roe * (1 / pb - 1);
  const verdict = pb < 0.98 ? `市净率低于1：分出去的1元，股东拿到的是1元现金；留下的1元，在市场上只值${pb.toFixed(1)}元。<b>多分红，股东的回报更高</b>；回购注销更好，等于用${pb.toFixed(1)}元买回1元净资产。` :
    pb > 1.02 ? `市净率高于1：留下的1元在市场上值${pb.toFixed(1)}元，<b>只要回报率保持得住，少分红、多留存，股东的回报更高</b>。可是第三章说过，回报率多半保持不住。` :
      `市净率等于1：分不分红，回报都一样，都是回报率本身。`;
  $('calcOut').innerHTML = `<div class="row ${r > 0.1 ? 'win' : ''}"><span>股东的年回报</span><b>${pct1(r * 100)}</b></div><div class="row"><span>其中股息率</span><b>${pct1(dy * 100)}</b></div><div class="row"><span>其中留存带来的增长</span><b>${pct1(g * 100)}</b></div>` +
    `<div class="row"><span>每多分10%的利润，回报变化</span><b>${sgnp(d10 * 100, 2)}</b></div><p>${verdict}</p><p>这也是为什么监管要求长期破净的公司拿出估值提升计划：对它们来说，分红和回购是最直接的“提升”。</p>`;
  const { svg, w, h } = svgIn($('pCalc'), 160, '分红率与股东回报');
  const m = { l: 36, r: 10, t: 10, b: 22 };
  const ps = d3.range(0, 1.001, 0.05), vals = ps.map(ret);
  const x = d3.scaleLinear([0, 1], [m.l, w - m.r]), y = d3.scaleLinear([Math.min(0, d3.min(vals)), Math.max(0.05, d3.max(vals) * 1.15)], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(Math.round(v * 100) + '%'); }
  for (const v of [0, 0.5, 1]) svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - 4).attr('text-anchor', v === 0 ? 'start' : v === 1 ? 'end' : 'middle').text(`分红率${v * 100}%`);
  svg.append('path').attr('d', d3.line().x((_, i) => x(ps[i])).y(v => y(v))(vals)).attr('fill', 'none').attr('stroke', cssv('--c1')).attr('stroke-width', 2.4);
  svg.append('circle').attr('cx', x(pay)).attr('cy', y(r)).attr('r', 5).attr('fill', cssv('--c1')).attr('stroke', cssv('--panel')).attr('stroke-width', 2);
}

// ================================================================ 第五章 · 分母
const PE = BL.pe;
function drawPe() {
  const D = PE.dec.map(r => asObj(PE.decCols, r));
  const Hh = narrow() ? 240 : 270;
  const { svg, w, h } = svgIn($('pPe'), Hh, '市盈率十档与下一年的利润');
  const m = { l: 36, r: 40, t: 14, b: 40 };
  const x = d3.scaleBand(D.map((_, i) => String(i)), [m.l, w - m.r]).padding(0.22);
  const y = d3.scaleLinear([30, 60], [h - m.b, m.t]), y2 = d3.scaleLinear([-10, 15], [h - m.b, m.t]);
  for (const v of [30, 40, 50, 60]) { svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); }
  for (const v of [-10, 0, 10]) svg.append('text').attr('class', 'tick').attr('x', w - m.r + 6).attr('y', y2(v) + 4).text((v > 0 ? '+' : '') + v + '%');
  svg.append('line').attr('class', 'zero').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y2(0)).attr('y2', y2(0)).attr('stroke-dasharray', '2 3');
  D.forEach((d, i) => {
    const xx = x(String(i)), bw = x.bandwidth();
    svg.append('path').attr('d', colPath(xx, y(30), bw, y(30) - y(d.down))).attr('fill', cssv('--kpe')).attr('opacity', 0.35 + (10 - i) / 20);
    svg.append('text').attr('class', 'lab hp').style('font-size', '11px').attr('x', xx + bw / 2).attr('y', y(d.down) - 4).attr('text-anchor', 'middle').text(Math.round(d.down) + '%');
    svg.append('circle').attr('cx', xx + bw / 2).attr('cy', y2(d.gMed)).attr('r', 4).attr('fill', cssv('--fg'));
    svg.append('text').attr('class', 'tick').attr('x', xx + bw / 2).attr('y', h - m.b + 14).attr('text-anchor', 'middle').text(narrow() ? i + 1 : `第${i + 1}档`);
    svg.append('text').attr('class', 'tick').attr('x', xx + bw / 2).attr('y', h - m.b + 28).attr('text-anchor', 'middle').style('font-size', narrow() ? '10px' : null).text(narrow() ? (d.pe < 10 ? x1(d.pe) : Math.round(d.pe)) : `${d.pe < 100 ? x1(d.pe) : Math.round(d.pe)}倍`);
  });
  svg.append('path').attr('d', d3.line().x((_, i) => x(String(i)) + x.bandwidth() / 2).y(d => y2(d.gMed))(D)).attr('fill', 'none').attr('stroke', cssv('--fg')).attr('stroke-width', 1.4);
  nearest(svg, D, d => x(String(D.indexOf(d))) + x.bandwidth() / 2, d => y(d.down), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    d => `<div class="t">市盈率第${D.indexOf(d) + 1}档（中位${x1(d.pe)}倍）</div>` + rows(['下一年利润下滑的比例', pct0(d.down)], ['下一年利润变化的中位数', sgnp(d.gMed, 0)], ['此后一年超额：平均', sgn(d.ex12) + ' 个百分点'], ['此后一年超额：中位数', sgn(d.ex12med) + ' 个百分点'], ['此后三年超额：平均', sgn(d.ex36) + ' 个百分点'], ['样本', cnt(d.n)]));
  const a = D[0], b = D[D.length - 1], L = PE.loss;
  $('tFm1').innerHTML = `市盈率最低的一成（中位数${x1(a.pe)}倍），第二年有<b>${pct0(a.down)}</b>利润下滑，中位数${sgnp(a.gMed, 0)}；最高的一成（${Math.round(b.pe)}倍），下滑的只有${pct0(b.down)}，中位数${sgnp(b.gMed, 0)}。<b>低市盈率在很大程度上是市场在给即将下滑的利润定价</b>：此后一年，最便宜的一成平均少赚${Math.abs(a.ex12).toFixed(1)}个百分点。拉长到三年，它反而多赚${sgn(a.ex36)}个百分点，最贵的一成少赚${Math.abs(b.ex36).toFixed(1)}个百分点：利润掉完之后，便宜才开始起作用。`;
  $('sPe').innerHTML = `亏损的公司没有市盈率：它们第二年有${pct0(L[0])}扭亏，此后一年平均超额${sgn(L[1])}个百分点，中位数却是${sgn(L[2])}，少数暴涨的拉高了平均。`;
}
function drawPe5() {
  const A = PE.pe5.pe, B = PE.pe5.pe5;
  const Hh = narrow() ? 200 : 220;
  const { svg, w, h } = svgIn($('pPe5'), Hh, '两种市盈率十档的超额');
  const m = { l: 36, r: 10, t: 12, b: 24 };
  const x = d3.scaleLinear([0, 9], [m.l + 10, w - m.r - 10]), ext = Math.max(4, d3.max(A.concat(B).map(Math.abs)) * 1.15);
  const y = d3.scaleLinear([-ext, ext], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text((v > 0 ? '+' : '') + v); }
  for (let i = 0; i < 10; i++) svg.append('text').attr('class', 'tick').attr('x', x(i)).attr('y', h - 6).attr('text-anchor', 'middle').text(i === 0 ? '最便宜' : i === 9 ? '最贵' : i + 1);
  for (const [arr, c, wd] of [[A, '--mute', 1.8], [B, '--kpe', 2.6]]) {
    svg.append('path').attr('d', d3.line().x((_, i) => x(i)).y(v => y(v))(arr)).attr('fill', 'none').attr('stroke', cssv(c)).attr('stroke-width', wd);
    arr.forEach((v, i) => svg.append('circle').attr('cx', x(i)).attr('cy', y(v)).attr('r', 3).attr('fill', cssv(c)));
  }
  nearest(svg, d3.range(10), i => x(i), i => y(B[i]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, i => `<div class="t">第${i + 1}档</div>` + rows(['静态市盈率', sgn(A[i]) + ' 个百分点', cssv('--mute')], ['五年平均利润的市盈率', sgn(B[i]) + ' 个百分点', cssv('--kpe')]));
  $('sPe5').innerHTML = `把分母换成五年平均利润，周期顶点的“假便宜”被抹平了一部分：最便宜一档从${sgn(A[0])}变成${sgn(B[0])}，最贵一档从${sgn(A[9])}变成${sgn(B[9])}个百分点，两头拉开得更清楚。差别不大，但方向说明了问题：<b>该看的是正常年份能赚多少，不是去年赚了多少</b>。`;
}

// ================================================================ 第六章 · 股息
const DV = BL.div;
function drawDiv() {
  const ann = (Math.pow(DV.tot / DV.price, 1 / DV.years) - 1) * 100;
  $('divTiles').innerHTML = [[xm(DV.tot), `全部A股（等权）含分红，2013年5月起`], [xm(DV.price), '不含分红'], [`+${ann.toFixed(1)}`, '分红每年贡献的百分点'], [`${x2(H.dy[LAST])}%`, '今天市值加权的股息率'], [pct0(H.paid[LAST]), '近12个月分过红的公司']]
    .map(([v, k]) => `<div class="tile"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  const Q36 = DV.q36, Q12 = DV.q12, labels = ['没分红', '最低一档', '二', '三', '四', '最高一档'];
  const Hh = narrow() ? 220 : 240;
  const { svg, w, h } = svgIn($('pDy'), Hh, '股息率五档此后三年的超额');
  const m = { l: 36, r: 8, t: 16, b: 26 };
  const x = d3.scaleBand(labels, [m.l, w - m.r]).padding(0.25), ext = Math.max(8, d3.max(Q36.map(Math.abs)) * 1.2), y = d3.scaleLinear([-ext, ext], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text((v > 0 ? '+' : '') + v); }
  labels.forEach((lb, i) => {
    const v = Q36[i], xx = x(lb), bw = x.bandwidth();
    svg.append('path').attr('d', colPath(xx, y(0), bw, y(0) - y(v))).attr('fill', i === 0 ? cssv('--mute') : cssv('--kdy')).attr('opacity', i === 0 ? 0.8 : 0.4 + i / 10);
    svg.append('text').attr('class', 'lab hp b').style('font-size', '12px').attr('x', xx + bw / 2).attr('y', v >= 0 ? y(v) - 4 : y(v) + 13).attr('text-anchor', 'middle').text(sgn(v));
    svg.append('text').attr('class', 'tick').attr('x', xx + bw / 2).attr('y', h - 8).attr('text-anchor', 'middle').text(narrow() && i > 0 && i < 5 ? lb : lb);
  });
  nearest(svg, labels, lb => x(lb) + x.bandwidth() / 2, lb => y(Q36[labels.indexOf(lb)]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, lb => { const i = labels.indexOf(lb); return `<div class="t">${lb}</div>` + rows(['此后三年超额', sgn(Q36[i]) + ' 个百分点'], ['此后一年超额', sgn(Q12[i]) + ' 个百分点']); });
  $('sDy').innerHTML = `从不分红到股息率最高的一档，三年超额从${sgn(Q36[0])}一路升到${sgn(Q36[5])}个百分点，一档比一档高。第八章会看到，股息率在三年的尺度上几乎每个月都“说对”。`;
  $('tGx1').innerHTML = `2013年5月以来，全部A股（每家一样多钱）含分红变成${xm(DV.tot)}，不算分红是${xm(DV.price)}：分红每年贡献约${ann.toFixed(1)}个百分点。${tLast}末，按市值加权的股息率是${x2(H.dy[LAST])}%，中位数只有${x2(H.mdy[LAST])}%；${pct0(H.paid[LAST])}的公司近12个月分过红。`;
  // 陷阱
  const T = DV.trap, keys = [['fell', '跌出来的'], ['paid', '分出来的']];
  const r2 = svgIn($('pTrap'), 170, '高股息的两种来历');
  const lw = narrow() ? 64 : 96, xs = d3.scaleLinear([-10, 12], [lw, r2.w - (narrow() ? 96 : 150)]);
  [-10, 0, 10].forEach(v => { r2.svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', xs(v)).attr('x2', xs(v)).attr('y1', 0).attr('y2', 150); r2.svg.append('text').attr('class', 'tick').attr('x', xs(v)).attr('y', 164).attr('text-anchor', 'middle').text((v > 0 ? '+' : '') + v); });
  keys.forEach(([k, lb], i) => {
    const d = T[k], y0 = 8 + i * 72;
    r2.svg.append('text').attr('class', 'lab b').attr('x', lw - 8).attr('y', y0 + 24).attr('text-anchor', 'end').text(lb);
    r2.svg.append('text').attr('class', 'lab dim').attr('x', lw - 8).attr('y', y0 + 40).attr('text-anchor', 'end').style('font-size', '11px').text(cnt(d[0]) + '次');
    [[d[1], d[2], '一年'], [d[3], d[4], '三年']].forEach(([v, win, tl], kk) => {
      const yy = y0 + kk * 26;
      r2.svg.append('path').attr('d', barPath(xs(0), yy + 6, xs(v) - xs(0), 16)).attr('fill', v >= 0 ? cssv('--malachite') : cssv('--cinnabar')).attr('opacity', 0.85);
      r2.svg.append('text').attr('class', 'lab dim').attr('x', Math.max(xs(v), xs(0)) + 6).attr('y', yy + 19).text(narrow() ? `${tl} ${sgn(v)}` : `${tl} ${sgn(v)}，${pct0(win)}跑赢`);
    });
  });
  $('sTrap').innerHTML = `股价跌了三成以上才变成的高股息，此后三年平均${sgn(T.fell[3])}个百分点，跟全部A股差不多；其余的高股息${sgn(T.paid[3])}个百分点。一年的尺度上两种都略输（${sgn(T.fell[1])}、${sgn(T.paid[1])}），高股息要拿得住。<b>股息率是分子除以分母：先看它高，是因为分得多，还是因为跌得多。</b>`;
  // 时间序列
  lineChart($('pDyTs'), narrow() ? 220 : 250, '全市场的股息率', [{ v: H.dy, c: '--kdy', w: 2.4 }, { v: H.mdy, c: '--fg-3', w: 1.6 }, { v: H.paid, c: '--c4', w: 1.4, y2: true }],
    { min: 0, fmt: v => v + '%', y2: true, y2c: '--c4', y2fmt: v => v + '%', y2min: 0, y2max: 100, t0: 12,
      hover: t => `<div class="t">${ym(t)}末</div>` + rows(['市值加权', x2(H.dy[t]) + '%', cssv('--kdy')], ['中位数', x2(H.mdy[t]) + '%', cssv('--fg-3')], ['分过红的比例', pct0(H.paid[t]), cssv('--c4')]) });
}

// ================================================================ 第七章 · 换手
const TU = BL.turn;
let turnH = 0;
function drawTurn() {
  const D = TU.dec.map(r => asObj(TU.cols, r)), key = turnH ? 'ex36' : 'ex12';
  const Hh = narrow() ? 280 : 300;
  const { svg, w, h } = svgIn($('pTurn'), Hh, '换手率十档');
  const m = { l: 36, r: 8, t: 18, b: 62 };
  const x = d3.scaleBand(D.map((_, i) => String(i)), [m.l, w - m.r]).padding(0.22), ext = Math.max(6, d3.max(D.map(d => Math.abs(d[key]))) * 1.2);
  const y = d3.scaleLinear([-ext, ext * 0.6], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text((v > 0 ? '+' : '') + v); }
  D.forEach((d, i) => {
    const xx = x(String(i)), bw = x.bandwidth(), v = d[key];
    svg.append('path').attr('d', colPath(xx, y(0), bw, y(0) - y(v))).attr('fill', v >= 0 ? cssv('--malachite') : cssv('--cinnabar')).attr('opacity', 0.85);
    svg.append('text').attr('class', 'lab hp').style('font-size', '11px').attr('x', xx + bw / 2).attr('y', v >= 0 ? y(v) - 4 : y(v) + 12).attr('text-anchor', 'middle').text(sgn(v));
    svg.append('text').attr('class', 'tick').attr('x', xx + bw / 2).attr('y', h - m.b + 14).attr('text-anchor', 'middle').style('fill', cssv('--kturn')).style('font-size', narrow() ? '10px' : null).text(narrow() ? d.hold : `${d.hold}天`);
    svg.append('text').attr('class', 'tick').attr('x', xx + bw / 2).attr('y', h - m.b + 28).attr('text-anchor', 'middle').style('fill', cssv('--kpb')).style('font-size', narrow() ? '10px' : null).text(x2(d.pb));
    svg.append('text').attr('class', 'tick').attr('x', xx + bw / 2).attr('y', h - m.b + 42).attr('text-anchor', 'middle').style('fill', cssv('--kpe')).style('font-size', narrow() ? '10px' : null).text(Math.round(d.pe));
  });
  svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', h - m.b + 14).attr('text-anchor', 'end').style('fill', cssv('--kturn')).text(narrow() ? '天' : '持有');
  svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', h - m.b + 28).attr('text-anchor', 'end').style('fill', cssv('--kpb')).text(narrow() ? 'PB' : '市净率');
  svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', h - m.b + 42).attr('text-anchor', 'end').style('fill', cssv('--kpe')).text(narrow() ? 'PE' : '市盈率');
  svg.append('text').attr('class', 'tick').attr('x', m.l).attr('y', h - 4).text('← 最冷清');
  svg.append('text').attr('class', 'tick').attr('x', w - m.r).attr('y', h - 4).attr('text-anchor', 'end').text('最热闹 →');
  nearest(svg, D, d => x(String(D.indexOf(d))) + x.bandwidth() / 2, d => y(d[key]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    d => `<div class="t">换手率第${D.indexOf(d) + 1}档</div>` + rows(['平均持有', d.hold + ' 个交易日'], ['市净率中位数', x2(d.pb) + ' 倍'], ['市盈率中位数', Math.round(d.pe) + ' 倍'], ['市值中位数', fmtYi(d.cap)], ['此后一年超额', sgn(d.ex12) + ' 个百分点'], ['此后三年超额', sgn(d.ex36) + ' 个百分点']));
  const a = D[0], b = D[9];
  $('tHs1').innerHTML = `把每个月的全部A股按换手率分成十档：最冷清的一档平均要拿<b>${a.hold}</b>个交易日才换一手，最热闹的一档只拿<b>${b.hold}</b>天。最热闹的一档市净率中位数${x2(b.pb)}倍、市盈率${Math.round(b.pe)}倍，分别是最冷清一档（${x2(a.pb)}倍、${Math.round(a.pe)}倍）的${(b.pb / a.pb).toFixed(1)}倍和${(b.pe / a.pe).toFixed(1)}倍；此后一年平均少赚<b>${Math.abs(b.ex12).toFixed(1)}</b>个百分点，三年少赚${Math.abs(b.ex36).toFixed(1)}个百分点。<b>热度本身就是被定价的，而且常常定价过高。</b>`;
  const SZ = TU.size, gaps = SZ.map(([c, hh]) => c - hh);
  $('sTurn').innerHTML = `超额从第三档起几乎一路往下走。冷门股里大公司多（最冷清一档的市值中位数${fmtYi(a.cap)}，最热闹一档${fmtYi(b.cap)}），可是把公司按市值分成五档再比，每一档里最热闹的一成都比最冷清的一成少赚<b>${d3.min(gaps).toFixed(0)}–${d3.max(gaps).toFixed(0)}</b>个百分点（一年）：换手率说的是人，不是公司的大小。`;
  // 全市场
  const r = lineChart($('pTurnTs'), narrow() ? 220 : 250, '全市场年化换手', [{ v: H.turn, c: '--kturn', w: 2.4 }],
    { min: 0, fmt: v => v + '遍', hover: t => `<div class="t">${ym(t)}末</div>` + rows(['一年换手', x1(H.turn[t]) + ' 遍'], ['此后一年全部A股（等权）', num(H.f12[t]) ? sgnp(H.f12[t]) : '还没到一年']) });
  const order = d3.range(NW).sort((p, q) => H.turn[q] - H.turn[p]);
  const top = order[0], recent = order.find(t => MON[t] >= '2025');
  for (const t of [top, recent]) if (t != null) { r.svg.append('circle').attr('cx', r.x(t)).attr('cy', r.y(H.turn[t])).attr('r', 3.5).attr('fill', cssv('--kturn')); r.svg.append('text').attr('class', 'lab hp b').attr('x', r.x(t)).attr('y', r.y(H.turn[t]) - 8).attr('text-anchor', t > LAST * 0.8 ? 'end' : 'middle').text(`${ym(t)} ${x1(H.turn[t])}遍`); }
  const med = d3.median(H.turn);
  const hot = d3.range(NW).filter(t => H.turn[t] >= 4.5 && num(H.f12[t]));
  $('sTurnTs').innerHTML = `2013年5月以来的中位数是一年换手${x1(med)}遍。最高的${ym(top)}是${x1(H.turn[top])}遍，此后一年全部A股（等权）${sgnp(H.f12[top])}；${ym(recent)}又到了${x1(H.turn[recent])}遍，是2015年以后的最高。${hot.length ? `一年换手4.5遍以上、已经有一年后结果的${hot.length}个月里，此后一年的等权回报从${sgnp(d3.min(hot, t => H.f12[t]))}到${sgnp(d3.max(hot, t => H.f12[t]))}不等：` : ''}全市场的热度不能用来择时，只能提醒你此刻的价格里有多少是情绪。${tLast}末，一年换手${x1(H.turn[LAST])}遍。`;
}

// ================================================================ 第八章 · 赛马
const RC = BL.race;
const RCOL = { ep: '--kpe', bp: '--kpb', roe: '--kroe', roe5: '--kroe', dy: '--kdy', turn: '--kturn', res: '--fg' };
const SHORT = { ep: '市盈率↓', bp: '市净率↓', roe: '回报率', roe5: '五年回报率', dy: '股息率', turn: '换手率↓', res: '相对便宜' };
let raceH = 1;  // 下标：0 一个月，1 一年，2 三年
const raceShow = new Set(['bp', 'roe', 'dy', 'turn']);
function raceSum(key, h) {
  const ic = RC.ic[key + h].filter(num), sp = RC.spr[key + h].filter(num);
  return { ic: d3.mean(ic), pos: ic.filter(v => v > 0).length / ic.length * 100, sp: d3.mean(sp), n: ic.length };
}
function drawRace() {
  const h = RC.h[raceH], S = RC.keys.map(k => ({ k, name: RC.names[RC.keys.indexOf(k)], ...raceSum(k, h) }));
  const rowH = 34, Hh = S.length * rowH + 26;
  const { svg, w, h: hh } = svgIn($('pRace'), Hh, '七个指标的预告力');
  const lw = narrow() ? 76 : 150, rw = narrow() ? 44 : 120;
  const x = d3.scaleLinear([-0.05, 0.22], [lw, w - rw]);
  for (const v of [0, 0.05, 0.1, 0.15, 0.2]) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', 0).attr('y2', hh - 18); svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', hh - 4).attr('text-anchor', 'middle').text(v.toFixed(2)); }
  S.forEach((d, i) => {
    const yy = 4 + i * rowH;
    svg.append('text').attr('class', 'lab b').attr('x', lw - 8).attr('y', yy + 15).attr('text-anchor', 'end').style('fill', cssv(RCOL[d.k])).text(narrow() ? SHORT[d.k] : d.name);
    svg.append('path').attr('d', barPath(x(0), yy + 5, x(d.ic) - x(0), 15)).attr('fill', cssv(RCOL[d.k])).attr('opacity', d.k === 'roe5' ? 0.5 : 0.85);
    svg.append('text').attr('class', 'lab').attr('x', Math.max(x(d.ic), x(0)) + 6).attr('y', yy + 17).text(`${d.ic >= 0 ? '+' : '−'}${Math.abs(d.ic).toFixed(3)}${narrow() ? '' : '（' + pct0(d.pos) + '）'}`);
    svg.append('text').attr('class', 'lab b').attr('x', w - 4).attr('y', yy + 17).attr('text-anchor', 'end').style('fill', d.sp >= 0 ? cssv('--malachite') : cssv('--cinnabar')).text(`${sgn(d.sp)}${narrow() ? '' : ' 个百分点'}`);
  });
  nearest(svg, S, d => Math.max(x(d.ic), x(0)), d => 4 + S.indexOf(d) * rowH + 12, { l: lw, r: w - 4, t: 0, b: hh - 18 },
    d => `<div class="t">${d.name}</div>` + rows(['持有', ['一个月', '一年', '三年'][raceH]], ['平均秩相关', (d.ic >= 0 ? '+' : '−') + Math.abs(d.ic).toFixed(3)], ['相关为正的月份', pct0(d.pos)], ['最好一成减最差一成', sgn(d.sp) + ' 个百分点'], ['月份数', d.n]));
  const best = S.slice().sort((a, b) => b.ic - a.ic), roe = S.find(d => d.k === 'roe'), dy = S.find(d => d.k === 'dy'), tu = S.find(d => d.k === 'turn');
  const hn = ['一个月', '一年', '三年'][raceH];
  $('sRace').innerHTML = `持有${hn}：预告力最强的是${best.slice(0, 3).map(d => d.name).join('、')}。净资产收益率的平均相关只有${roe.ic >= 0 ? '+' : '−'}${Math.abs(roe.ic).toFixed(3)}，相关为正的月份只占${pct0(roe.pos)}，跟抛硬币差不多。${raceH === 2 ? `股息率在${pct0(dy.pos)}的月份里说对了方向，换手率${pct0(tu.pos)}。` : ''}`;
  const s12 = Object.fromEntries(RC.keys.map(k => [k, raceSum(k, 12)])), s36 = Object.fromEntries(RC.keys.map(k => [k, raceSum(k, 36)])), s1 = Object.fromEntries(RC.keys.map(k => [k, raceSum(k, 1)]));
  $('tSm1').innerHTML = `结果很整齐：<b>描述生意的数（净资产收益率、五年平均回报率）几乎没有预告力</b>，一年的平均相关是${s12.roe.ic.toFixed(3)}和${s12.roe5.ic.toFixed(3)}；<b>描述价格的数（市净率、市盈率、股息率）和描述人群的数（换手率）都有</b>，而且时间越长越清楚：三年的尺度上，股息率${pct0(s36.dy.pos)}的月份、换手率${pct0(s36.turn.pos)}的月份、市净率${pct0(s36.bp.pos)}的月份都说对了方向。一个月的尺度上，换手率最靠得住（${pct0(s1.turn.pos)}的月份）。<b>好生意早就写在价格里了；能赚的，是价格写错的那一部分。</b>`;
}
function drawRaceY() {
  const h = RC.h[raceH];
  const yrs = d3.range(2014, +MON[LAST - h].slice(0, 4) + 1);
  const series = RC.keys.filter(k => raceShow.has(k)).map(k => ({ k, v: yrs.map(y => { const a = d3.range(NW).filter(t => MON[t].startsWith(String(y))).map(t => RC.ic[k + h][t]).filter(num); return a.length ? d3.mean(a) : NaN; }) }));
  const Hh = narrow() ? 240 : 270;
  const { svg, w, h: hh } = svgIn($('pRaceY'), Hh, '逐年的预告力');
  const m = { l: 40, r: 10, t: 12, b: 24 };
  const x = d3.scaleLinear([yrs[0], yrs[yrs.length - 1]], [m.l + 8, w - m.r - 8]);
  const all = series.flatMap(s => s.v).filter(num), ext = Math.max(0.2, d3.max(all.map(Math.abs)) * 1.1);
  const y = d3.scaleLinear([-ext, ext], [hh - m.b, m.t]);
  for (const v of y.ticks(5)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v.toFixed(1)); }
  yrs.forEach(yr => { if (!narrow() || yr % 2 === 0) svg.append('text').attr('class', 'tick').attr('x', x(yr)).attr('y', hh - 6).attr('text-anchor', 'middle').text(yr); });
  for (const s of series) {
    svg.append('path').attr('d', d3.line().defined(num).x((_, i) => x(yrs[i])).y(v => y(v))(s.v)).attr('fill', 'none').attr('stroke', cssv(RCOL[s.k])).attr('stroke-width', 2).attr('stroke-dasharray', s.k === 'roe5' ? '5 3' : null);
    s.v.forEach((v, i) => { if (num(v)) svg.append('circle').attr('cx', x(yrs[i])).attr('cy', y(v)).attr('r', 3).attr('fill', cssv(RCOL[s.k])); });
  }
  nearest(svg, yrs, yr => x(yr), yr => y(0), { l: m.l, r: w - m.r, t: m.t, b: hh - m.b }, yr => `<div class="t">${yr}年各月起点（持有${['一个月', '一年', '三年'][raceH]}）</div>` + rows(...series.map(s => [RC.names[RC.keys.indexOf(s.k)], num(s.v[yrs.indexOf(yr)]) ? s.v[yrs.indexOf(yr)].toFixed(3) : '—', cssv(RCOL[s.k])])));
  const negs = series.map(s => [RC.names[RC.keys.indexOf(s.k)], yrs.filter((y, i) => num(s.v[i]) && s.v[i] < 0)]);
  $('sRaceY').innerHTML = `横轴是起点年份。` + negs.map(([nm, ys]) => ys.length ? `${nm}在${ys.join('、')}年是负的` : `${nm}没有一年是负的`).join('；') + `。<b>规律在长期成立，在某一年里可能失效</b>，这也是它们没有被套利掉的原因：能扛住失效那几年的人不多。`;
}
function initRace() {
  seg($('segRace'), ['一个月', '一年', '三年'], raceH, i => { raceH = i; drawRace(); drawRaceY(); });
  $('raceChips').innerHTML = RC.keys.map((k, i) => `<button class="chip" data-k="${k}" aria-pressed="${raceShow.has(k)}"><i style="display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:6px;vertical-align:3px;background:var(${RCOL[k]})"></i>${RC.names[i]}</button>`).join('');
  $('raceChips').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.k; if (raceShow.has(k)) { if (raceShow.size > 1) raceShow.delete(k); } else raceShow.add(k); b.setAttribute('aria-pressed', raceShow.has(k)); drawRaceY(); });
}

// ================================================================ 第九章 · 解剖（读“看数”的逐月数据）
let KI = null, ST = null, rFrom = 0, rTo = LAST;
const QUICK = [['600519', '贵州茅台'], ['601398', '工商银行'], ['000002', '万科A'], ['300750', '宁德时代'], ['601088', '中国神华'], ['000651', '格力电器'], ['300059', '东方财富']];
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
const pending = {};
window.AGU_KS = { s(code, z) { if (pending[code]) { pending[code](z); delete pending[code]; } }, m() {} };
async function loadIdx() {
  if (KI) return KI;
  await loadScript('assets/ks/index.js');
  KI = window.AGU_KS_IDX; return KI;
}
async function loadStock(code) {
  const idx = await loadIdx();
  const c = idx.co.find(x => x[0] === code); if (!c) throw new Error('没有这只股票');
  const z = await new Promise((res, rej) => { pending[code] = res; loadScript(`assets/ks/s/${code}.js`).catch(rej); });
  const buf = await inflate(z);
  const a = c[3], b = c[4], n = b - a + 1; let off = 0; const V = {};
  const dqq = q => q === -32768 ? NaN : q === 0 ? 0 : Math.sign(q) * Math.pow(10, (Math.abs(q) - 1) / 3200 - 4);
  for (const [key, kind, sc] of idx.vf) {
    const arr = new Float64Array(n);
    for (let i = 0; i < n; i++) { let q = buf[off + i] | (buf[off + n + i] << 8); if (q >= 32768) q -= 65536; arr[i] = q === -32768 ? NaN : kind === 'g' ? Math.pow(10, q / 2000) : kind === 'l' ? q / sc : dqq(q); }
    V[key] = arr; off += 2 * n;
  }
  off += idx.pf.length * n + 2 * idx.ny;
  const adj = new Float32Array(buf.slice(off, off + 4 * n).buffer);
  // 股息：复权因子的跳动（与 tools/make_biaoli.py 相同）
  const div = new Float64Array(n).fill(NaN), dy = new Float64Array(n).fill(NaN);
  const sh = i => V.cap[i] / V.px[i];   // 总股本
  for (let i = 1; i < n; i++) {
    const r = (adj[i] / V.px[i]) / (adj[i - 1] / V.px[i - 1]);
    if (!isFinite(r)) continue;
    let d = r < 1.15 ? 1 - 1 / r : Math.min(0.1, Math.max(0, 1 - Math.floor(r * 10 + 1e-6) / 10 / r));
    const sj = Math.max(sh(i) / sh(i - 1) || 0, i + 1 < n ? sh(i + 1) / sh(i) || 0 : 0);   // 股本的变动有时晚一个月
    if (r >= 1.04 && sj >= 1.04) d = Math.min(0.1, Math.max(0, 1 - Math.min(Math.round(sj * 100) / 100, r) / r));   // 送转或配股
    if (Math.abs(d) < 0.0015 || d < 0) d = 0;
    div[i] = d;
  }
  for (let i = 11; i < n; i++) { let s = 0, k = 0; for (let j = i - 11; j <= i; j++) if (isFinite(div[j])) { s += div[j]; k++; } if (k >= 9) dy[i] = s * 100; }
  const G = t => t - a;   // 全局月份 → 这只股票的下标
  return { code, name: c[1], sec: c[7], a, b, n, V, adj, div, dy, G };
}
function jumpStock(code) {
  location.hash = 's=' + code;
  document.getElementById('jiepou').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
async function showStock(code, f, t) {
  $('stockHead').innerHTML = '<p>正在读取……</p>';
  try { ST = await loadStock(code); }
  catch (e) { $('stockHead').innerHTML = `<p>读不到这只股票（${esc(code)}）。离线打开时，需要离线包里的 assets/ks 文件夹。</p>`; return; }
  rFrom = Math.max(ST.a, f != null ? f : ST.a); rTo = Math.min(ST.b, t != null ? t : ST.b);
  if (rTo <= rFrom) { rFrom = ST.a; rTo = ST.b; }
  const opts = d3.range(ST.a, ST.b + 1).map(t2 => `<option value="${t2}">${ym(t2)}</option>`).join('');
  $('rFrom').innerHTML = opts; $('rTo').innerHTML = opts; $('rFrom').value = rFrom; $('rTo').value = rTo;
  $('stockQ').value = '';
  drawStock();
}
function decompose(s, t0, t1) {
  const i0 = s.G(t0), i1 = s.G(t1);
  const tr = s.adj[i1] / s.adj[i0];
  let dv = 1; for (let i = i0 + 1; i <= i1; i++) if (isFinite(s.div[i])) dv *= 1 + s.div[i];
  const price = tr / dv;
  const pe0 = s.V.pe[i0], pe1 = s.V.pe[i1], pb0 = s.V.pb[i0], pb1 = s.V.pb[i1];
  const okPe = pe0 > 0 && pe1 > 0, okPb = pb0 > 0 && pb1 > 0;
  return { tr, dv, price, yrs: (t1 - t0) / 12, pe: okPe ? { val: pe1 / pe0, base: price / (pe1 / pe0), v0: pe0, v1: pe1 } : null, pb: okPb ? { val: pb1 / pb0, base: price / (pb1 / pb0), v0: pb0, v1: pb1 } : null };
}
function drawDecomp(el, D, which) {
  const part = D[which];
  if (!part) { el.innerHTML = `<p class="sub">${which === 'pe' ? '这段时间的起点或终点是亏损的，没有市盈率，拆不开。换个区间，或者看按市净率拆。' : '起点或终点的净资产为负，拆不开。'}</p>`; return; }
  const items = [[which === 'pe' ? '每股利润' : '每股净资产', part.base, '--kroe'], [which === 'pe' ? '市盈率' : '市净率', part.val, which === 'pe' ? '--kpe' : '--kpb'], ['分红', D.dv, '--kdy'], ['合计', D.tr, '--fg']];
  const rowH = 30, Hh = items.length * rowH + 22;
  const { svg, w, h } = svgIn(el, Hh, '回报拆解');
  const lw = 76, vals = items.map(d => d[1]);
  const lo = Math.min(0.5, d3.min(vals) * 0.9), hi = Math.max(2, d3.max(vals) * 1.1);
  const x = d3.scaleLog([lo, hi], [lw, w - 56]).clamp(true);
  const tks = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].filter(v => v >= lo && v <= hi);
  for (const v of tks) { svg.append('line').attr('class', v === 1 ? 'zero' : 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', 0).attr('y2', h - 18); svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - 4).attr('text-anchor', 'middle').text('×' + v); }
  items.forEach(([lb, v, c], i) => {
    const yy = 4 + i * rowH;
    svg.append('text').attr('class', 'lab' + (i === 3 ? ' b' : '')).attr('x', lw - 8).attr('y', yy + 15).attr('text-anchor', 'end').text(lb);
    svg.append('path').attr('d', barPath(x(1), yy + 5, x(v) - x(1), 15)).attr('fill', cssv(c)).attr('opacity', i === 3 ? 0.9 : 0.75);
    svg.append('text').attr('class', 'lab b').attr('x', Math.max(x(v), x(1)) + 6).attr('y', yy + 17).text(xm(v));
  });
}
function drawStock() {
  if (!ST) return;
  const s = ST, D = decompose(s, rFrom, rTo);
  const last = s.G(s.b), ann = v => (Math.pow(v, 1 / Math.max(D.yrs, 1 / 12)) - 1) * 100;
  $('stockHead').innerHTML = `<h4>${esc(s.name)}<small>${s.code} · ${secName(s.sec)} · ${ym(s.a)}–${ym(s.b)}</small></h4><p>${ym(s.b)}末：市盈率${s.V.pe[last] > 0 ? x1(s.V.pe[last]) + '倍' : '—（亏损）'}、市净率${s.V.pb[last] > 0 ? x2(s.V.pb[last]) + '倍' : '—'}、回报率${pct1(s.V.roe[last])}、股息率${num(s.dy[last]) ? s.dy[last].toFixed(2) + '%' : '—'}、一年换手${x1(s.V.turn[last] * 2.5)}遍。 <a href="kanshu.html#s=${s.code}&d=${MON[s.b]}&k=pe,pb,roe,roe5,turn,cash">在“看数”里看全部指标</a></p>`;
  drawDecomp($('pDecPe'), D, 'pe'); drawDecomp($('pDecPb'), D, 'pb');
  let say = `从${ym(rFrom)}末到${ym(rTo)}末（${D.yrs.toFixed(1)}年），含分红变成<b>${xm(D.tr)}</b>，年化${pct1(ann(D.tr))}；分红贡献${xm(D.dv)}。`;
  const P = D.pe || D.pb, which = D.pe ? '市盈率' : '市净率', base = D.pe ? '每股利润' : '每股净资产';
  if (P) {
    const parts = [['b', Math.abs(Math.log(P.base))], ['v', Math.abs(Math.log(P.val))], ['d', Math.abs(Math.log(D.dv))]].sort((p, q) => q[1] - p[1]);
    const top = parts[0][0], clear = parts[0][1] > parts[1][1] * 1.5;
    say += `按${which}拆：${base}${xm(P.base)}，${which}从${D.pe ? x1(P.v0) : x2(P.v0)}倍变成${D.pe ? x1(P.v1) : x2(P.v1)}倍（${xm(P.val)}）。` +
      (!clear ? '生意、估值和分红各占一部分。' : top === 'b' ? `<b>这段回报主要是生意给的${P.base < 1 ? '，只是生意在缩' : ''}。</b>` :
        top === 'v' ? `<b>这段回报主要是估值变化给的${P.val > 1 ? '：市场变得更愿意出价' : P.base > 1 ? '：生意在长，估值却在缩' : '：估值大幅收缩'}。</b>` : `<b>分红是这段回报里最大的一块。</b>`);
  }
  $('sDec').innerHTML = say;
  // 五个数
  const T = d3.range(s.a, s.b + 1);
  const full = (arr, f) => { const out = new Array(NW).fill(NaN); T.forEach((t, i) => out[t] = f ? f(arr[i]) : arr[i]); return out; };
  const full2 = rFrom === s.a && rTo === s.b;
  const nf = f => v => num(v) ? f(v) : '—';
  const MINI = [['市盈率', full(s.V.pe, v => v > 0 ? v : NaN), H.mpe, '--kpe', true, nf(v => x1(v) + '倍')], ['市净率', full(s.V.pb, v => v > 0 ? v : NaN), H.mpb, '--kpb', true, nf(v => x2(v) + '倍')],
    ['回报率', full(s.V.roe), H.mroe, '--kroe', false, nf(v => pct1(v))], ['股息率', full(s.dy), H.mdy, '--kdy', false, nf(v => v.toFixed(2) + '%')], ['一年换手', full(s.V.turn, v => v * 2.5), H.mturn, '--kturn', true, nf(v => x1(v) + '遍')]];
  $('mini').innerHTML = MINI.map(([nm], i) => `<div><h5>${nm}<span id="mv${i}"></span></h5><div class="plot" id="mp${i}"></div></div>`).join('');
  MINI.forEach(([nm, arr, med, c, lg, fmt], i) => {
    $('mv' + i).textContent = `${ym(s.b)}末 ${fmt(arr[s.b])}`;
    lineChart($('mp' + i), 140, nm, [{ v: arr, c, w: 2 }, { v: med, c: '--mute', w: 1.4 }], { log: lg, t0: s.a, t1: s.b, band: full2 ? null : [rFrom, rTo], fmt: v => lg ? (v >= 10 ? Math.round(v) : +v.toFixed(1)) : v, every: narrow() ? 4 : (s.b - s.a > 72 ? 3 : 1), ml: 34,
      hover: t => `<div class="t">${ym(t)}末</div>` + rows([s.name, fmt(arr[t]), cssv(c)], ['全部A股中位数', fmt(med[t]), cssv('--mute')]) });
  });
  // 相对回报率的便宜程度
  const res = new Array(NW).fill(NaN);
  T.forEach((t, i) => { const r5 = s.V.roe5[i], pb = s.V.pb[i]; if (r5 > 0 && pb > 0) res[t] = (pb / Math.exp(Q.a[t] + Q.b[t] * Math.log(Math.min(40, Math.max(2, r5)))) - 1) * 100; });
  const rr = lineChart($('pRes'), narrow() ? 200 : 220, '相对回报率的便宜程度', [{ v: res, c: '--c3', w: 2.2 }], { t0: s.a, t1: s.b, band: full2 ? null : [rFrom, rTo], fmt: v => (v > 0 ? '+' : '') + v + '%',
    hover: t => `<div class="t">${ym(t)}末</div>` + rows(['比同样回报率的公司', num(res[t]) ? (res[t] >= 0 ? '贵' : '便宜') + pct0(Math.abs(res[t])) : '—'], ['五年平均回报率', pct1(s.V.roe5[s.G(t)])], ['市净率', x2(s.V.pb[s.G(t)]) + ' 倍']) });
  const vals = res.filter(num), now = res[s.b];
  $('sRes').innerHTML = num(now) ? `${ym(s.b)}末，${esc(s.name)}的市净率比“同样五年平均回报率”的公司${now >= 0 ? '高' : '低'}<b>${pct0(Math.abs(now))}</b>；在它自己的历史里，比${pct0(pctRank(vals, now))}的月份贵${pctRank(vals, now) < 10 ? '，是它最便宜的时候之一' : pctRank(vals, now) > 90 ? '，是它最贵的时候之一' : ''}。第八章里，这个“便宜程度”在三年的尺度上有${pct0(raceSum('res', 36).pos)}的月份说对了方向。` : '五年平均回报率不为正或者净资产为负的月份，算不出来。';
  history.replaceState(null, '', `#s=${s.code}&f=${MON[rFrom]}&t=${MON[rTo]}`);
}
async function initStock() {
  $('stockChips').innerHTML = QUICK.map(([c, n]) => `<button class="chip" data-c="${c}">${n}</button>`).join('');
  $('stockChips').querySelectorAll('button').forEach(b => b.onclick = () => showStock(b.dataset.c));
  $('rFrom').onchange = () => { rFrom = +$('rFrom').value; if (rFrom >= rTo) { rTo = Math.min(ST.b, rFrom + 1); $('rTo').value = rTo; } drawStock(); };
  $('rTo').onchange = () => { rTo = +$('rTo').value; if (rTo <= rFrom) { rFrom = Math.max(ST.a, rTo - 1); $('rFrom').value = rFrom; } drawStock(); };
  const q = $('stockQ'), box = $('suggest'); let hits = [], on = 0;
  const render = () => { box.hidden = !hits.length; box.innerHTML = hits.map((c, i) => `<button class="${i === on ? 'on' : ''}" data-c="${c[0]}">${esc(c[1])}<span>${c[0]}${c[6] ? ' · 曾用名 ' + esc(c[6]) : ''}</span></button>`).join(''); box.querySelectorAll('button').forEach(b => b.onmousedown = ev => { ev.preventDefault(); box.hidden = true; showStock(b.dataset.c); }); };
  q.oninput = async () => {
    const s = q.value.trim().toLowerCase(); if (!s) { hits = []; render(); return; }
    const idx = await loadIdx();
    hits = idx.co.filter(c => c[0].startsWith(s) || c[1].toLowerCase().includes(s) || c[5].split('|').some(p => p.startsWith(s)) || (c[6] && c[6].includes(s))).slice(0, 8); on = 0; render();
  };
  q.onkeydown = ev => { if (ev.key === 'ArrowDown') { on = Math.min(hits.length - 1, on + 1); render(); ev.preventDefault(); } else if (ev.key === 'ArrowUp') { on = Math.max(0, on - 1); render(); ev.preventDefault(); } else if (ev.key === 'Enter' && hits[on]) { box.hidden = true; showStock(hits[on][0]); } else if (ev.key === 'Escape') box.hidden = true; };
  q.onblur = () => setTimeout(() => box.hidden = true, 150);
  const h = new URLSearchParams(location.hash.slice(1));
  const code = h.get('s') || '600519', f = h.get('f') ? MON.indexOf(h.get('f')) : null, t = h.get('t') ? MON.indexOf(h.get('t')) : null;
  await showStock(code, f >= 0 ? f : null, t >= 0 ? t : null);
}
addEventListener('hashchange', () => {
  const h = new URLSearchParams(location.hash.slice(1)), c = h.get('s');
  if (!c || (ST && ST.code === c && MON[rFrom] === h.get('f') && MON[rTo] === h.get('t'))) return;
  const f = h.get('f') ? MON.indexOf(h.get('f')) : -1, t = h.get('t') ? MON.indexOf(h.get('t')) : -1;
  showStock(c, f >= 0 ? f : null, t >= 0 ? t : null);
});

// ================================================================ 组装
function readTheme() { const a = document.documentElement.getAttribute('data-theme'); DARK = a ? a === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
function drawAll() {
  readTheme(); untip();
  drawDials(); drawIdent(); drawQual(); drawQsnap(); drawGrav(); drawSurv(); drawInd(); drawOne(); drawOneInd(); calc(); drawPe(); drawPe5(); drawDiv(); drawTurn(); drawRace(); drawRaceY();
  if (ST) drawStock();
}
seg($('segDial'), ['整体法', '中位数'], 0, i => { dialMode = i; drawDials(); });
seg($('segTurn'), ['一年', '三年'], 0, i => { turnH = i; drawTurn(); });
rangeCtl($('segIdent'), SNM, identSi, '时间', i => { identSi = i; drawIdent(); });
rangeCtl($('segQual'), SNM, qualSi, '时间', i => { qualSi = i; drawQsnap(); });
for (const id of ['cRoe', 'cPb', 'cPay']) $(id).oninput = calc;
initRace();
drawAll();
if (!('DecompressionStream' in window)) {
  for (const id of ['pIdent', 'pQsnap']) $(id).textContent = '这个浏览器太旧，解不开压缩的数据。请用较新的 Chrome、Edge、Safari（16.4 以上）或 Firefox（113 以上）。';
} else {
  loadSnap().then(() => { drawIdent(); drawQsnap(); }).catch(() => { $('pIdent').textContent = '数据解压失败。'; });
  initStock();
}
let rzT = null, lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rzT); rzT = setTimeout(drawAll, 150); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawAll);
new MutationObserver(drawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
