/* “分红”页面脚本。数据：fenhong.js（由 tools/make_fenhong.py 算出）；“查账”一章另外按需读取“看数”的逐月数据（assets/ks/）。 */
"use strict";
const FH = window.AGU_FH;
const MON = FH.months, NW = MON.length, LAST = NW - 1;
const SECT = FH.sec.map(([k, n], i) => ({ i, k, n }));
const CO = FH.co;   // [代码, 名称, 首月下标, 末月下标, 拼音首字母, 曾用名]
const FINK = new Set(['bank', 'broker', 'insur']);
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
// ================================================================ 页首
const H = FH.hero, FY = FH.fy, CAL = FH.cal;
const tLast = ym(LAST);
document.querySelectorAll('.lastM').forEach(e => e.textContent = tLast);
document.querySelectorAll('.ttmRange').forEach(e => e.textContent = `${ym(LAST - 11)}到${tLast}`);
document.querySelectorAll('.hkDate').forEach(e => e.textContent = dayS(FH.two.date));
$('hDay').textContent = FH.day ? dayS(FH.day) : tLast;
$('hkFx').textContent = FH.two.fx;
$('hkSrc').textContent = FH.two.src;
const yi = v => fmtYi(v) + '元';
const yiS = v => (num(v) && v < 0 ? '−' : '') + yi(v);
const iy = y => FY.years.indexOf(y);
const LASTFY = FY.years[FY.years.length - 1];
const yFull = CAL.years.filter(y => CAL.heat[CAL.years.indexOf(y)].length === 12);   // 完整的日历年
const Y0 = yFull[0], Y1 = yFull[yFull.length - 1];
const calOf = y => CAL.tot[CAL.years.indexOf(y)];
function drawHero() {
  $('hTtm').textContent = yi(H.ttm);
  $('hTtmSub').textContent = `${ym(LAST - 11)}到${tLast}，${cnt(H.payers)}家公司实施了现金分红`;
  const lor = FH.conc.lor.pts, top10 = lor.find(p => p[0] === 10);
  $('hTiles').innerHTML = [[pct0(H.pay), `${LASTFY}财年整体分红率`], [x2(H.dy) + '%', '市值加权股息率'], [pct0(top10[1]), '前10家公司的份额'], [cnt(CAL.multi[CAL.years.indexOf(Y1)]), `${Y1}年分红两次以上的公司`]]
    .map(([v, k]) => `<div class="tile"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  const { svg, w, h } = svgIn($('pHero'), narrow() ? 130 : 150, '每个月实施的现金分红');
  const m = { l: 38, r: 6, t: 8, b: 22 };
  const t0 = 1, x = d3.scaleLinear([t0 - 0.5, LAST + 0.5], [m.l, w - m.r]);
  const mx = d3.max(FH.mon.filter(num)), y = d3.scaleLinear([0, mx * 1.05], [h - m.b, m.t]);
  for (const v of y.ticks(3)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v >= 10000 ? (v / 10000) + '万亿' : v ? v + '亿' : '0'); }
  const bw = Math.max(1, x(1) - x(0) - 0.6);
  FH.mon.forEach((v, t) => { if (t < t0 || !num(v) || v <= 0) return; const mo = +MON[t].slice(5); svg.append('rect').attr('x', x(t) - bw / 2).attr('width', bw).attr('y', y(v)).attr('height', y(0) - y(v)).attr('fill', cssv('--div')).attr('opacity', mo === 6 || mo === 7 ? 0.95 : 0.55); });
  yearAxis(svg, x, h - m.b, t0, LAST, narrow() ? 4 : 2);
  nearest(svg, d3.range(t0, NW).filter(t => num(FH.mon[t])), t => x(t), t => y(FH.mon[t]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, t => `<div class="t">${ym(t)}</div>` + rows(['当月实施的现金分红', yi(FH.mon[t])]));
  const g = calOf(Y1) / calOf(Y0), gi = FY.ni[iy(Y1 - 1)] / FY.ni[iy(Y0 - 1)];
  $('heroNote').innerHTML = `柱子是每个月实施（除息）的现金分红，深色是6、7月。${Y0}年全年${yi(calOf(Y0))}，${Y1}年${yi(calOf(Y1))}，涨到${g.toFixed(1)}倍；同期A股公司的净利润只涨到${gi.toFixed(1)}倍。`;
}

// ================================================================ 第一章 · 账本
const FL = FH.flow;
let zbMode = 0;
const flowOf = mode => FL.years.map((y, i) => { const a = FL.nf[i], b = FL.fi[i]; return mode === 0 ? a : mode === 1 ? b : a.map((v, k) => v + b[k]); });
function drawZb() {
  const D = flowOf(zbMode), Y = FL.years;
  const Hh = narrow() ? 260 : 300;
  const { svg, w, h } = svgIn($('pZb'), Hh, '分给股东的钱与从股东那里拿的钱');
  const m = { l: 44, r: 8, t: 22, b: 24 };
  const x = d3.scaleBand(Y.map(String), [m.l, w - m.r]).padding(0.18), xi = d3.scaleBand(['r', 'd'], [0, x.bandwidth()]).padding(0.08);
  const mx = d3.max(D.flatMap(d => [d[0], d[1]])), mn = Math.min(0, d3.min(D.map(d => d[0])));
  const y = d3.scaleLinear([mn, mx * 1.12], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v === 0 ? '0' : (v / 10000).toFixed(1).replace('.0', '') + '万亿'); }
  D.forEach((d, i) => {
    const x0 = x(String(Y[i]));
    svg.append('path').attr('d', colPath(x0 + xi('r'), y(0), xi.bandwidth(), y(0) - y(d[0]))).attr('fill', cssv('--raise')).attr('opacity', 0.85);
    svg.append('path').attr('d', colPath(x0 + xi('d'), y(0), xi.bandwidth(), y(0) - y(d[1]))).attr('fill', cssv('--div'));
    const r = d[1] / d[0];
    if (d[0] > 0) svg.append('text').attr('class', 'lab hp' + (r >= 1 ? ' b' : '')).style('font-size', narrow() ? '10px' : '11.5px').attr('x', x0 + x.bandwidth() / 2).attr('y', y(Math.max(d[0], d[1])) - 5).attr('text-anchor', 'middle').style('fill', r >= 1 ? cssv('--div') : cssv('--fg-3')).text(r.toFixed(r >= 10 ? 0 : 1));
    if (!narrow() || i % 2 === 0) svg.append('text').attr('class', 'tick').attr('x', x0 + x.bandwidth() / 2).attr('y', h - 6).attr('text-anchor', 'middle').text(narrow() ? String(Y[i]).slice(2) : Y[i]);
  });
  nearest(svg, Y.map((_, i) => i), i => x(String(Y[i])) + x.bandwidth() / 2, i => y(Math.max(D[i][0], D[i][1])), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    i => `<div class="t">${Y[i]}年 · ${['实体公司', '银行、证券、保险', '全部'][zbMode]}</div>` + rows(['从股东那里拿的钱', yiS(D[i][0]), cssv('--raise')], ['其中为负的（回购等）', yiS(D[i][3])], ['现金分红', yi(D[i][1]), cssv('--div')], ['分红 ÷ 拿的钱', (D[i][1] / D[i][0]).toFixed(2)], ['净利润', yi(D[i][2])], ['分红 ÷ 净利润', pct0(D[i][1] / D[i][2] * 100)]));
  // 文字（实体公司）
  const NF = flowOf(0), over = Y.filter((_, i) => NF[i][1] > NF[i][0]);
  const iMax = d3.maxIndex(NF, d => d[0] / d[1]), iMin = d3.minIndex(NF, d => d[0] / d[1]);
  const streak = []; for (let i = Y.length - 1; i >= 0 && NF[i][1] > NF[i][0]; i--) streak.unshift(Y[i]);
  const before = over.filter(y => !streak.includes(y));
  $('tZb1').innerHTML = `只看实体公司（不含银行、证券、保险）：${Y[iMax]}年，它们每分给股东1元，就从股东那里拿走<b>${(NF[iMax][0] / NF[iMax][1]).toFixed(1)}元</b>；${Y[iMin]}年反过来，每拿1元，分出<b>${(NF[iMin][1] / NF[iMin][0]).toFixed(1)}元</b>。${streak.length > 1 ? `${streak[0]}–${streak[streak.length - 1]}年分红连续超过从股东那里拿的钱` : ''}${before.length ? `，此前只有${before.join('、')}年有过一次` : ''}。这背后是两股力量：IPO和再融资收紧，分红又在政策推动下变多。`;
  $('sZb').innerHTML = zbMode === 1 ? `金融业的“拿的钱”里有永续债、优先股和其他综合收益，起伏很大；${Y[Y.length - 1]}年明显变多，主要是大型银行补充核心一级资本。` : `柱子上的数字是“分红 ÷ 拿的钱”：大于1，说明这一年股东从公司拿回的现金比投进去的多。`;
  // 累计
  const c = Y.map((_, i) => D.slice(0, i + 1).reduce((s, d) => [s[0] + d[0], s[1] + d[1]], [0, 0]));
  const last = c[c.length - 1];
  $('zbCumSub').textContent = `${Y[0]}–${Y[Y.length - 1]}年合计：从股东那里拿了${yi(last[0])}，分给股东${yi(last[1])}。`;
  const r2 = svgIn($('pZbCum'), narrow() ? 180 : 200, '累计');
  const m2 = { l: 44, r: 54, t: 10, b: 22 };
  const x2s = d3.scaleLinear([Y[0], Y[Y.length - 1]], [m2.l, r2.w - m2.r]), y2 = d3.scaleLinear([0, d3.max(c.flat()) * 1.08], [r2.h - m2.b, m2.t]);
  for (const v of y2.ticks(3)) { r2.svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m2.l).attr('x2', r2.w - m2.r).attr('y1', y2(v)).attr('y2', y2(v)); r2.svg.append('text').attr('class', 'tick').attr('x', m2.l - 5).attr('y', y2(v) + 4).attr('text-anchor', 'end').text(v === 0 ? '0' : (v / 10000) + '万亿'); }
  Y.forEach((yr, i) => { if (!narrow() || i % 2 === 0) r2.svg.append('text').attr('class', 'tick').attr('x', x2s(yr)).attr('y', r2.h - 6).attr('text-anchor', 'middle').text(narrow() ? String(yr).slice(2) : yr); });
  for (const [k, col, lab] of [[0, '--raise', '拿的钱'], [1, '--div', '分红']]) {
    r2.svg.append('path').attr('d', d3.line().x((_, i) => x2s(Y[i])).y(d => y2(d[k]))(c)).attr('fill', 'none').attr('stroke', cssv(col)).attr('stroke-width', 2.4);
    r2.svg.append('text').attr('class', 'lab b hp').attr('x', x2s(Y[Y.length - 1]) + 5).attr('y', y2(last[k]) + 4).style('fill', cssv(col)).text(lab);
  }
  nearest(r2.svg, Y.map((_, i) => i), i => x2s(Y[i]), i => y2(c[i][0]), { l: m2.l, r: r2.w - m2.r, t: m2.t, b: r2.h - m2.b }, i => `<div class="t">${Y[0]}–${Y[i]}年累计</div>` + rows(['从股东那里拿的钱', yi(c[i][0]), cssv('--raise')], ['现金分红', yi(c[i][1]), cssv('--div')]));
}

// ================================================================ 第二章 · 集中
const CC = FH.conc;
function drawJz() {
  const L = CC.lor, pts = L.pts, p10 = pts.find(p => p[0] === 10), p100 = pts.find(p => p[0] === 100), p50 = pts.find(p => p[0] === 50);
  $('cJz').textContent = `一年${fmtYi(H.ttm)}元的分红，前10家公司分出${pct0(p10[1])}，前100家分出${pct0(p100[1])}。`;
  const Hh = narrow() ? 240 : 270;
  const { svg, w, h } = svgIn($('pLor'), Hh, '前 n 家公司的分红份额');
  const m = { l: 38, r: 14, t: 12, b: 26 };
  const x = d3.scaleLog([1, L.nall], [m.l, w - m.r]), y = d3.scaleLinear([0, 100], [h - m.b, m.t]);
  for (const v of [0, 25, 50, 75, 100]) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); }
  for (const v of [1, 10, 100, 1000]) { svg.append('line').attr('class', 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t).attr('y2', h - m.b); svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - 8).attr('text-anchor', 'middle').text(`前${v}家`); }
  svg.append('path').attr('d', d3.line().x(p => x(p[0])).y(p => y(p[2]))(pts)).attr('fill', 'none').attr('stroke', cssv('--fg-3')).attr('stroke-width', 1.6).attr('stroke-dasharray', '5 4');
  svg.append('path').attr('d', d3.line().x(p => x(p[0])).y(p => y(p[1]))(pts)).attr('fill', 'none').attr('stroke', cssv('--div')).attr('stroke-width', 2.6);
  for (const p of [p10, p100]) { svg.append('circle').attr('cx', x(p[0])).attr('cy', y(p[1])).attr('r', 4).attr('fill', cssv('--div')); svg.append('text').attr('class', 'lab b hp').attr('x', x(p[0]) - 6).attr('y', y(p[1]) - 8).attr('text-anchor', 'end').text(pct0(p[1])); svg.append('text').attr('class', 'lab dim hp').attr('x', x(p[0]) + 6).attr('y', y(p[2]) + 14).text(pct0(p[2])); }
  nearest(svg, pts, p => x(p[0]), p => y(p[1]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, p => `<div class="t">前${cnt(p[0])}家</div>` + rows(['占全部分红', pct1(p[1]), cssv('--div')], ['（按市值排）占全部市值', pct1(p[2]), cssv('--fg-3')]));
  $('sLor').innerHTML = `前10家公司分出${pct0(p10[1])}的分红，市值最大的10家只占${pct0(p10[2])}的市值；前50家分出${pct0(p50[1])}。近12个月分过红的${cnt(L.npay)}家公司里，排在后一半的${cnt(Math.floor(L.npay / 2))}家合计只分出<b>${pct1(L.half)}</b>。`;
  // 前20家
  const T = CC.top.slice(0, 20), rowH = 22;
  const r2 = svgIn($('pTop'), T.length * rowH + 8, '分红最多的20家公司');
  const lw = narrow() ? 70 : 84, xs = d3.scaleLinear([0, T[0][1]], [lw, r2.w - (narrow() ? 92 : 150)]);
  T.forEach(([j, v, s, dy], i) => {
    const yy = 4 + i * rowH;
    r2.svg.append('text').attr('class', 'lab').attr('x', lw - 8).attr('y', yy + 13).attr('text-anchor', 'end').text(CO[j][1]);
    r2.svg.append('path').attr('d', barPath(xs(0), yy + 3, Math.max(2, xs(v) - xs(0)), 13)).attr('fill', cssv(FINK.has(SECT[s] && SECT[s].k) ? '--div' : '--div')).attr('opacity', FINK.has(SECT[s] && SECT[s].k) ? 1 : 0.6);
    r2.svg.append('text').attr('class', 'lab dim').attr('x', xs(v) + 6).attr('y', yy + 13).text(`${fmtYi(v)}${narrow() ? '' : ' · ' + secName(s) + ' · 股息率' + (num(dy) ? dy.toFixed(1) + '%' : '—')}`);
  });
  nearest(r2.svg, T, d => xs(d[1]), d => 4 + T.indexOf(d) * rowH + 10, { l: lw, r: r2.w, t: 0, b: r2.h }, d => `<div class="t">${esc(CO[d[0]][1])} <span class="s">${CO[d[0]][0]}</span></div>` + rows(['近12个月分红', yi(d[1])], ['占全部分红', pct1(d[1] / H.ttm * 100)], ['行业', secName(d[2])], ['股息率', num(d[3]) ? d[3].toFixed(2) + '%' : '—']), d => jumpCo(CO[d[0]][0]));
  // 行业
  const S = CC.secs.slice(0, 14), rh = 22;
  const r3 = svgIn($('pSec'), S.length * rh + 26, '各行业的分红份额与市值份额');
  const lw3 = narrow() ? 86 : 110, x3 = d3.scaleLinear([0, Math.max(d3.max(S, d => d[1]), d3.max(S, d => d[2])) * 1.05], [lw3, r3.w - 70]);
  S.forEach(([s, a, b], i) => {
    const yy = 4 + i * rh;
    r3.svg.append('text').attr('class', 'lab').attr('x', lw3 - 8).attr('y', yy + 13).attr('text-anchor', 'end').text(secName(s));
    r3.svg.append('path').attr('d', barPath(x3(0), yy + 3, Math.max(2, x3(a) - x3(0)), 13)).attr('fill', cssv('--div')).attr('opacity', a > b * 1.3 ? 0.95 : 0.5);
    r3.svg.append('line').attr('x1', x3(b)).attr('x2', x3(b)).attr('y1', yy + 1).attr('y2', yy + 18).attr('stroke', cssv('--fg')).attr('stroke-width', 2);
    r3.svg.append('text').attr('class', 'lab dim').attr('x', Math.max(x3(a), x3(b)) + 6).attr('y', yy + 13).text(`${a.toFixed(1)}% / ${b.toFixed(1)}%`);
  });
  r3.svg.append('text').attr('class', 'tick').attr('x', lw3).attr('y', r3.h - 6).text('条：占分红　竖线：占市值');
  const bank = S.find(d => SECT[d[0]] && SECT[d[0]].k === 'bank');
  const hiS = S.filter(d => d[1] > d[2] * 1.5 && !(SECT[d[0]] && SECT[d[0]].k === 'bank')).slice(0, 4).map(d => secName(d[0]));
  const loS = S.filter(d => d[1] < d[2] * 0.6).slice(0, 4).map(d => secName(d[0]));
  $('sSec').innerHTML = `${bank ? `银行一个行业分出${pct0(bank[1])}的分红，市值只占${pct0(bank[2])}。` : ''}${hiS.length ? `${hiS.join('、')}也是分得多于“应得”份额的行业；` : ''}${loS.length ? `${loS.join('、')}则把钱留下来投资，分红份额远小于市值份额。` : ''}`;
  $('tJz1').innerHTML = `近12个月，分红最多的是${T.slice(0, 5).map(d => CO[d[0]][1]).join('、')}，五家合计${pct0(pts.find(p => p[0] === 5)[1])}。它们的共同点是：生意成熟、利润巨大、不再需要大量投资，而且大多是国有控股。`;
}

// ================================================================ 第三章 · 三成线
let scPer = FH.hist.length - 1;
function drawHist() {
  const P = FH.hist[scPer], hh = P.h;
  $('scSub').textContent = `${P.a}–${P.b}财年，${cnt(P.n)}家次；不分红的${cnt(P.zero)}家次、分红超过净利润的${cnt(P.over)}家次不在图里。`;
  const Hh = narrow() ? 220 : 250;
  const { svg, w, h } = svgIn($('pHist'), Hh, '分红率的分布');
  const m = { l: 36, r: 8, t: 14, b: 24 };
  const x = d3.scaleLinear([0, 100], [m.l, w - m.r]), sh = hh.map(v => v / P.n * 100), y = d3.scaleLinear([0, d3.max(sh) * 1.12], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); }
  for (const v of [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) if (!narrow() || v % 20 === 0 || v === 30) svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - 6).attr('text-anchor', 'middle').text(v + '%');
  const bw = x(1) - x(0);
  sh.forEach((v, i) => svg.append('rect').attr('x', x(i) + 0.4).attr('width', Math.max(0.5, bw - 0.8)).attr('y', y(v)).attr('height', y(0) - y(v)).attr('fill', cssv('--div')).attr('opacity', i >= 28 && i <= 32 ? 1 : 0.45));
  for (const [v, lab] of [[30, '30%：再融资门槛、须说明的线'], [10, '10%：新规风险警示线（三年30%）']]) {
    svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t).attr('y2', h - m.b).attr('stroke', cssv('--fg')).attr('stroke-dasharray', '3 3').attr('opacity', 0.6);
    svg.append('text').attr('class', 'lab dim hp').style('font-size', '11px').attr('x', x(v) + 4).attr('y', m.t + (v === 30 ? 10 : 24)).text(narrow() ? lab.split('：')[0] : lab);
  }
  nearest(svg, sh.map((v, i) => i), i => x(i + 0.5), i => y(sh[i]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, i => `<div class="t">分红率 ${i}%–${i + 1}%</div>` + rows(['家次', cnt(hh[i])], ['占全部', pct1(sh[i])]));
  const avg = (a, b) => d3.mean(hh.slice(a, b + 1)), peak = avg(29, 31), base = (avg(20, 25) + avg(35, 40)) / 2;
  $('sHist').innerHTML = `分红率落在29%–31%的家次，是两侧（20%–25%、35%–40%）每一档平均的<b>${(peak / base).toFixed(1)}倍</b>。再往下，10%附近也有一个小台阶。`;
  if (scPer === FH.hist.length - 1) {
    const f = FH.hist.map(p => { const a = (x0, x1) => d3.mean(p.h.slice(x0, x1 + 1)); return a(29, 31) / ((a(20, 25) + a(35, 40)) / 2); });
    const fmin = d3.min(f), fmax = d3.max(f);
    $('tSc1').innerHTML = `${fmax - fmin < 0.15 ? `三个时期里，峰的高度都是两侧的${d3.mean(f).toFixed(1)}倍左右` : `三个时期里，峰的高度分别是两侧的${f.map(v => v.toFixed(1) + '倍').join('、')}`}。分红率不是公司根据投资需要算出来的，而是“够线就行”：许多公司的章程里写的就是“每年现金分红不少于可分配利润的某个百分比”。`;
  }
}
function drawPay() {
  const Y = FY.years, Hh = narrow() ? 200 : 220;
  const { svg, w, h } = svgIn($('pPay'), Hh, '全市场的分红率');
  const m = { l: 36, r: 40, t: 12, b: 24 };
  const x = d3.scaleLinear([Y[0], Y[Y.length - 1]], [m.l, w - m.r]), y = d3.scaleLinear([20, 55], [h - m.b, m.t]);
  for (const v of [20, 30, 40, 50]) { svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); }
  Y.forEach((yr, i) => { if (!narrow() || i % 2 === 0) svg.append('text').attr('class', 'tick').attr('x', x(yr)).attr('y', h - 6).attr('text-anchor', 'middle').text(narrow() ? String(yr).slice(2) : yr); });
  for (const [arr, c, wd] of [[FY.payp, '--fg-3', 1.8], [FY.pay, '--div', 2.6]]) {
    svg.append('path').attr('d', d3.line().x((_, i) => x(Y[i])).y(v => y(v))(arr)).attr('fill', 'none').attr('stroke', cssv(c)).attr('stroke-width', wd);
    arr.forEach((v, i) => svg.append('circle').attr('cx', x(Y[i])).attr('cy', y(v)).attr('r', 2.6).attr('fill', cssv(c)));
    svg.append('text').attr('class', 'lab b hp').attr('x', x(Y[Y.length - 1]) + 5).attr('y', y(arr[arr.length - 1]) + 4).style('fill', cssv(c)).text(pct0(arr[arr.length - 1]));
  }
  nearest(svg, Y.map((_, i) => i), i => x(Y[i]), i => y(FY.pay[i]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, i => `<div class="t">${Y[i]}财年</div>` + rows(['现金分红', yi(FY.div[i])], ['净利润', yi(FY.ni[i])], ['整体分红率', pct1(FY.pay[i]), cssv('--div')], ['分红公司的中位数', pct1(FY.payp[i]), cssv('--fg-3')], ['分红公司', cnt(FY.n[i]) + ' 家']));
  const i0 = 0, i1 = Y.length - 1, i23 = iy(2022);
  $('sPay').innerHTML = `${Y[i0]}财年，全部分红是全部净利润的${pct0(FY.pay[i0])}；到${Y[i23]}财年也只是${pct0(FY.pay[i23])}，此后三年一路升到${pct0(FY.pay[i1])}。利润没怎么长（${Y[i23]}财年${yi(FY.ni[i23])}，${Y[i1]}财年${yi(FY.ni[i1])}），多出来的分红是分红率提高带来的。`;
}

// ================================================================ 第四章 · 日历
function drawHeat() {
  const Y = CAL.years, HT = CAL.heat;
  const cw = narrow() ? 22 : 40, ch = narrow() ? 18 : 22, lw = 44;
  const W0 = lw + 12 * cw + 70, Hh = Y.length * ch + 26;
  const { svg, w, h } = svgIn($('pHeat'), Hh, '每年各月份实施的分红');
  const sc = Math.min(1, (w - lw - 70) / (12 * cw)), cww = cw * sc;
  for (let mo = 0; mo < 12; mo++) svg.append('text').attr('class', 'tick').attr('x', lw + mo * cww + cww / 2).attr('y', 12).attr('text-anchor', 'middle').text(narrow() ? mo + 1 : `${mo + 1}月`);
  const col = d3.scaleSequential([0, 45], t => d3.interpolateRgb(cssv('--panel-2'), cssv('--div'))(Math.pow(t, 0.8))).clamp(true);
  const cells = [];
  Y.forEach((yr, r) => {
    const row = HT[r], tot = d3.sum(row), yy = 18 + r * ch;
    svg.append('text').attr('class', 'tick').attr('x', lw - 6).attr('y', yy + ch / 2 + 4).attr('text-anchor', 'end').text(yr);
    row.forEach((v, mo) => {
      const p = v / tot * 100;
      svg.append('rect').attr('x', lw + mo * cww + 1).attr('y', yy + 1).attr('width', cww - 2).attr('height', ch - 2).attr('rx', 2).attr('fill', col(p));
      if (!narrow() && p >= 5) svg.append('text').attr('class', 'lab').style('font-size', '10.5px').style('fill', p > 25 ? '#fff' : cssv('--fg-2')).attr('x', lw + mo * cww + cww / 2).attr('y', yy + ch / 2 + 4).attr('text-anchor', 'middle').text(Math.round(p));
      cells.push({ r, mo, v, p, yr, part: row.length < 12 });
    });
    const s67 = (row[5] || 0) + (row[6] || 0);
    svg.append('text').attr('class', 'lab dim').style('font-size', '11px').attr('x', lw + 12 * cww + 8).attr('y', yy + ch / 2 + 4).text(row.length === 12 ? `6–7月 ${Math.round(s67 / tot * 100)}%` : `至${row.length}月`);
  });
  nearest(svg, cells, c => lw + c.mo * cww + cww / 2, c => 18 + c.r * ch + ch / 2, { l: lw, r: lw + 12 * cww, t: 18, b: Hh }, c => `<div class="t">${c.yr}年${c.mo + 1}月</div>` + rows(['实施的现金分红', yi(c.v)], [c.part ? '占当年已过月份' : '占全年', pct1(c.p)]));
  const sh = yr => { const r = Y.indexOf(yr), row = HT[r], t = d3.sum(row); return [(row[5] + row[6]) / t * 100, row[0] / t * 100, row[11] / t * 100]; };
  const a = sh(Y0), b = sh(Y1);
  $('sHeat').innerHTML = `${Y0}年，6、7两个月实施了全年${pct0(a[0])}的分红；${Y1}年只有${pct0(b[0])}，1月和12月分别占了${pct0(b[1])}和${pct0(b[2])}：银行、石油、电信这些分红大户把中期分红放到了年底和春节前。`;
}
function drawMulti() {
  const Y = CAL.years, V = CAL.multi, Hh = narrow() ? 180 : 200;
  const { svg, w, h } = svgIn($('pMulti'), Hh, '一年分红两次以上的公司');
  const m = { l: 40, r: 8, t: 16, b: 22 };
  const x = d3.scaleBand(Y.map(String), [m.l, w - m.r]).padding(0.22), y = d3.scaleLinear([0, d3.max(V) * 1.15], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v); }
  Y.forEach((yr, i) => {
    const part = CAL.heat[i].length < 12, xx = x(String(yr));
    svg.append('path').attr('d', colPath(xx, y(0), x.bandwidth(), y(0) - y(V[i]))).attr('fill', cssv('--div')).attr('opacity', part ? 0.4 : 0.9);
    if (!narrow() || i % 2 === 0 || V[i] > 300) svg.append('text').attr('class', 'lab hp').style('font-size', '11px').attr('x', xx + x.bandwidth() / 2).attr('y', y(V[i]) - 4).attr('text-anchor', 'middle').text(V[i]);
    if (!narrow() || i % 2 === 0) svg.append('text').attr('class', 'tick').attr('x', xx + x.bandwidth() / 2).attr('y', h - 6).attr('text-anchor', 'middle').text(narrow() ? String(yr).slice(2) : yr + (part ? '*' : ''));
  });
  const i23 = Y.indexOf(2023);
  $('tRl1').innerHTML = `一年分红两次以上的公司，${Y[0]}–${Y[i23 - 1]}年每年只有${d3.min(V.slice(0, i23))}–${d3.max(V.slice(0, i23))}家，${Y[i23]}年${V[i23]}家，${Y[i23 + 1]}年跳到${V[i23 + 1]}家，${Y[i23 + 2]}年${V[i23 + 2]}家。${CAL.heat[Y.length - 1].length < 12 ? `${Y[Y.length - 1]}年到${CAL.heat[Y.length - 1].length}月已经有${V[Y.length - 1]}家。` : ''}对拿股息过日子的人，这意味着现金流更均匀；对公司，这意味着分红从“年终奖”变成了“工资”，更难随意减少。`;
}

// ================================================================ 第五章 · 底气
function drawStreak() {
  const S = FH.streak, Hh = narrow() ? 190 : 210;
  const { svg, w, h } = svgIn($('pStreak'), Hh, '连续分红年数与下一年继续分红的比例');
  const m = { l: 36, r: 8, t: 18, b: 24 };
  const x = d3.scaleBand(S.map(d => String(d[0])), [m.l, w - m.r]).padding(0.22), y = d3.scaleLinear([50, 100], [h - m.b, m.t]);
  for (const v of [50, 75, 100]) { svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); }
  S.forEach(([r, n, p]) => {
    const xx = x(String(r));
    svg.append('path').attr('d', colPath(xx, y(50), x.bandwidth(), y(50) - y(p))).attr('fill', cssv('--div')).attr('opacity', 0.45 + r / 20);
    svg.append('text').attr('class', 'lab hp').style('font-size', '11px').attr('x', xx + x.bandwidth() / 2).attr('y', y(p) - 4).attr('text-anchor', 'middle').text(Math.round(p));
    svg.append('text').attr('class', 'tick').attr('x', xx + x.bandwidth() / 2).attr('y', h - 6).attr('text-anchor', 'middle').text(r === 10 ? '10+' : r);
  });
  svg.append('text').attr('class', 'tick').attr('x', w - m.r).attr('y', m.t - 6).attr('text-anchor', 'end').text('横轴：已经连续分红的年数');
  nearest(svg, S, d => x(String(d[0])) + x.bandwidth() / 2, d => y(d[2]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, d => `<div class="t">已连续分红${d[0]}年${d[0] === 10 ? '以上' : ''}</div>` + rows(['下一年继续分红', pct1(d[2])], ['家次', cnt(d[1])]));
  $('sStreak').innerHTML = `第一次分红之后，下一年还分的只有${pct0(S[0][2])}；连续5年之后是${pct0(S[4][2])}，10年以上${pct0(S[9][2])}。分红是一种越用越难放弃的习惯。`;
}
function drawCut() {
  const C = FH.cut, rowH = 32, Hh = C.length * rowH + 26;
  const { svg, w, h } = svgIn($('pCut'), Hh, '分红率与下一年减少分红');
  const lw = narrow() ? 72 : 96, x = d3.scaleLinear([0, 100], [lw, w - 60]);
  for (const v of [0, 25, 50, 75, 100]) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', 0).attr('y2', h - 18); svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - 4).attr('text-anchor', 'middle').text(v + '%'); }
  C.forEach(([lo, hi, n, cut, stop], i) => {
    const yy = 4 + i * rowH, lab = hi == null ? `${lo}%以上` : `${lo}%–${hi}%`;
    svg.append('text').attr('class', 'lab' + (hi == null ? ' b' : '')).attr('x', lw - 8).attr('y', yy + 15).attr('text-anchor', 'end').text(lab);
    svg.append('path').attr('d', barPath(x(0), yy + 5, Math.max(1, x(cut) - x(0)), 15)).attr('fill', cssv('--cinnabar')).attr('opacity', 0.45);
    svg.append('path').attr('d', barPath(x(0), yy + 5, Math.max(1, x(stop) - x(0)), 15)).attr('fill', cssv('--cinnabar'));
    svg.append('text').attr('class', 'lab b').attr('x', x(cut) + 6).attr('y', yy + 17).text(pct0(cut));
  });
  nearest(svg, C, d => x(d[3]), d => 4 + C.indexOf(d) * rowH + 12, { l: lw, r: w, t: 0, b: h - 18 }, d => `<div class="t">今年分红率 ${d[1] == null ? d[0] + '%以上' : d[0] + '%–' + d[1] + '%'}</div>` + rows(['下一年减少两成以上（含停发）', pct1(d[3])], ['其中停发', pct1(d[4])], ['家次', cnt(d[2])]));
  const a = C.find(d => d[0] === 30), z = C[C.length - 1];
  $('sCut').innerHTML = `分红率30%–50%的公司，下一年减少分红的占${pct0(a[3])}；分红超过当年利润的，<b>${pct0(z[3])}</b>减少，${pct0(z[4])}干脆停发。分红率过高，往往是利润先掉了下来，分红还没来得及跟上。`;
}
function drawOver() {
  const Y = FY.years, Hh = narrow() ? 200 : 220;
  const { svg, w, h } = svgIn($('pOver'), Hh, '分得比赚得多的公司');
  const m = { l: 36, r: 8, t: 16, b: 22 };
  const x = d3.scaleBand(Y.map(String), [m.l, w - m.r]).padding(0.18), xi = d3.scaleBand(['o', 'l'], [0, x.bandwidth()]).padding(0.08);
  const y = d3.scaleLinear([0, d3.max(FY.over) * 1.15], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v); }
  Y.forEach((yr, i) => {
    const xx = x(String(yr));
    svg.append('path').attr('d', colPath(xx + xi('o'), y(0), xi.bandwidth(), y(0) - y(FY.over[i]))).attr('fill', cssv('--div'));
    svg.append('path').attr('d', colPath(xx + xi('l'), y(0), xi.bandwidth(), y(0) - y(FY.lossPaid[i]))).attr('fill', cssv('--cinnabar'));
    if (!narrow() || i % 2 === 0) svg.append('text').attr('class', 'tick').attr('x', xx + x.bandwidth() / 2).attr('y', h - 6).attr('text-anchor', 'middle').text(narrow() ? String(yr).slice(2) : yr);
  });
  nearest(svg, Y.map((_, i) => i), i => x(String(Y[i])) + x.bandwidth() / 2, i => y(FY.over[i]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, i => `<div class="t">${Y[i]}财年</div>` + rows(['盈利但分红超过净利润', FY.over[i] + ' 家', cssv('--div')], ['亏损还分红', FY.lossPaid[i] + ' 家', cssv('--cinnabar')], ['亏损公司', FY.loss[i] + ' 家']));
  const i1 = Y.length - 1;
  $('sOver').innerHTML = `${Y[0]}财年，盈利但分红超过利润的公司有${FY.over[0]}家，${Y[i1]}财年${FY.over[i1]}家；亏损了还分红的从${FY.lossPaid[0]}家变成${FY.lossPaid[i1]}家。一部分是利润下滑而分红有惯性，一部分是政策压力下的“为分而分”：2023年修订的现金分红指引专门提出，要关注资产负债率高、经营现金流不佳还大比例分红的公司。`;
  const S = FH.streak, C = FH.cut, z = C[C.length - 1];
  $('tDq1').innerHTML = `从2013到${LASTFY}财年的数据看，连续分红越久，下一年继续分红的可能越大：从${pct0(S[0][2])}升到${pct0(S[9][2])}。另一面，今年分红超过利润的公司，下一年有${pct0(z[3])}会减少分红。`;
}

// ================================================================ 第六章 · 回报
const RT = FH.ret;
let hbH = 1;
function drawPayRet() {
  const key = hbH ? 'h36' : 'h12', S = RT.starts, P = RT[key].pay, Z = RT[key].none;
  const idx = S.map((_, i) => i).filter(i => num(P[i]));
  const Hh = narrow() ? 220 : 250;
  const { svg, w, h } = svgIn($('pPayRet'), Hh, '分红与不分红公司的超额');
  const m = { l: 36, r: 8, t: 14, b: 24 };
  const x = d3.scaleBand(idx.map(i => String(S[i])), [m.l, w - m.r]).padding(0.2), xi = d3.scaleBand(['p', 'z'], [0, x.bandwidth()]).padding(0.08);
  const ext = Math.max(5, d3.max(idx.flatMap(i => [Math.abs(P[i]), Math.abs(Z[i])])) * 1.15), y = d3.scaleLinear([-ext, ext], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text((v > 0 ? '+' : '') + v); }
  idx.forEach(i => {
    const xx = x(String(S[i]));
    svg.append('path').attr('d', colPath(xx + xi('p'), y(0), xi.bandwidth(), y(0) - y(P[i]))).attr('fill', cssv('--div'));
    svg.append('path').attr('d', colPath(xx + xi('z'), y(0), xi.bandwidth(), y(0) - y(Z[i]))).attr('fill', cssv('--fg-3')).attr('opacity', 0.7);
    svg.append('text').attr('class', 'tick').attr('x', xx + x.bandwidth() / 2).attr('y', h - 6).attr('text-anchor', 'middle').text(narrow() ? String(S[i]).slice(2) : S[i]);
  });
  nearest(svg, idx, i => x(String(S[i])) + x.bandwidth() / 2, i => y(Math.max(P[i], Z[i])), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    i => `<div class="t">${S[i]}年8月末起，持有${hbH ? '三年' : '一年'}</div>` + rows(['分红的公司', sgn(P[i]) + ' 个百分点', cssv('--div')], ['不分红的公司', sgn(Z[i]) + ' 个百分点', cssv('--fg-3')], ['不分红的公司数', cnt(RT.n.none[i])]));
  const win = idx.filter(i => P[i] > Z[i]).length;
  $('sPayRet').innerHTML = `${idx.length}个起点里，分红的公司有${win}次跑得比不分红的好；平均${sgn(d3.mean(idx, i => P[i]))}对${sgn(d3.mean(idx, i => Z[i]))}个百分点。不分红的公司里有不少是亏损股和题材股，这条线分开的不只是分红，还有利润的真假和现金的多少。`;
}
function drawGroups() {
  const key = hbH ? 'h36' : 'h12', K = RT.keys;
  const D = K.map((k, gi) => { const v = RT[key][k].filter(num); return { k, name: RT.names[gi], m: d3.mean(v), pos: v.filter(x => x > 0).length / v.length * 100, n: v.length, cnt: d3.sum(RT.n[k].slice(0, v.length)) }; });
  const rowH = 30, Hh = D.length * rowH + 26;
  const { svg, w, h } = svgIn($('pGroups'), Hh, '七种分组的平均超额');
  const lw = narrow() ? 112 : 150, ext = Math.max(5, d3.max(D, d => Math.abs(d.m)) * 1.15), x = d3.scaleLinear([-ext * 0.7, ext], [lw, w - 70]);
  for (const v of x.ticks(5)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', 0).attr('y2', h - 18); svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - 4).attr('text-anchor', 'middle').text((v > 0 ? '+' : '') + v); }
  D.forEach((d, i) => {
    const yy = 4 + i * rowH;
    svg.append('text').attr('class', 'lab').attr('x', lw - 8).attr('y', yy + 15).attr('text-anchor', 'end').text(narrow() ? d.name.replace('（前两成）', '') : d.name);
    svg.append('path').attr('d', barPath(x(0), yy + 5, x(d.m) - x(0), 15)).attr('fill', d.m >= 0 ? cssv('--malachite') : cssv('--cinnabar')).attr('opacity', 0.85);
    svg.append('text').attr('class', 'lab dim').attr('x', Math.max(x(d.m), x(0)) + 6).attr('y', yy + 17).text(`${sgn(d.m)}${narrow() ? '' : `　${Math.round(d.pos)}%的年份为正`}`);
  });
  nearest(svg, D, d => Math.max(x(d.m), x(0)), d => 4 + D.indexOf(d) * rowH + 12, { l: lw, r: w, t: 0, b: h - 18 }, d => `<div class="t">${d.name}</div>` + rows(['平均超额', sgn(d.m) + ' 个百分点'], ['为正的起点', `${Math.round(d.pos)}%（共${d.n}个）`], ['家次', cnt(d.cnt)]));
  const g = Object.fromEntries(D.map(d => [d.k, d]));
  $('sGroups').innerHTML = `高股息且分红连续增加的一组平均${sgn(g.higrow.m)}，单看高股息${sgn(g.hi.m)}${g.higrow.m > g.hi.m + 1.5 ? '：加上“连续增加”更好' : '：加上“连续增加”这个条件，并没有多赚多少'}。最出人意料的是“减少分红”：减少两成以上的公司平均${sgn(g.cut.m)}，高股息但刚减少的${sgn(g.hicut.m)}。到8月末，减少分红早已公布，股价多半已经跌过；市场惩罚的是意外，不是坏消息本身。`;
  $('tHb1').innerHTML = `持有三年，分红的公司平均超额${sgn(RT.h36.pay.filter(num).reduce((a, b) => a + b, 0) / RT.h36.pay.filter(num).length)}个百分点，不分红的${sgn(d3.mean(RT.h36.none.filter(num)))}；${RT.h36.pay.filter(num).length}个起点里，不分红的公司${RT.h36.none.filter(num).every(v => v < 0) ? '每一次都跑输' : '多数跑输'}。`;
}
const CGB = [['2018-01', 3.914], ['2025-10', 1.7954]];   // 十年期国债收益率（中国人民银行《中债国债收益率统计表》，月末）
function drawHiDy() {
  const Hh = narrow() ? 220 : 250, t0 = 12;
  const { svg, w, h } = svgIn($('pHiDy'), Hh, '高股息一档的股息率');
  const m = { l: 36, r: 10, t: 12, b: 24 };
  const x = d3.scaleLinear([t0, LAST], [m.l, w - m.r]), y = d3.scaleLinear([0, d3.max(FH.hidy.filter(num)) * 1.12], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); }
  yearAxis(svg, x, h - m.b, t0, LAST, narrow() ? 4 : 2);
  for (const [arr, c, wd] of [[FH.wdy, '--fg-3', 1.8], [FH.hidy, '--div', 2.6]]) svg.append('path').attr('d', d3.line().defined((v, i) => num(v) && i >= t0).x((_, i) => x(i)).y(v => y(v))(arr)).attr('fill', 'none').attr('stroke', cssv(c)).attr('stroke-width', wd);
  for (const [mo, v] of CGB) { const t = MON.indexOf(mo); if (t < 0) continue; svg.append('circle').attr('cx', x(t)).attr('cy', y(v)).attr('r', 4.5).attr('fill', cssv('--raise')); svg.append('text').attr('class', 'lab hp b').attr('x', x(t)).attr('y', y(v) + 16).attr('text-anchor', t > LAST * 0.8 ? 'end' : 'middle').style('fill', cssv('--raise')).text(`国债 ${v.toFixed(2)}%`); }
  nearest(svg, d3.range(t0, NW).filter(t => num(FH.hidy[t])), t => x(t), t => y(FH.hidy[t]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, t => `<div class="t">${ym(t)}末</div>` + rows(['高股息一档', x2(FH.hidy[t]) + '%', cssv('--div')], ['全部A股（市值加权）', x2(FH.wdy[t]) + '%', cssv('--fg-3')], ['全部A股（中位数）', x2(FH.mdy[t]) + '%']));
  const tA = MON.indexOf(CGB[0][0]), tB = MON.indexOf(CGB[1][0]);
  const pk = d3.range(MON.indexOf('2023-01'), NW).reduce((a, t) => FH.hidy[t] > FH.hidy[a] ? t : a, MON.indexOf('2023-01'));
  const sA = FH.hidy[tA] - CGB[0][1], sB = FH.hidy[tB] - CGB[1][1];
  $('sHiDy').innerHTML = `${ym(tA)}末，高股息一档的股息率是${x2(FH.hidy[tA])}%，${sA < 0 ? '还不如' : '只比'}十年期国债的${CGB[0][1].toFixed(2)}%${sA < 0 ? '' : '高一点'}；${ym(tB)}末是${x2(FH.hidy[tB])}%，国债只有${CGB[1][1].toFixed(2)}%，差距从${sgn(sA, 1)}变成${sgn(sB, 1)}个百分点。分红率提高让股息变多，利率下行让同样的股息显得更值钱：这是近几年高股息股票受追捧的底层原因。资金涌入之后，高股息一档的股息率从${ym(pk)}的${x2(FH.hidy[pk])}%降到${tLast}的${x2(FH.hidy[LAST])}%，股价开始跑在分红前面。`;
}

// ================================================================ 第七章 · 两地
const TW = FH.two, AH = TW.ah.map(r => asObj(TW.cols, r)).filter(r => r.dps > 0);
let ldMode = 0;
const TA = [0, 0.1, 0.2];
const netH = r => r.yH * (1 - r.tax / 100), netA = r => r.yA * (1 - TA[ldMode]);
const beP = tax => ((1 - TA[ldMode]) / (1 - tax / 100) - 1) * 100;
function drawAH() {
  const Hh = narrow() ? 300 : 360;
  const { svg, w, h } = svgIn($('pAH'), Hh, 'A股溢价与港股通到手股息的差');
  const m = { l: 40, r: 12, t: 14, b: 30 };
  const x = d3.scaleLinear([-40, 180], [m.l, w - m.r]).clamp(true), dd = AH.map(r => netH(r) - netA(r));
  const ext = Math.max(2, d3.quantile(dd.map(Math.abs).sort(d3.ascending), 0.98) * 1.1), y = d3.scaleLinear([-ext, ext], [h - m.b, m.t]).clamp(true);
  for (const v of y.ticks(5)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text((v > 0 ? '+' : '') + v); }
  for (const v of [-25, 0, 25, 50, 100, 150]) { svg.append('line').attr('class', 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t).attr('y2', h - m.b); svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - m.b + 15).attr('text-anchor', 'middle').text(v + '%'); }
  svg.append('text').attr('class', 'tick').attr('x', w - m.r).attr('y', h - 2).attr('text-anchor', 'end').text('A股相对H股的溢价 →');
  svg.append('text').attr('class', 'tick').attr('x', m.l + 4).attr('y', m.t + 10).text('↑ 港股通到手更多（百分点）');
  for (const [tax, dash] of [[20, null], [28, '4 4']]) { const p = beP(tax); svg.append('line').attr('x1', x(p)).attr('x2', x(p)).attr('y1', m.t).attr('y2', h - m.b).attr('stroke', cssv('--tax')).attr('stroke-width', 1.6).attr('stroke-dasharray', dash); svg.append('text').attr('class', 'lab hp').style('font-size', '11px').style('fill', cssv('--tax')).attr('x', x(p) + 4).attr('y', h - m.b - 6 - (tax === 28 ? 14 : 0)).text(`${tax}%税的平衡点 ${Math.round(p)}%`); }
  svg.append('g').selectAll('circle').data(AH).join('circle').attr('cx', r => x(r.prem)).attr('cy', r => y(netH(r) - netA(r))).attr('r', r => Math.max(2.5, Math.min(9, Math.sqrt(r.yH) * 2.2)))
    .attr('fill', r => cssv(netH(r) > netA(r) ? '--hk' : '--div')).attr('fill-opacity', 0.55).attr('stroke', r => cssv(r.tax === 28 ? '--tax' : 'transparent')).attr('stroke-width', 1.5);
  const big = AH.slice().sort((a, b) => b.yH - a.yH).slice(0, narrow() ? 4 : 8);
  placeLabels(svg, big.map(r => ({ x: x(r.prem), y: y(netH(r) - netA(r)), r: 5, text: CO[r.j][1] })), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, AH.map(r => ({ x: x(r.prem), y: y(netH(r) - netA(r)), r: 4 })));
  nearest(svg, AH, r => x(r.prem), r => y(netH(r) - netA(r)), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    r => `<div class="t">${esc(CO[r.j][1])} <span class="s">${CO[r.j][0]} / ${r.h}</span></div>` + rows(['A股价 / H股价', `${r.pA.toFixed(2)}元 / ${r.pH.toFixed(2)}港元`], ['A股溢价', pct0(r.prem)], ['近12个月每股分红', r.dps.toFixed(3) + '元'], ['A股股息率', x2(r.yA) + '%', cssv('--div')], ['H股股息率', x2(r.yH) + '%', cssv('--hk')], [`A股到手（税${TA[ldMode] * 100}%）`, x2(netA(r)) + '%'], [`港股通到手（税${r.tax}%）`, x2(netH(r)) + '%']), r => jumpCo(CO[r.j][0]));
  const better = AH.filter(r => netH(r) > netA(r)), medP = d3.median(AH, r => r.prem), ratio = d3.median(AH, r => r.yH / r.yA);
  $('ldSub').textContent = `${AH.length}家近12个月分过红的A+H公司（点的大小是H股股息率，紫圈是约28%税率的红筹）。紫线是两地到手相等的溢价。`;
  $('sAH').innerHTML = `按A股${['持有超过一年（免税）', '持有一个月到一年（10%）', '持有不满一个月（20%）'][ldMode]}算，${AH.length}家里有<b>${better.length}家</b>港股通到手的股息仍然更多。溢价低于平衡点的少数公司（多是溢价很小甚至H股更贵的），拿股息反而是A股划算。`;
  $('tLd1').innerHTML = `有分红的${AH.length}家A+H公司里，A股相对H股的溢价中位数是${pct0(medP)}，H股的股息率中位数是A股的${ratio.toFixed(2)}倍。按20%的税算，两地到手相等的溢价是25%：溢价超过25%，港股通到手才更多（约28%税率的红筹，要超过39%）。如果A股只拿一个月到一年，平衡点降到12.5%；不满一个月，只要H股更便宜就是港股通划算。`;
  drawAHTable();
}
let ahSort = ['yH', -1];
function drawAHTable() {
  const cols = [['co', '公司'], ['prem', 'A股溢价'], ['yA', 'A股息率'], ['yH', 'H股息率'], ['netA', 'A股到手'], ['netH', '港股通到手']];
  const val = (r, k) => k === 'netA' ? netA(r) : k === 'netH' ? netH(r) : k === 'co' ? CO[r.j][1] : r[k];
  const D = AH.slice().sort((a, b) => { const va = val(a, ahSort[0]), vb = val(b, ahSort[0]); return (typeof va === 'string' ? va.localeCompare(vb, 'zh') : va - vb) * ahSort[1]; }).slice(0, 40);
  const th = cols.map(([k, n]) => `<th class="${k === 'co' ? 'l' : ''}"${ahSort[0] === k ? ` aria-sort="${ahSort[1] < 0 ? 'descending' : 'ascending'}"` : ''}><button data-k="${k}">${n}</button></th>`).join('');
  const tr = D.map(r => { const hb = netH(r) > netA(r); return `<tr class="pick" data-c="${CO[r.j][0]}"><td class="l">${esc(CO[r.j][1])}${r.tax === 28 ? '<sup>红筹</sup>' : ''}</td><td>${pct0(r.prem)}</td><td>${x2(r.yA)}%</td><td>${x2(r.yH)}%</td><td class="${hb ? 'lose' : 'win'}">${x2(netA(r))}%</td><td class="${hb ? 'win' : 'lose'}">${x2(netH(r))}%</td></tr>`; }).join('');
  const t = $('tAH'); t.innerHTML = `<thead><tr>${th}</tr></thead><tbody>${tr}</tbody>`;
  t.querySelectorAll('th button').forEach(b => b.onclick = () => { const k = b.dataset.k; ahSort = ahSort[0] === k ? [k, -ahSort[1]] : [k, k === 'co' ? 1 : -1]; drawAHTable(); });
  t.querySelectorAll('tr.pick').forEach(r => r.onclick = () => jumpCo(r.dataset.c));
}
function drawHK() {
  const D = TW.hk.map(r => asObj(TW.hkcols, r)).filter(r => r.yield > 0).sort((a, b) => b.yield - a.yield).slice(0, 16), rowH = 22;
  $('hkSub').textContent = `${dayS(TW.date)}的周息率（网站按最近一年派息计算），细线是港股通个人投资者扣税后的。只在香港上市的公司没有A股可比，H股以外的公司由中国结算代扣20%。`;
  const { svg, w, h } = svgIn($('pHK'), D.length * rowH + 8, '只在香港上市的大公司的股息率');
  const lw = narrow() ? 86 : 110, x = d3.scaleLinear([0, d3.max(D, d => d.yield) * 1.05], [lw, w - 90]);
  D.forEach((r, i) => {
    const yy = 4 + i * rowH, net = r.yield * (1 - r.tax / 100);
    svg.append('text').attr('class', 'lab').attr('x', lw - 8).attr('y', yy + 13).attr('text-anchor', 'end').text(r.name.replace(/-[A-Z]+$/, ''));
    svg.append('path').attr('d', barPath(x(0), yy + 3, Math.max(2, x(r.yield) - x(0)), 13)).attr('fill', cssv('--hk')).attr('opacity', 0.75);
    svg.append('line').attr('x1', x(net)).attr('x2', x(net)).attr('y1', yy + 1).attr('y2', yy + 18).attr('stroke', cssv('--tax')).attr('stroke-width', 2);
    svg.append('text').attr('class', 'lab dim').attr('x', x(r.yield) + 6).attr('y', yy + 13).text(`${r.yield.toFixed(2)}% → ${net.toFixed(2)}%`);
  });
  nearest(svg, D, d => x(d.yield), d => 4 + D.indexOf(d) * rowH + 10, { l: lw, r: w, t: 0, b: h }, d => `<div class="t">${esc(d.name)} <span class="s">${d.code}</span></div>` + rows(['周息率', d.yield.toFixed(2) + '%', cssv('--hk')], ['港股通扣税后', (d.yield * (1 - d.tax / 100)).toFixed(2) + '%', cssv('--tax')], ['股价', d.price + ' 港元'], ['市值', cnt(Math.round(d.mcap)) + ' 亿港元'], ['类型', d.type]));
}

// ================================================================ 第八章 · 查账
let BOOK = null;
async function inflate(b64) {
  const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const st = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(st).arrayBuffer());
}
const dqq = q => q === -32768 ? NaN : q === 0 ? 0 : Math.sign(q) * Math.pow(10, (Math.abs(q) - 1) / 3200 - 4);
async function loadBook() {
  const buf = await inflate(FH.book.z), n = FH.book.n, NF = FH.book.years.length, tot = n * 4 * NF;
  const v = new Int16Array(tot);
  for (let i = 0; i < tot; i++) { let q = buf[i] | (buf[tot + i] << 8); v[i] = q; }
  BOOK = { n, NF, get: (j, c, i) => dqq(v[(c * NF + i) * n + j]) };
}
const pending = {};
window.AGU_KS = { s(code, z) { if (pending[code]) { pending[code](z); delete pending[code]; } }, m() {} };
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
let KI = null;
async function loadIdx() { if (KI) return KI; await loadScript('assets/ks/index.js'); KI = window.AGU_KS_IDX; return KI; }
function splitK(r, s) {   // 与 tools/make_fenhong.py 的 split_k 相同
  const lo = r / 1.1, ok = x => x >= lo - 1e-9 && x <= r + 1e-6;
  let c = [Math.floor(r * 10 + 1e-6) / 10];
  if (isFinite(s) && s >= 1.04) {
    const h = Math.round(s * 10) / 10;
    if (Math.abs(s - h) < 0.003 && ok(h)) return h;
    const h2 = Math.round(s * 20) / 20;
    if (Math.abs(s - h2) < 0.006) c.push(h2);
    c.push(s);
  }
  c = c.filter(ok);
  if (c.length) return Math.max(...c);
  return isFinite(s) && s >= 1.04 ? Math.min(Math.round(s * 100) / 100, r) : Math.floor(r * 10 + 1e-6) / 10;
}
async function loadStockDy(code) {
  const idx = await loadIdx(), c = idx.co.find(x => x[0] === code);
  if (!c) return null;
  const z = await new Promise((res, rej) => { pending[code] = res; loadScript(`assets/ks/s/${code}.js`).catch(rej); });
  const buf = await inflate(z), a = c[3], b = c[4], n = b - a + 1; let off = 0; const V = {};
  for (const [key, kind, sc] of idx.vf) {
    const arr = new Float64Array(n);
    for (let i = 0; i < n; i++) { let q = buf[off + i] | (buf[off + n + i] << 8); if (q >= 32768) q -= 65536; arr[i] = q === -32768 ? NaN : kind === 'g' ? Math.pow(10, q / 2000) : kind === 'l' ? q / sc : q; }
    V[key] = arr; off += 2 * n;
  }
  off += idx.pf.length * n + 2 * idx.ny;
  const adj = new Float32Array(buf.slice(off, off + 4 * n).buffer);
  const dm = new Float64Array(n).fill(NaN), dy = new Array(NW).fill(NaN);
  const fac = new Float64Array(n), shs = new Float64Array(n);   // 停牌月份沿用停牌前的值
  for (let i = 0; i < n; i++) { const f = adj[i] / V.px[i], s = V.cap[i] / V.px[i]; fac[i] = isFinite(f) ? f : i ? fac[i - 1] : NaN; shs[i] = isFinite(s) ? s : i ? shs[i - 1] : NaN; }
  for (let i = 1; i < n; i++) {
    if (!isFinite(adj[i] / V.px[i])) continue;
    const r = fac[i] / fac[i - 1];
    if (!isFinite(r)) continue;
    const s3 = shs[Math.min(i + 2, n - 1)] / shs[i - 1];
    const bonus = (r >= 1.04 && isFinite(s3) && s3 >= 1.04) || (r >= 1.15 && !(isFinite(s3) && s3 < 1.02 && r < 1.25));
    const d = bonus ? Math.min(0.1, Math.max(0, 1 - splitK(r, s3) / r)) : 1 - 1 / r;
    dm[i] = d >= 0.0015 ? d : 0;
  }
  for (let i = 11; i < n; i++) { let s = 0, k = 0; for (let j = i - 11; j <= i; j++) if (isFinite(dm[j])) { s += dm[j]; k++; } if (k >= 9) dy[a + i] = s * 100; }
  return { a, b, dy };
}
const QUICK = [['601088', '中国神华'], ['600519', '贵州茅台'], ['601398', '工商银行'], ['000651', '格力电器'], ['600036', '招商银行'], ['300750', '宁德时代'], ['000002', '万科A']];
const coIdx = Object.fromEntries(CO.map((c, j) => [c[0], j]));
let CUR = null;
function jumpCo(code) { location.hash = 's=' + code; document.getElementById('chazhang').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
async function showCo(code) {
  const j = coIdx[code];
  if (j == null) { $('coHead').innerHTML = `<p>找不到这家公司（${esc(code)}）。</p>`; return; }
  $('coHead').innerHTML = '<p>正在读取……</p>';
  if (!BOOK) await loadBook();
  let ks = null; try { ks = await loadStockDy(code); } catch (e) { ks = null; }
  CUR = { j, code, ks }; $('coQ').value = '';
  drawCo();
}
function drawCo() {
  if (!CUR || !BOOK) return;
  const { j, code, ks } = CUR, Y = FH.book.years, NF = Y.length, c = CO[j];
  const fd = Y.map((_, i) => BOOK.get(j, 0, i)), ni = Y.map((_, i) => BOOK.get(j, 1, i)), iss = Y.map((_, i) => BOOK.get(j, 2, i)), cal = Y.map((_, i) => BOOK.get(j, 3, i));
  const sAt = s => secName(s);
  const ah = AH.find(r => r.j === j) || TW.ah.map(r => asObj(TW.cols, r)).find(r => r.j === j);
  const curDy = ks ? ks.dy[Math.min(LAST, ks.b)] : NaN;
  let streak = 0; for (let i = NF - 1; i >= 0 && fd[i] > 0; i--) streak++;
  const sumDiv = d3.sum(cal.filter(num)), sumIss = d3.sum(iss.filter(num)), sumNi = d3.sum(ni.filter(num));
  const listed = ym(c[2]), gone = c[3] < LAST ? `，${ym(c[3])}退市` : '';
  $('coHead').innerHTML = `<h4>${esc(c[1])}<small>${c[0]} · ${listed}起在图上${gone}</small></h4><p>近12个月股息率 <b>${num(curDy) ? curDy.toFixed(2) + '%' : '—'}</b>${ah ? `；H股 ${ah.h} 按${dayS(TW.date)}的价格股息率 <b>${x2(ah.yH)}%</b>，港股通扣税后 ${x2(ah.yH * (1 - ah.tax / 100))}%（A股溢价${pct0(ah.prem)}）` : ''}。截至${LASTFY}财年已连续分红 <b>${streak}</b> 年；${Y[0]}年以来实施的现金分红合计 <b>${yi(sumDiv)}</b>。 <a href="kanshu.html#s=${c[0]}">在“看数”里看全部指标</a></p>`;
  // 财年分红与净利润
  {
    const { svg, w, h } = svgIn($('pCoFy'), narrow() ? 210 : 240, '每个财年的现金分红与净利润');
    const m = { l: 46, r: 8, t: 18, b: 22 };
    const x = d3.scaleBand(Y.map(String), [m.l, w - m.r]).padding(0.22);
    const vals = fd.concat(ni).filter(num), mx = Math.max(1e-6, d3.max(vals)), mn = Math.min(0, d3.min(vals));
    const y = d3.scaleLinear([mn, mx * 1.15], [h - m.b, m.t]);
    for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(fmtYi(v).replace('.00', '')); }
    Y.forEach((yr, i) => {
      const xx = x(String(yr));
      if (num(fd[i]) && fd[i] > 0) svg.append('path').attr('d', colPath(xx, y(0), x.bandwidth(), y(0) - y(fd[i]))).attr('fill', cssv('--div'));
      if (num(fd[i]) && num(ni[i]) && ni[i] > 0 && fd[i] > 0 && (!narrow() || i % 2 === 0)) svg.append('text').attr('class', 'lab hp').style('font-size', '10.5px').attr('x', xx + x.bandwidth() / 2).attr('y', y(Math.max(fd[i], ni[i])) - 5).attr('text-anchor', 'middle').text(Math.round(fd[i] / ni[i] * 100) + '%');
      if (!narrow() || i % 2 === 0) svg.append('text').attr('class', 'tick').attr('x', xx + x.bandwidth() / 2).attr('y', h - 6).attr('text-anchor', 'middle').text(narrow() ? String(yr).slice(2) : yr);
    });
    svg.append('path').attr('d', d3.line().defined(num).x((_, i) => x(String(Y[i])) + x.bandwidth() / 2).y(v => y(v))(ni)).attr('fill', 'none').attr('stroke', cssv('--fg')).attr('stroke-width', 1.8);
    ni.forEach((v, i) => { if (num(v)) svg.append('circle').attr('cx', x(String(Y[i])) + x.bandwidth() / 2).attr('cy', y(v)).attr('r', 2.6).attr('fill', v < 0 ? cssv('--cinnabar') : cssv('--fg')); });
    nearest(svg, Y.map((_, i) => i), i => x(String(Y[i])) + x.bandwidth() / 2, i => y(num(fd[i]) ? Math.max(fd[i], num(ni[i]) ? ni[i] : 0) : 0), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
      i => `<div class="t">${Y[i]}财年</div>` + rows(['现金分红', num(fd[i]) ? yi(fd[i]) : '不在市', cssv('--div')], ['归母净利润', num(ni[i]) ? yi(ni[i]) : '—', cssv('--fg')], ['分红率', num(fd[i]) && ni[i] > 0 ? pct0(fd[i] / ni[i] * 100) : '—']));
  }
  // 累计
  {
    const yrs = Y.filter((_, i) => num(cal[i]) || num(iss[i])), i0 = Y.indexOf(yrs[0]);
    const cd = [], ci = []; let a = 0, b = 0;
    for (let i = i0; i < NF; i++) { a += num(cal[i]) ? cal[i] : 0; b += num(iss[i]) ? iss[i] : 0; cd.push(a); ci.push(b); }
    const YY = Y.slice(i0);
    const { svg, w, h } = svgIn($('pCoCum'), narrow() ? 180 : 200, '累计分红与累计从股东那里拿的钱');
    const m = { l: 46, r: 8, t: 12, b: 22 };
    const x = d3.scaleLinear([YY[0], YY[YY.length - 1] + 0.001], [m.l, w - m.r]), ext = d3.extent(cd.concat(ci, [0]));
    const y = d3.scaleLinear([ext[0], Math.max(ext[1], 1e-6) * 1.1], [h - m.b, m.t]);
    for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(fmtYi(v).replace('.00', '')); }
    YY.forEach((yr, i) => { if (!narrow() || i % 2 === 0) svg.append('text').attr('class', 'tick').attr('x', x(yr)).attr('y', h - 6).attr('text-anchor', 'middle').text(narrow() ? String(yr).slice(2) : yr); });
    for (const [arr, col] of [[ci, '--raise'], [cd, '--div']]) svg.append('path').attr('d', d3.line().x((_, i) => x(YY[i])).y(v => y(v))(arr)).attr('fill', 'none').attr('stroke', cssv(col)).attr('stroke-width', 2.4);
    nearest(svg, YY.map((_, i) => i), i => x(YY[i]), i => y(cd[i]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, i => `<div class="t">${YY[0]}–${YY[i]}年累计</div>` + rows(['现金分红', yi(cd[i]), cssv('--div')], ['从股东那里拿的钱', yiS(ci[i]), cssv('--raise')]));
  }
  // 股息率
  if (ks) lineDy($('pCoDy'), ks.dy, ks.a, ks.b); else $('pCoDy').innerHTML = '<p class="sub">读不到逐月数据。离线打开时，需要离线包里的 assets/ks 文件夹。</p>';
  const pays = Y.map((_, i) => num(fd[i]) && ni[i] > 0 ? fd[i] / ni[i] * 100 : NaN).filter(num);
  const ratio = sumIss > 0 ? sumDiv / sumIss : Infinity;
  $('sCo').innerHTML = `${Y[0]}年以来，${esc(c[1])}实施的现金分红合计${yi(sumDiv)}，同期从股东那里拿的钱（估算）${yiS(sumIss)}，${sumIss <= 0 ? '净额为负：回购、同一控制下的收购等减少的净资产，多于新募的钱' : ratio >= 1 ? `分出去的是拿进来的${ratio.toFixed(1)}倍` : `只分回了拿进来的${pct0(ratio * 100)}`}；同期净利润合计${yi(sumNi)}${pays.length ? `，分红率的中位数${pct0(d3.median(pays))}` : ''}。`;
}
function lineDy(el, dy, a, b) {
  const { svg, w, h } = svgIn(el, narrow() ? 160 : 180, '股息率');
  const m = { l: 36, r: 8, t: 10, b: 22 }, t0 = Math.max(a + 11, 12);
  if (b <= t0) { el.innerHTML = '<p class="sub">上市不满一年，还没有近12个月的股息率。</p>'; return; }
  const x = d3.scaleLinear([t0, b], [m.l, w - m.r]), mx = d3.max(dy.slice(t0, b + 1).concat(FH.mdy.slice(t0, b + 1)).filter(num)) || 1;
  const y = d3.scaleLinear([0, mx * 1.12], [h - m.b, m.t]);
  for (const v of y.ticks(4)) { svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('class', 'tick').attr('x', m.l - 5).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); }
  yearAxis(svg, x, h - m.b, t0, b, narrow() ? 4 : 2);
  for (const [arr, c, wd] of [[FH.mdy, '--fg-3', 1.4], [dy, '--div', 2.2]]) svg.append('path').attr('d', d3.line().defined((v, i) => num(v) && i >= t0 && i <= b).x((_, i) => x(i)).y(v => y(v))(arr)).attr('fill', 'none').attr('stroke', cssv(c)).attr('stroke-width', wd);
  nearest(svg, d3.range(t0, b + 1).filter(t => num(dy[t])), t => x(t), t => y(dy[t]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, t => `<div class="t">${ym(t)}末</div>` + rows(['这家公司', x2(dy[t]) + '%', cssv('--div')], ['全部A股中位数', x2(FH.mdy[t]) + '%', cssv('--fg-3')]));
}
async function initCo() {
  $('coChips').innerHTML = QUICK.map(([c, n]) => `<button class="chip" data-c="${c}">${n}</button>`).join('');
  $('coChips').querySelectorAll('button').forEach(b => b.onclick = () => { location.hash = 's=' + b.dataset.c; });
  const q = $('coQ'), box = $('suggest'); let hits = [], on = 0;
  const render = () => { box.hidden = !hits.length; box.innerHTML = hits.map((c, i) => `<button class="${i === on ? 'on' : ''}" data-c="${c[0]}">${esc(c[1])}<span>${c[0]}${c[5] ? ' · 曾用名 ' + esc(c[5]) : ''}</span></button>`).join(''); box.querySelectorAll('button').forEach(b => b.onmousedown = ev => { ev.preventDefault(); box.hidden = true; location.hash = 's=' + b.dataset.c; }); };
  q.oninput = () => {
    const s = q.value.trim().toLowerCase(); if (!s) { hits = []; render(); return; }
    hits = CO.filter(c => c[0].startsWith(s) || c[1].toLowerCase().includes(s) || (c[4] || '').split('|').some(p => p.startsWith(s)) || (c[5] && c[5].includes(s))).slice(0, 8); on = 0; render();
  };
  q.onkeydown = ev => { if (ev.key === 'ArrowDown') { on = Math.min(hits.length - 1, on + 1); render(); ev.preventDefault(); } else if (ev.key === 'ArrowUp') { on = Math.max(0, on - 1); render(); ev.preventDefault(); } else if (ev.key === 'Enter' && hits[on]) { box.hidden = true; location.hash = 's=' + hits[on][0]; } else if (ev.key === 'Escape') box.hidden = true; };
  q.onblur = () => setTimeout(() => box.hidden = true, 150);
  const h = new URLSearchParams(location.hash.slice(1));
  await showCo(h.get('s') && coIdx[h.get('s')] != null ? h.get('s') : '601088');
}
addEventListener('hashchange', () => { const c = new URLSearchParams(location.hash.slice(1)).get('s'); if (c && (!CUR || CUR.code !== c)) showCo(c); });

// ================================================================ 组装
function readTheme() { const a = document.documentElement.getAttribute('data-theme'); DARK = a ? a === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
function drawAll() {
  readTheme(); untip();
  drawHero(); drawZb(); drawJz(); drawHist(); drawPay(); drawHeat(); drawMulti(); drawStreak(); drawCut(); drawOver(); drawPayRet(); drawGroups(); drawHiDy(); drawAH(); drawHK();
  if (CUR) drawCo();
}
seg($('segZb'), ['实体公司', '银行、证券、保险', '全部'], 0, i => { zbMode = i; drawZb(); });
seg($('segSc'), FH.hist.map(p => `${p.a}–${p.b}`), scPer, i => { scPer = i; drawHist(); });
seg($('segHb'), ['一年', '三年'], hbH, i => { hbH = i; drawPayRet(); drawGroups(); });
seg($('segLd'), ['超过一年', '一个月到一年', '不满一个月'], 0, i => { ldMode = i; drawAH(); });
drawAll();
if ('DecompressionStream' in window) initCo();
else $('coHead').innerHTML = '<p>这个浏览器太旧，解不开压缩的数据。请用较新的 Chrome、Edge、Safari（16.4 以上）或 Firefox（113 以上）。</p>';
let rzT = null, lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rzT); rzT = setTimeout(drawAll, 150); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawAll);
new MutationObserver(drawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
