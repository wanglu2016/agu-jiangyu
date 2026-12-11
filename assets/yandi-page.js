/* “烟蒂股”页面脚本。数据：yandi.js（由 tools/make_yandi.py 从看数、地图和港股快照算出）。 */
"use strict";
// ================================================================ 数据
const YD = window.AGU_YD;
const MON = YD.months, NW = MON.length, LAST = NW - 1;
const SECT = YD.sec.map(([k, n], i) => ({ i, k, n }));
const CO = YD.co;
const FINK = new Set(['bank', 'broker', 'insur']), ESTK = new Set(['estate', 'build', 'bmat', 'steel']);
const grpOf = s => (s == null || s === 255 || !SECT[s]) ? 2 : FINK.has(SECT[s].k) ? 0 : ESTK.has(SECT[s].k) ? 1 : 2;
const GRPV = ['--c3', '--c4', '--c1'];
const secName = s => (s == null || s === 255 || !SECT[s]) ? '—' : SECT[s].n;
const isFinS = s => s != null && SECT[s] && FINK.has(SECT[s].k);
const isEstS = s => s != null && SECT[s] && SECT[s].k === 'estate';
const byCode = new Map(CO.map((c, j) => [c[0], j]));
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

// ================================================================ 页首
function drawHero() {
  const H = narrow() ? 230 : 290;
  const { svg, w, h } = svgIn($('pHero'), H, '每个月末市值低于净资产的A股家数');
  const m = { l: 38, r: 14, t: 18, b: 26 };
  const n = YD.hero.n, tot = YD.hero.tot, share = n.map((v, i) => v / tot[i] * 100);
  const x = d3.scaleLinear([0, LAST], [m.l, w - m.r]);
  const y = d3.scaleLinear([0, Math.ceil(d3.max(share) / 2) * 2 + 1], [h - m.b, m.t]);
  for (const v of y.ticks(4)) {
    svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%');
  }
  yearAxis(svg, x, h - m.b, 0, LAST, narrow() ? 4 : 2);
  const ember = cssv('--ember');
  svg.append('path').attr('d', d3.area().x((_, i) => x(i)).y0(y(0)).y1(v => y(v)).curve(d3.curveMonotoneX)(share)).attr('fill', ember).attr('opacity', 0.18);
  svg.append('path').attr('d', d3.line().x((_, i) => x(i)).y(v => y(v)).curve(d3.curveMonotoneX)(share)).attr('fill', 'none').attr('stroke', ember).attr('stroke-width', 2);
  const iMin = d3.minIndex(n), iMax = d3.maxIndex(share);
  const mark = (i, text, dy, anchor) => {
    svg.append('circle').attr('cx', x(i)).attr('cy', y(share[i])).attr('r', 3.5).attr('fill', ember);
    svg.append('text').attr('class', 'lab hp').attr('x', x(i)).attr('y', y(share[i]) + dy).attr('text-anchor', anchor).text(text);
  };
  mark(iMin, `${ym(iMin)} ${n[iMin]}家`, -10, 'middle');
  if (iMax !== LAST) mark(iMax, `${ym(iMax)} ${n[iMax]}家`, -10, iMax > LAST * 0.8 ? 'end' : 'middle');
  mark(LAST, `${n[LAST]}家`, -10, 'end');
  nearest(svg, d3.range(NW), i => x(i), i => y(share[i]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    i => `<div class="t">${ym(i)}末</div>` + rows(['破净的公司', `${n[i]} 家`], ['参照公司', `${cnt(tot[i])} 家`], ['占家数', pct1(share[i])], ['占市值', pct1(YD.hero.capsh[i])]));
  $('heroNote').innerHTML = `${tLast}末，<b>${n[LAST]}</b>家A股的市值低于净资产，占参照公司的<b>${pct1(share[LAST])}</b>，市值却占<b>${pct0(YD.hero.capsh[LAST])}</b>。最少的时候（${ym(iMin)}末）${n[iMin] ? `只有<b>${n[iMin]}</b>家` : '<b>一家都没有</b>'}。`;
}
$('hDay').textContent = dayS(YD.day);
$('hHk').textContent = dayS(YD.ah.date);
$('fHk').textContent = dayS(YD.ah.date);

// ================================================================ 第一章 · 壳
const EVENTS = [['2016-09', '借壳新规'], ['2019-07', '科创板'], ['2020-08', '创业板注册制'], ['2023-02', '全面注册制'], ['2024-04', '新“国九条”']];
function drawKe() {
  const H = narrow() ? 250 : 300;
  const { svg, w, h } = svgIn($('pKe'), H, '亏损公司和全部公司的市净率中位数');
  const m = { l: 34, r: 16, t: 30, b: 26 };
  const L = YD.ke.lossPB, A = YD.ke.allPB;
  const x = d3.scaleLinear([0, LAST], [m.l, w - m.r]);
  const y = d3.scaleLinear([0, Math.ceil(d3.max(L.concat(A)) + 0.5)], [h - m.b, m.t]);
  for (const v of y.ticks(5)) {
    svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '倍');
  }
  svg.append('line').attr('class', 'zero').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(1)).attr('y2', y(1)).attr('stroke-dasharray', '4 3');
  svg.append('text').attr('class', 'lab dim hp').attr('x', w - m.r).attr('y', y(1) - 5).attr('text-anchor', 'end').text('1倍：市值 = 净资产');
  yearAxis(svg, x, h - m.b, 0, LAST, narrow() ? 4 : 2);
  EVENTS.forEach(([mo, name], k) => {
    const t = MON.indexOf(mo); if (t < 0) return;
    svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t - 4 + (k % 2) * 12).attr('y2', h - m.b).attr('stroke', cssv('--line-2')).attr('stroke-dasharray', '2 3');
    if (!narrow() || k % 2 === 0) svg.append('text').attr('class', 'lab dim hp').attr('x', x(t) + 3).attr('y', m.t - 8 + (k % 2) * 12).text(name);
  });
  const line = (arr, c, wd) => svg.append('path').attr('d', d3.line().defined(num).x((_, i) => x(i)).y(v => y(v)).curve(d3.curveMonotoneX)(arr)).attr('fill', 'none').attr('stroke', c).attr('stroke-width', wd);
  line(A, cssv('--fg-3'), 1.6); line(L, cssv('--c1'), 2.2);
  nearest(svg, d3.range(NW), i => x(i), i => y(L[i]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    i => `<div class="t">${ym(i)}末</div>` + rows(['亏损公司的市净率中位数', x2(L[i]) + ' 倍', cssv('--c1')], ['全部公司的市净率中位数', x2(A[i]) + ' 倍', cssv('--fg-3')], ['亏损公司', cnt(YD.ke.nloss[i]) + ' 家'], ['其中破净', pct0(YD.ke.loss1[i])]));
  $('sKe').innerHTML = `${tLast}末，最近一年亏损的公司有${cnt(YD.ke.nloss[LAST])}家，它们的市净率中位数是<b>${x2(L[LAST])}倍</b>，全部公司是${x2(A[LAST])}倍；亏损公司里只有<b>${pct0(YD.ke.loss1[LAST])}</b>破净。在格雷厄姆的美国，烟蒂多是没人理会的小公司；在A股，最便宜的反倒是大银行、大央企，小而亏的公司常常最贵。人们买的不是净资产，是“也许会变”的彩票。`;
  const t15 = MON.indexOf('2015-05');
  $('tKe1').innerHTML = `${ym(t15)}末，全部参照公司里只有<b>${YD.hero.n[t15]}</b>家市值低于净资产。原因不在公司有多好，而在上市资格稀缺：排队上市要好几年，一家上市公司哪怕主业不行，也能卖给想上市的企业“借壳”。清华大学经管学院的一项研究估算，2015年平均每个壳值86亿元（<a href="https://www.sem.tsinghua.edu.cn/__local/4/88/76/FE486BEC7991A0F4E0883177D0C_85AC5275_5CDF6.pdf?e=.pdf" target="_blank" rel="noopener">论文</a>）。`;
}
function drawDelist() {
  const D = YD.ke.delist, H = narrow() ? 200 : 220;
  const { svg, w, h } = svgIn($('pDelist'), H, '每年离开地图的公司');
  const m = { l: 30, r: 8, t: 16, b: 24 };
  const x = d3.scaleBand(D.map(d => d[0]), [m.l, w - m.r]).padding(0.22);
  const y = d3.scaleLinear([0, d3.max(D, d => d[1]) * 1.12], [h - m.b, m.t]);
  for (const v of y.ticks(4)) {
    svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v);
  }
  const every = narrow() ? 5 : 2;
  D.forEach(([yr, c]) => {
    svg.append('path').attr('d', colPath(x(yr), y(0), x.bandwidth(), y(0) - y(c))).attr('fill', yr >= 2020 ? cssv('--ember') : cssv('--mute'));
    const lastY = D[D.length - 1][0];
    if (yr % every === 0 || (yr === lastY && lastY % every >= (narrow() ? 3 : 1))) svg.append('text').attr('class', 'tick').attr('x', x(yr) + x.bandwidth() / 2).attr('y', h - m.b + 15).attr('text-anchor', 'middle').text(yr);
    if (c >= 30) svg.append('text').attr('class', 'lab hp').attr('x', x(yr) + x.bandwidth() / 2).attr('y', y(c) - 4).attr('text-anchor', 'middle').style('font-size', '11px').text(c);
  });
  nearest(svg, D, d => x(d[0]) + x.bandwidth() / 2, d => y(d[1]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    d => `<div class="t">${d[0]}年</div>` + rows(['离开地图的公司', d[1] + ' 家']));
  const pre = D.filter(d => d[0] <= 2018), peak = D.filter(d => d[0] >= 2022 && d[0] <= 2024);
  $('dlEnd').textContent = `${ymS(YD.ke.delistEnd)}为止`;
  $('sDelist').innerHTML = `2019年以前，每年离开地图的公司不超过<b>${d3.max(pre, d => d[1])}</b>家；2022–2024年每年<b>${d3.min(peak, d => d[1])}–${d3.max(peak, d => d[1])}</b>家。2024年10月30日起，沪深主板公司连续20个交易日总市值低于5亿元就会退市（<a href="https://m.gelonghui.com/p/1556821" target="_blank" rel="noopener">格隆汇</a>），股价连续20个交易日低于1元也会退市。烟蒂多了，归零的烟蒂也多了：以前垫在下面的壳，没了。`;
}

// ================================================================ 第二章 · 两种
const NOW = YD.now.rows.map(r => asObj(YD.now.cols, r));
let secPick = null;
function drawNow() {
  const H = narrow() ? 340 : 420;
  const { svg, w, h } = svgIn($('pNow'), H, '今天破净的公司：市净率和回报率');
  const m = { l: 40, r: 14, t: 14, b: 34 };
  const x = d3.scaleLinear([0, 1], [m.l, w - m.r]);
  const y = d3.scaleLinear([-32, 32], [h - m.b, m.t]).clamp(true);
  const rr = d3.scaleSqrt([0, d3.max(NOW, d => d.cap)], [1.6, narrow() ? 18 : 26]);
  svg.append('rect').attr('x', m.l).attr('width', w - m.r - m.l).attr('y', y(32)).attr('height', y(8) - y(32)).attr('fill', cssv('--malachite')).attr('opacity', 0.06);
  svg.append('rect').attr('x', m.l).attr('width', w - m.r - m.l).attr('y', y(0)).attr('height', y(-32) - y(0)).attr('fill', cssv('--cinnabar')).attr('opacity', 0.06);
  for (const v of [-30, -20, -10, 0, 10, 20, 30]) {
    svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%');
  }
  for (const v of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - m.b + 16).attr('text-anchor', 'middle').text(v.toFixed(1) + '倍');
  }
  svg.append('text').attr('class', 'tick').attr('x', w - m.r).attr('y', h - 2).attr('text-anchor', 'end').text('市净率 →');
  svg.append('text').attr('class', 'quad').attr('x', w - m.r - 4).attr('y', y(30)).attr('text-anchor', 'end').text('还在冒烟 · 回报率8%以上');
  svg.append('text').attr('class', 'quad').attr('x', w - m.r - 4).attr('y', y(4) + 4).attr('text-anchor', 'end').text('快熄了 · 0–8%');
  svg.append('text').attr('class', 'quad').attr('x', w - m.r - 4).attr('y', y(-28)).attr('text-anchor', 'end').text('在烧 · 亏损');
  svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(8)).attr('y2', y(8)).attr('stroke-dasharray', '4 3');
  const pts = NOW.filter(d => num(d.roe)).sort((a, b) => b.cap - a.cap);
  const on = d => secPick == null || d.sec === secPick;
  svg.append('g').selectAll('circle').data(pts).join('circle')
    .attr('cx', d => x(d.pb)).attr('cy', d => y(d.roe)).attr('r', d => rr(d.cap))
    .attr('fill', d => cssv(GRPV[grpOf(d.sec)])).attr('fill-opacity', d => on(d) ? 0.55 : 0.07)
    .attr('stroke', d => cssv(GRPV[grpOf(d.sec)])).attr('stroke-opacity', d => on(d) ? 0.9 : 0.12).attr('stroke-width', 0.8);
  const lab = pts.filter(on).slice(0, narrow() ? 5 : 9).map(d => ({ x: x(d.pb), y: y(d.roe), r: rr(d.cap), text: CO[d.j][1], bold: true }));
  placeLabels(svg, lab, { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, pts.filter(on).slice(0, 40).map(d => ({ x: x(d.pb), y: y(d.roe), r: rr(d.cap) })));
  nearest(svg, pts.filter(on), d => x(d.pb), d => y(d.roe), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    d => `<div class="t">${esc(CO[d.j][1])} <span class="s">${CO[d.j][0]}</span></div><div class="s">${secName(d.sec)}</div>` +
      rows(['市净率', x2(d.pb) + ' 倍'], ['回报率（最近一年）', pct1(d.roe)], ['五年平均回报率', pct1(d.roe5)], ['市值', fmtYi(d.cap)],
        ['财报疑点', d.flag == null ? '—' : d.flag + ' 个'], ['资产负债率', num(d.lev) ? d.lev + '%' : '—']),
    d => { location.href = `kanshu.html#s=${CO[d.j][0]}&d=${MON[LAST]}&k=pb,roe,roe5,cash,lev,flag`; });
  const tot = YD.hero.tot[LAST], capAll = d3.sum(YD.now.sec, r => r[4]), capB = d3.sum(NOW, d => d.cap);
  const bank = YD.now.sec[SECT.findIndex(s => s.k === 'bank')];
  const capBank = d3.sum(NOW.filter(d => SECT[d.sec] && SECT[d.sec].k === 'bank'), d => d.cap);
  const small = NOW.filter(d => d.cap < 50).length, loss = NOW.filter(d => d.roe < 0).length, smoke = NOW.filter(d => d.roe >= 8).length;
  $('nowSub').textContent = `${tLast}末，参照公司里市净率低于1的${NOW.length}家；悬停看名字，点一下去“看数”查它的全部指标。`;
  $('nowTiles').innerHTML = [[`${NOW.length}家`, `破净，占参照公司的${pct1(NOW.length / tot * 100)}`], [pct0(capB / capAll * 100), `破净公司占参照公司的市值`],
    [`${bank[1]}/${bank[2]}`, '上市银行里破净的'], [`${smoke}家`, '回报率8%以上（还在冒烟）'], [`${loss}家`, '最近一年亏损（在烧）']]
    .map(([v, k]) => `<div class="tile"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  $('tLz1').innerHTML = `${tLast}末，${NOW.length}家公司破净，只占参照公司的${pct1(NOW.length / tot * 100)}，市值却占${pct0(capB / capAll * 100)}：${bank[2]}家上市银行里有${bank[1]}家破净，它们的市值就占了全部破净公司的<b>${pct0(capBank / capB * 100)}</b>。另一头，市值50亿以下的破净公司有<b>${small}</b>家，占破净家数的${pct0(small / NOW.length * 100)}。`;
}
function drawSec() {
  const S = YD.now.sec.filter(r => r[1] > 0).sort((a, b) => b[1] / b[2] - a[1] / a[2]);
  const rowH = 22, H = S.length * rowH + 10;
  const { svg, w } = svgIn($('pSec'), H, '每个行业破净的比例');
  const lw = narrow() ? 90 : 118, rw = narrow() ? 92 : 150;
  const x = d3.scaleLinear([0, 1], [lw, w - rw]);
  S.forEach((r, i) => {
    const [s, nb, nt, cb] = r, yy = 4 + i * rowH, on = secPick == null || secPick === s;
    const g = svg.append('g').style('cursor', 'pointer').attr('tabindex', 0).attr('role', 'button').attr('aria-label', `${secName(s)}：${nb}/${nt}家破净`)
      .on('click keydown', ev => { if (ev.type === 'keydown' && ev.key !== 'Enter') return; secPick = secPick === s ? null : s; drawNow(); drawSec(); });
    g.append('rect').attr('x', 0).attr('y', yy - 2).attr('width', w).attr('height', rowH).attr('fill', secPick === s ? cssv('--band') : 'transparent');
    g.append('text').attr('class', 'lab').attr('x', lw - 8).attr('y', yy + 13).attr('text-anchor', 'end').attr('opacity', on ? 1 : 0.45).text(secName(s));
    g.append('rect').attr('x', x(0)).attr('y', yy + 4).attr('width', x(1) - x(0)).attr('height', 11).attr('rx', 2).attr('fill', cssv('--panel-2'));
    g.append('path').attr('d', barPath(x(0), yy + 4, Math.max(3, x(nb / nt) - x(0)), 11)).attr('fill', cssv(GRPV[grpOf(s)])).attr('opacity', on ? 0.85 : 0.3);
    g.append('text').attr('class', 'lab dim').attr('x', w - rw + 8).attr('y', yy + 13).text(`${nb}/${nt}${narrow() ? '' : ' · ' + fmtYi(cb)}`);
  });
  const top = S.slice(0, 6).map(r => `${secName(r[0])}${pct0(r[1] / r[2] * 100)}`).join('、');
  const none = YD.now.sec.filter(r => r[2] >= 50 && r[1] / r[2] < 0.03).map(r => secName(r[0]));
  $('sSec').innerHTML = `破净比例最高的是${top}；${none.slice(0, 5).join('、')}这些行业几乎没有烟蒂。烟蒂扎堆的地方，正是被利率、地产和产能周期磨了好几年的行业。`;
}

// ================================================================ 第三章 · 命运
const FATE_KEYS = Object.keys(YD.fate).filter(k => k >= '2016-05' && k <= '2023-05');
let fateMo = '2020-05', fateFin = false;
function fateRows() { return YD.fate[fateMo].rows.map(r => asObj(YD.fateCols, r)).filter(d => fateFin || !isFinS(d.sec)); }
function drawFate() {
  const R = fateRows(), all = YD.fate[fateMo].all, t0 = MON.indexOf(fateMo);
  const live = R.filter(d => !d.gone && num(d.roe0) && num(d.roeNow));
  const H = narrow() ? 340 : 420;
  const { svg, w, h } = svgIn($('pFate'), H, '破净公司此后回报率的变化与含分红回报');
  const m = { l: 44, r: 14, t: 14, b: 34 };
  const x = d3.scaleLinear([-30, 30], [m.l, w - m.r]).clamp(true);
  const y = d3.scaleLog([0.08, 12], [h - m.b, m.t]).clamp(true);
  const rr = d3.scaleSqrt([0, d3.max(R, d => d.cap0) || 1], [1.8, narrow() ? 16 : 22]);
  for (const v of [0.1, 0.2, 0.5, 1, 2, 5, 10]) {
    svg.append('line').attr('class', v === 1 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text('×' + v);
  }
  for (const v of [-30, -20, -10, 0, 10, 20, 30]) {
    svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('y1', m.t).attr('y2', h - m.b).attr('x1', x(v)).attr('x2', x(v));
    svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - m.b + 16).attr('text-anchor', 'middle').text((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v));
  }
  svg.append('text').attr('class', 'tick').attr('x', w - m.r).attr('y', h - 2).attr('text-anchor', 'end').text('回报率此后变化（百分点）→');
  svg.append('text').attr('class', 'tick').attr('x', m.l).attr('y', h - 2).text('← 生意变差');
  svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(all)).attr('y2', y(all)).attr('stroke', cssv('--fg-3')).attr('stroke-dasharray', '5 4');
  svg.append('text').attr('class', 'lab dim hp').attr('x', m.l + 4).attr('y', y(all) - 5).text(`全部A股（等权）${xm(all)}`);
  const pts = live.slice().sort((a, b) => b.cap0 - a.cap0);
  const col = d => d.pbNow >= 1 ? cssv('--malachite') : cssv('--c1');
  svg.append('g').selectAll('circle').data(pts).join('circle')
    .attr('cx', d => x(d.roeNow - d.roe0)).attr('cy', d => y(d.tr)).attr('r', d => rr(d.cap0))
    .attr('fill', col).attr('fill-opacity', 0.5).attr('stroke', col).attr('stroke-width', 0.8);
  placeLabels(svg, pts.slice(0, narrow() ? 5 : 9).map(d => ({ x: x(d.roeNow - d.roe0), y: y(d.tr), r: rr(d.cap0), text: CO[d.j][1], bold: true })),
    { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, pts.slice(0, 40).map(d => ({ x: x(d.roeNow - d.roe0), y: y(d.tr), r: rr(d.cap0) })));
  nearest(svg, pts, d => x(d.roeNow - d.roe0), d => y(d.tr), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    d => `<div class="t">${esc(CO[d.j][1])} <span class="s">${CO[d.j][0]}</span></div><div class="s">${secName(d.sec)} · ${ym(t0)}末市值 ${fmtYi(d.cap0)}</div>` +
      rows(['市净率', `${x2(d.pb0)} → ${x2(d.pbNow)}`], ['回报率', `${pct1(d.roe0)} → ${pct1(d.roeNow)}`], ['含分红回报', xm(d.tr)]));
  const gone = R.filter(d => d.gone).length, back = live.filter(d => d.pbNow >= 1).length;
  $('fateSub').innerHTML = `${ym(t0)}末破净的${R.length}家（${fateFin ? '含' : '不含'}银行、证券、保险）：到今天含分红回报的中位数是<b>${xm(median(R.map(d => d.tr)))}</b>，全部A股（等权）${xm(all)}；${back}家市净率回到1以上${gone ? `，${gone}家已离开地图（灰色不画）` : ''}。`;
  const grp = [['回报率升了3个百分点以上', d => d.roeNow - d.roe0 >= 3], ['变化不到3个百分点', d => Math.abs(d.roeNow - d.roe0) < 3], ['降了3个百分点以上', d => d.roeNow - d.roe0 <= -3]]
    .map(([k, f]) => { const g = live.filter(f); return [k, g.length, median(g.map(d => d.tr)), g.length ? g.filter(d => d.tr < 1).length / g.length * 100 : NaN]; });
  $('sFate').innerHTML = `这一年的起点：` + grp.map(([k, n, md, lose]) => `${k}的<b>${n}</b>家，回报中位数${xm(md)}，${pct0(lose)}亏钱`).join('；') + '。';
  // 表：最大的十二家非金融
  const big = YD.fate[fateMo].rows.map(r => asObj(YD.fateCols, r)).filter(d => !isFinS(d.sec)).sort((a, b) => b.cap0 - a.cap0).slice(0, 12);
  $('fateTab').innerHTML = `<thead><tr><th>公司</th><th class="l">行业</th><th>当时市值</th><th>市净率 当时→今天</th><th>回报率 当时→今天</th><th>含分红回报</th></tr></thead><tbody>` +
    big.map(d => `<tr><td><a class="co" href="kanshu.html#s=${CO[d.j][0]}&d=${MON[LAST]}&k=pb,roe,roe5,cash,lev,flag">${esc(CO[d.j][1])}</a></td><td class="l">${secName(d.sec)}</td><td>${fmtYi(d.cap0)}</td>` +
      `<td>${x2(d.pb0)} → ${d.gone ? '已离开' : x2(d.pbNow)}</td><td>${pct1(d.roe0)} → ${d.gone ? '—' : pct1(d.roeNow)}</td><td class="${d.tr >= 1 ? 'pos' : 'neg'}"><span class="${d.tr >= 1 ? 'pos' : 'neg'}">${xm(d.tr)}</span></td></tr>`).join('') + '</tbody>';
}
function initFate() {
  const i0 = FATE_KEYS.indexOf(fateMo);
  seg($('segFate'), FATE_KEYS.map(k => k.slice(0, 4) + (narrow() ? '' : '年')), i0, i => { fateMo = FATE_KEYS[i]; drawFate(); });
  $('fateFin').onclick = () => { fateFin = !fateFin; $('fateFin').setAttribute('aria-pressed', fateFin); drawFate(); };
  const S = YD.fateSum;
  $('tMy1').innerHTML = `把2014–2021年每年5月的破净公司合在一起看：此后回报率升了3个百分点以上的${cnt(S.up[0])}次，含分红回报的中位数是<b>${xm(S.up[1])}</b>，只有${pct0(S.up[2])}亏钱；降了3个百分点以上的${cnt(S.down[0])}次，中位数<b>${xm(S.down[1])}</b>，${pct0(S.down[2])}亏钱。买入时的市净率决定你付多少，此后的回报率决定你拿到多少。`;
}

// ================================================================ 第四章 · 一筐
const BK = YD.basket;
const BKC = { all: '--fg-3', pb1: '--c1', pb1x: '--c4', est: '--c3', smoke: '--malachite', small: '--gold', pess: '--c1' };
const BKSHOW = new Set(['all', 'pb1', 'pb1x', 'est']);
const BK_OPT = ['pb1', 'pb1x', 'est', 'smoke', 'small', 'pess'];
let exKey = 'pb1';
const T_BK0 = MON.indexOf(BK.m0);
function initBasket() {
  $('bkChips').innerHTML = BK.keys.filter(k => k !== 'miss').map(k => `<button class="chip" data-k="${k}" aria-pressed="${BKSHOW.has(k)}" ${k === 'all' ? 'disabled' : ''}><i style="display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:6px;vertical-align:3px;background:var(${BKC[k]})${k === 'pess' ? ';opacity:.55' : ''}"></i>${BK.names[BK.keys.indexOf(k)]}</button>`).join('');
  $('bkChips').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.k; if (BKSHOW.has(k)) BKSHOW.delete(k); else BKSHOW.add(k); b.setAttribute('aria-pressed', BKSHOW.has(k)); drawBasket(); });
  const exParent = $('pEx').parentNode, box = document.createElement('div'); box.className = 'ctl'; box.innerHTML = '<span>看</span><span class="seg" id="segEx"></span>';
  exParent.insertBefore(box, $('exSub'));
  const opts = ['pb1', 'pb1x', 'est', 'smoke', 'small'];
  seg($('segEx'), opts.map(k => ({ pb1: '破净', pb1x: '去掉地产', est: '地产', smoke: '还在冒烟', small: '50亿以下' }[k])), 0, i => { exKey = opts[i]; drawEx(); });
}
function drawBasket() {
  const H = narrow() ? 280 : 340;
  const { svg, w, h } = svgIn($('pBasket'), H, '每年买一筐的累计回报');
  const m = { l: 40, r: narrow() ? 56 : 120, t: 14, b: 26 };
  const n = BK.path.all.length, t1 = T_BK0 + n - 1;
  const keys = BK.keys.filter(k => BKSHOW.has(k));
  const vals = keys.flatMap(k => BK.path[k]);
  const x = d3.scaleLinear([T_BK0, t1], [m.l, w - m.r]);
  const y = d3.scaleLog([Math.min(0.5, d3.min(vals) * 0.92), Math.max(2.5, d3.max(vals) * 1.08)], [h - m.b, m.t]);
  for (const v of [0.5, 0.7, 1, 1.5, 2, 3, 4]) {
    if (v < y.domain()[0] || v > y.domain()[1]) continue;
    svg.append('line').attr('class', v === 1 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text('×' + v);
  }
  yearAxis(svg, x, h - m.b, T_BK0, t1, narrow() ? 2 : 1);
  BK.yrs.forEach(mo => { const t = MON.indexOf(mo); svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', h - m.b).attr('stroke', cssv('--line')).attr('stroke-dasharray', '1 3'); });
  const ends = [];
  for (const k of keys) {
    const p = BK.path[k];
    svg.append('path').attr('d', d3.line().x((_, i) => x(T_BK0 + i)).y(v => y(v))(p)).attr('fill', 'none').attr('stroke', cssv(BKC[k]))
      .attr('stroke-width', k === 'all' ? 2 : k === 'pb1' ? 2.6 : 1.8).attr('stroke-dasharray', k === 'pess' ? '6 4' : null).attr('opacity', k === 'pess' ? 0.8 : 1);
    ends.push({ k, y: y(p[n - 1]), v: p[n - 1] });
  }
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  for (const e of ends) svg.append('text').attr('class', 'lab hp b').attr('x', w - m.r + 6).attr('y', e.y + 4).attr('fill', cssv(BKC[e.k])).style('fill', cssv(BKC[e.k]))
    .text(narrow() ? xm(e.v) : `${xm(e.v)} ${{ all: '全部A股', pb1: '破净', pb1x: '去掉地产', est: '地产', smoke: '冒烟', small: '50亿以下', pess: '悲观口径' }[e.k]}`);
  nearest(svg, d3.range(n), i => x(T_BK0 + i), i => y(BK.path.pb1[i] || 1), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    i => `<div class="t">${ym(T_BK0 + i)}末</div>` + rows(...keys.map(k => [BK.names[BK.keys.indexOf(k)], xm(BK.path[k][i]), cssv(BKC[k])])));
  const P = BK.path, last = n - 1, ex = BK.ex.pb1.filter(num);
  const wins = ex.filter(v => v > 0).length, worst = d3.minIndex(BK.ex.pb1.map(v => num(v) ? v : 99));
  $('sBasket').innerHTML = `${ym(T_BK0)}末到${tLast}末，破净一筐变成<b>${xm(P.pb1[last])}</b>，全部A股（等权）${xm(P.all[last])}；去掉地产${xm(P.pb1x[last])}，只买地产${xm(P.est[last])}。${CNN[BK.yrs.length] || BK.yrs.length}个持有期里有<b>${wins}</b>个跑赢，输的时候输得很重：${ymS(BK.yrs[worst])}起的一年，比全部A股少赚${Math.abs(BK.ex.pb1[worst]).toFixed(1)}个百分点。`;
  $('tYk1').innerHTML = `从2018年5月起每年买一筐破净公司，到今天是${xm(P.pb1[last])}，比全部A股的${xm(P.all[last])}多一截；但要扛得住${ymS(BK.yrs[worst])}那样的一年。`;
}
function drawEx() {
  const E = BK.ex[exKey], Nn = BK.n[exKey], yrs = BK.yrs;
  const H = narrow() ? 190 : 210;
  const { svg, w, h } = svgIn($('pEx'), H, '逐年超额');
  const m = { l: 40, r: 8, t: 16, b: 24 };
  const x = d3.scaleBand(yrs, [m.l, w - m.r]).padding(0.25);
  const ext = Math.max(10, d3.max(E.filter(num).map(Math.abs)) * 1.15);
  const y = d3.scaleLinear([-ext, ext], [h - m.b, m.t]);
  for (const v of y.ticks(4)) {
    svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v));
  }
  yrs.forEach((mo, i) => {
    const v = E[i];
    svg.append('text').attr('class', 'tick').attr('x', x(mo) + x.bandwidth() / 2).attr('y', h - m.b + 15).attr('text-anchor', 'middle').text(narrow() ? mo.slice(2, 4) : mo.slice(0, 4));
    if (!num(v)) return;
    svg.append('path').attr('d', colPath(x(mo), y(0), x.bandwidth(), y(0) - y(v))).attr('fill', v >= 0 ? cssv('--malachite') : cssv('--cinnabar')).attr('opacity', 0.85);
    svg.append('text').attr('class', 'lab hp').style('font-size', '11px').attr('x', x(mo) + x.bandwidth() / 2).attr('y', v >= 0 ? y(v) - 4 : y(v) + 12).attr('text-anchor', 'middle').text(sgn(v));
  });
  nearest(svg, yrs.map((mo, i) => i), i => x(yrs[i]) + x.bandwidth() / 2, i => y(E[i] || 0), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    i => `<div class="t">${ymS(yrs[i])}末买入，持有${i === yrs.length - 1 ? '到' + tLast + '末' : '一年'}</div>` + rows(['比全部A股多赚', num(E[i]) ? sgn(E[i]) + ' 个百分点' : '—'], ['筐里的公司', Nn[i] + ' 家']));
  $('exSub').textContent = `${BK.names[BK.keys.indexOf(exKey)]}：每个持有期比全部A股（等权）多赚的百分点；最后一期从${ymS(yrs[yrs.length - 1])}持有到${tLast}末。筐里每年${d3.min(Nn)}–${d3.max(Nn)}家。`;
}
let distH = '12';
function drawDist() {
  const D = YD.dist[distH];
  const H = narrow() ? 220 : 250;
  const { svg, w, h } = svgIn($('pDist'), H, '单只与一筐的超额分布');
  const m = { l: 36, r: 10, t: 10, b: 28 };
  const bins = D.bins, lo = -100, hi = distH === '12' ? 150 : 250;
  const ns = d3.sum(D.single), nb = d3.sum(D.basket);
  const S = D.single.map(v => v / ns * 100), B = D.basket.map(v => v / nb * 100);
  const x = d3.scaleLinear([lo, hi], [m.l, w - m.r]);
  const y = d3.scaleLinear([0, d3.max(B.concat(S)) * 1.08], [h - m.b, m.t]);
  for (const v of y.ticks(4)) {
    svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%');
  }
  for (let v = lo; v <= hi; v += 50) svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - m.b + 15).attr('text-anchor', 'middle').text((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%');
  const bw = x(bins[1]) - x(bins[0]);
  bins.slice(0, -1).forEach((b0, i) => {
    if (b0 < lo || b0 >= hi) return;
    svg.append('rect').attr('x', x(b0) + 0.5).attr('width', bw - 1).attr('y', y(S[i])).attr('height', y(0) - y(S[i])).attr('fill', cssv('--mute')).attr('opacity', 0.75);
    svg.append('rect').attr('x', x(b0) + bw * 0.22).attr('width', bw * 0.56).attr('y', y(B[i])).attr('height', y(0) - y(B[i])).attr('fill', cssv('--c1')).attr('opacity', 0.85);
  });
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', h - m.b).attr('stroke', cssv('--fg')).attr('stroke-width', 1.2);
  svg.append('text').attr('class', 'lab dim hp').attr('x', x(0) + 5).attr('y', m.t + 10).text('← 跑输  跑赢 →');
  const s = D.s, b = D.b;
  $('distTiles').innerHTML = [[pct1(s.win), '单支：跑赢的比例'], [sgnp(s.med), '单支：中位数'], [pct1(b.win), '一筐：跑赢的比例'], [sgnp(b.med), '一筐：中位数'], [sgnp(s.mean), '两者的平均都约是']]
    .map(([v, k]) => `<div class="tile"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  $('distSub').textContent = `${ymS(D.m0)}以来、破净至少30家的${D.months}个月，每个月随手捡100支、捡100筐（每筐30支），持有${distH === '12' ? '一年' : '三年'}；横轴是比同期全部A股多赚多少。平均差不多，差别在形状：单支的中位数是负的，最差的一成亏掉${Math.abs(s.p10).toFixed(0)}个百分点以上；一筐的中位数是正的，最差的一成也只少赚${Math.abs(b.p10).toFixed(0)}个百分点。`;
}
function drawSens() {
  const S = BK.sens, all = BK.path.all[BK.path.all.length - 1];
  const rowH = 30, H = S.length * rowH + 30;
  const { svg, w, h } = svgIn($('pSens'), H, '把缺年报的公司按不同比例算作烟蒂');
  const lw = narrow() ? 110 : 170, m = { r: 50 };
  const x = d3.scaleLinear([0, Math.max(2.4, d3.max(S, d => d[1]) * 1.05)], [lw, w - m.r]);
  S.forEach(([wt, v], i) => {
    const yy = 8 + i * rowH;
    svg.append('text').attr('class', 'lab').attr('x', lw - 8).attr('y', yy + 14).attr('text-anchor', 'end').text(wt === 0 ? (narrow() ? '不算（正文）' : '一家都不算（正文口径）') : wt === 1 ? (narrow() ? '全算' : '全部算作烟蒂') : `算${Math.round(wt * 100)}%`);
    svg.append('path').attr('d', barPath(x(0), yy + 4, x(v) - x(0), 14)).attr('fill', v >= all ? cssv('--c1') : cssv('--mute'));
    svg.append('text').attr('class', 'lab b').attr('x', x(v) + 6).attr('y', yy + 15).text(xm(v));
  });
  svg.append('line').attr('x1', x(all)).attr('x2', x(all)).attr('y1', 2).attr('y2', h - 18).attr('stroke', cssv('--fg')).attr('stroke-dasharray', '4 3');
  svg.append('text').attr('class', 'lab dim hp').attr('x', x(all)).attr('y', h - 4).attr('text-anchor', 'middle').text(`全部A股（等权）${xm(all)}`);
  // 插值：缺年报公司里多少比例是烟蒂，破净一筐就不再跑赢
  let cross = null;
  for (let i = 1; i < S.length; i++) if (S[i - 1][1] >= all && S[i][1] < all) cross = S[i - 1][0] + (S[i - 1][1] - all) / (S[i - 1][1] - S[i][1]) * (S[i][0] - S[i - 1][0]);
  const miss = BK.missGone;
  const mex = BK.ex.miss.filter(num);
  $('sSens').innerHTML = `每年5月末，算不出市净率、日后又离开了地图的公司，${BK.yrs[0].slice(0, 4)}年有${miss[0]}家，${BK.yrs[miss.length - 2].slice(0, 4)}年还有${miss[miss.length - 2]}家；它们每一年都大幅跑输全部A股，少赚的幅度中位数是${Math.abs(d3.median(mex)).toFixed(0)}个百分点。${cross != null ? `只要它们当中有大约<b>${Math.round(cross * 100)}%</b>其实是烟蒂，破净一筐就不再跑赢全部A股。` : ''}真实情况在两头之间：这些公司里有被高价吸收合并的（比如葛洲坝），也有一路跌到退市的。<b>你在数据库里看到的烟蒂，是活下来的那些</b>；买的时候，你看不出哪一支会活下来。`;
}

// ================================================================ 第五章 · 时间
function drawDec() {
  const D = YD.decomp.map(([label, n, eq, pb, oth, tot]) => ({ label, n, eq, pb, oth, tot }));
  const rowH = 46, H = D.length * rowH + 28;
  const { svg, w, h } = svgIn($('pDec'), H, '三年回报的拆解');
  const lw = narrow() ? 92 : 128, m = { r: 56, t: 4 };
  const x = d3.scaleLog([0.45, 2.2], [lw, w - m.r]).clamp(true);
  for (const v of [0.5, 0.7, 1, 1.5, 2]) {
    svg.append('line').attr('class', v === 1 ? 'zero' : 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t).attr('y2', h - 20);
    svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - 6).attr('text-anchor', 'middle').text('×' + v);
  }
  D.forEach((d, i) => {
    const y0 = m.t + i * rowH + 4;
    svg.append('text').attr('class', 'lab b').attr('x', lw - 8).attr('y', y0 + 15).attr('text-anchor', 'end').text(d.label);
    svg.append('text').attr('class', 'lab dim').attr('x', lw - 8).attr('y', y0 + 30).attr('text-anchor', 'end').style('font-size', '11px').text(cnt(d.n) + '个样本');
    [['eq', '--c4'], ['pb', '--c3'], ['oth', '--mute']].forEach(([k, c], j) => {
      const v = d[k], yy = y0 + j * 11;
      svg.append('path').attr('d', barPath(x(1), yy, x(v) - x(1), 9)).attr('fill', cssv(c));
    });
    svg.append('circle').attr('cx', x(d.tot)).attr('cy', y0 + 15).attr('r', 5).attr('fill', cssv('--fg')).attr('stroke', cssv('--panel')).attr('stroke-width', 2);
    svg.append('text').attr('class', 'lab b hp').attr('x', w - m.r + 6).attr('y', y0 + 19).text(xm(d.tot));
  });
  nearest(svg, D, d => x(d.tot), (d, i) => m.t + D.indexOf(d) * rowH + 19, { l: lw, r: w - m.r, t: m.t, b: h - 20 },
    d => `<div class="t">${d.label}</div>` + rows(['净资产变成', xm(d.eq), cssv('--c4')], ['市净率变成', xm(d.pb), cssv('--c3')], ['分红与增发', xm(d.oth), cssv('--mute')], ['三年合计', xm(d.tot)]));
  const g = k => D.find(d => d.label === k);
  const hi = g('破净·回报8%以上'), loss = g('破净·亏损'), dear = g('好公司·买得贵');
  $('sDec').innerHTML = `破净里回报率8%以上的：净资产${xm(hi.eq)}，市净率只${xm(hi.pb)}，<b>不用等估值回来，钱是生意自己赚的</b>。亏损的烟蒂：净资产缩到${xm(loss.eq)}，要靠市净率涨到${xm(loss.pb)}才扳回来，是在和时间赛跑。好公司买贵了：净资产${xm(dear.eq)}，市净率却砍到${xm(dear.pb)}，三年下来${xm(dear.tot)}。`;
  $('tSj1').innerHTML = `所以同样是破净，要问的不是“会不会回到1倍”，而是<b>等它回来的这几年，净资产在长还是在烧</b>。`;
}
function drawGap() {
  const G = YD.gap, yrs = [1, 2, 3, 5];
  const H = narrow() ? 210 : 230;
  const { svg, w, h } = svgIn($('pGap'), H, '回到净资产要多久');
  const m = { l: 36, r: 8, t: 14, b: 40 };
  const x0 = d3.scaleBand(yrs.map(String), [m.l, w - m.r]).padding(0.2);
  const x1 = d3.scaleBand(['07', '10'], [0, x0.bandwidth()]).padding(0.1);
  const y = d3.scaleLinear([0, 100], [h - m.b, m.t]);
  for (const v of [0, 25, 50, 75, 100]) {
    svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%');
  }
  const col = { '07': '--c1', '10': '--c4' };
  yrs.forEach((yr, i) => {
    svg.append('text').attr('class', 'tick').attr('x', x0(String(yr)) + x0.bandwidth() / 2).attr('y', h - m.b + 16).attr('text-anchor', 'middle').text(`${yr}年内`);
    for (const k of ['07', '10']) {
      const [, n, hit, down] = G[k][i], xx = x0(String(yr)) + x1(k), bw = x1.bandwidth();
      svg.append('path').attr('d', colPath(xx, y(0), bw, y(0) - y(hit))).attr('fill', cssv(col[k])).attr('opacity', 0.9);
      svg.append('rect').attr('x', xx).attr('width', bw).attr('y', y(down)).attr('height', y(0) - y(down)).attr('fill', cssv('--panel')).attr('opacity', 0.55);
      svg.append('text').attr('class', 'lab hp').style('font-size', '11.5px').attr('x', xx + bw / 2).attr('y', y(hit) - 4).attr('text-anchor', 'middle').text(pct0(hit));
    }
  });
  svg.append('text').attr('class', 'lab dim').attr('x', m.l).attr('y', h - 4).text('');
  const lg = svg.append('g').attr('transform', `translate(${m.l},${h - 8})`);
  [['07', '买入时市净率低于0.7'], ['10', '0.7–1']].forEach(([k, t], i) => {
    lg.append('rect').attr('x', i * 170).attr('y', -9).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', cssv(col[k]));
    lg.append('text').attr('class', 'lab dim').attr('x', i * 170 + 15).attr('y', 0).text(t);
  });
  const a = G['07'], b = G['10'];
  $('sGap').innerHTML = `市净率0.7以下的公司，一年内回到净资产以上的只有<b>${pct0(a[0][2])}</b>，三年内${pct0(a[2][2])}，五年内${pct0(a[3][2])}；0.7–1倍的，一年内就有${pct0(b[0][2])}。越便宜，往往等得越久，也越可能是因为净资产缩水才“回到”1倍。`;
}
function calc() {
  const pb0 = +$('cPb0').value, pb1 = +$('cPb1').value, g = +$('cG').value / 100, d = +$('cD').value / 100, n = +$('cN').value;
  $('vPb0').textContent = pb0.toFixed(2) + '倍'; $('vPb1').textContent = pb1.toFixed(2) + '倍';
  $('vG').textContent = (g > 0 ? '+' : g < 0 ? '−' : '') + Math.abs(g * 100).toFixed(0) + '%'; $('vD').textContent = (d * 100).toFixed(1) + '%'; $('vN').textContent = n + '年';
  const ann = k => Math.pow(pb1 / pb0 * Math.pow(1 + g, k), 1 / k) - 1 + d;
  const good = k => Math.pow((3 - k / 15) / 3 * Math.pow(1.15, k), 1 / k) - 1 + 0.01;
  const r = ann(n), r1 = ann(1), r10 = ann(10), mult = pb1 / pb0 * Math.pow(1 + g, n) * Math.pow(1 + d, n);
  const verdict = g < -0.005 ? `净资产每年缩水${Math.abs(g * 100).toFixed(0)}%：<b>等得越久，赚得越少</b>，晚到的回归可能根本补不回烧掉的部分。` :
    g > 0.005 ? `净资产每年增长${(g * 100).toFixed(0)}%：就算市净率永远不回来，你每年也有约${((1 + g) * (1 + d) * 100 - 100).toFixed(0)}%的回报垫底，<b>时间站在你这边</b>。` :
      `净资产不增不减：回报全靠价差收窄，<b>等得越久，年化摊得越薄</b>。`;
  $('calcOut').innerHTML = `<div class="row ${r > 0.08 ? 'win' : ''}"><span>年化回报（${n}年回到目标）</span><b>${pct1(r * 100)}</b></div>` +
    `<div class="row"><span>${n}年后大约变成</span><b>${xm(mult)}</b></div>` +
    `<div class="row"><span>1年就回到目标</span><b>${pct1(r1 * 100)}</b></div><div class="row"><span>10年才回到目标</span><b>${pct1(r10 * 100)}</b></div>` +
    `<p>${verdict}</p><p>虚线是一家“好公司”：3倍市净率买入，净资产每年长15%，股息1%，市净率15年里慢慢降到2倍。它的年化几乎不随时间变化，这就是“时间是好生意的朋友”。</p>`;
  const { svg, w, h } = svgIn($('pCalc'), 170, '年化回报随等待年数的变化');
  const m = { l: 36, r: 10, t: 10, b: 22 };
  const ks = d3.range(1, 16), A = ks.map(ann), Gd = ks.map(good);
  const x = d3.scaleLinear([1, 15], [m.l, w - m.r]);
  const lo = Math.min(-0.05, d3.min(A.concat(Gd))), hi = Math.max(0.2, Math.min(1.2, d3.max(A.concat(Gd))));
  const y = d3.scaleLinear([lo, hi], [h - m.b, m.t]).clamp(true);
  for (const v of y.ticks(4)) {
    svg.append('line').attr('class', Math.abs(v) < 1e-9 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(Math.round(v * 100) + '%');
  }
  for (const k of [1, 5, 10, 15]) svg.append('text').attr('class', 'tick').attr('x', x(k)).attr('y', h - 6).attr('text-anchor', 'middle').text(k + '年');
  svg.append('path').attr('d', d3.line().x((_, i) => x(ks[i])).y(v => y(v))(Gd)).attr('fill', 'none').attr('stroke', cssv('--malachite')).attr('stroke-width', 1.8).attr('stroke-dasharray', '5 4');
  svg.append('path').attr('d', d3.line().x((_, i) => x(ks[i])).y(v => y(v))(A)).attr('fill', 'none').attr('stroke', cssv('--c1')).attr('stroke-width', 2.4);
  svg.append('circle').attr('cx', x(n)).attr('cy', y(r)).attr('r', 5).attr('fill', cssv('--c1')).attr('stroke', cssv('--panel')).attr('stroke-width', 2);
}

// ================================================================ 第六章 · 有毒
let trapH = 36;
function drawTraps() {
  const C = YD.trapCols, T = YD.traps.map(r => asObj(C, r)), k = trapH === 12 ? '12' : '36';
  const ext = d3.max(T, d => Math.abs(d['port' + k]));
  const bar = v => `<span class="bar-in" style="width:${Math.round(Math.abs(v) / ext * 54)}px;background:${v >= 0 ? 'var(--malachite)' : 'var(--cinnabar)'}"></span>`;
  $('trapTab').innerHTML = `<thead><tr><th>破净公司里</th><th>样本</th><th>每月一筐比全部A股多赚</th><th>单只跑赢</th><th>腰斩</th><th>翻倍</th></tr></thead><tbody>` +
    T.map((d, i) => `<tr${i === 0 ? ' style="font-weight:700"' : ''}><td>${d.label}</td><td>${cnt(d['n' + k])}</td><td>${bar(d['port' + k])}<span class="${d['port' + k] >= 0 ? 'pos' : 'neg'}">${sgn(d['port' + k])}</span></td>` +
      `<td>${pct0(d['win' + k])}</td><td${d['crash' + k] >= 3 ? ' class="neg"' : ''}>${pct1(d['crash' + k])}</td><td>${pct1(d['boom' + k])}</td></tr>`).join('') + '</tbody>';
  const g = l => T.find(d => d.label === l);
  const est = g('地产'), cash = g('利润含金量不到一半'), lowlev = g('资产负债率50%以下（非金融、非地产）'), hilev = g('资产负债率70%以上（非金融、非地产）');
  $('tYd1').innerHTML = `持有三年，地产是最毒的一类：平均少赚<b>${Math.abs(est.port36).toFixed(1)}</b>个百分点，只有${pct0(est.win36)}跑赢，${pct1(est.crash36)}腰斩。利润含金量不到一半的，几乎没有超额，跑赢的只有${pct0(cash.win36)}。负债率70%以上的，腰斩比例（${pct1(hilev.crash36)}）是负债率50%以下的（${pct1(lowlev.crash36)}）好几倍。`;
}
function reefs() {
  const F = (mo, code) => { const j = byCode.get(code); const r = YD.fate[mo] && YD.fate[mo].rows.find(r => r[0] === j); return r ? asObj(YD.fateCols, r) : null; };
  const vk = F('2022-05', '000002'), cm = F('2018-05', '000488'), tj = F('2018-05', '601186'), ld = F('2020-05', '600606');
  const tjNow = NOW.find(d => d.j === byCode.get('601186'));
  const C = YD.trapCols, T = YD.traps.map(r => asObj(C, r)), cash = T.find(d => d.label === '利润含金量不到一半');
  const R = [
    ['净资产是一块块地', '地产的净资产大多是存货：土地和没卖掉的房子。房价一跌，账面上的数就不作数了；市净率越低，市场越不相信那张账。',
      vk ? `万科A在2022年5月末市净率${x2(vk.pb0)}倍，看上去已经很便宜；到${tLast}末是${x2(vk.pbNow)}倍，含分红回报${xm(vk.tr)}，回报率从${pct1(vk.roe0)}变成${pct1(vk.roeNow)}。${ld ? `绿地控股2020年5月末${x2(ld.pb0)}倍，到今天${xm(ld.tr)}。` : ''}` : '',
      '存货跌价准备、合同负债（预收房款）的变化、有息负债和担保。'],
    ['净资产会烧', '一直亏损的公司，净资产会越来越少，市净率反而“回升”：股价没涨，是分母变小了。',
      cm ? `晨鸣纸业2018年5月末市净率${x2(cm.pb0)}倍，到${tLast}末是${x2(cm.pbNow)}倍，回到了1倍以上，含分红回报却只有${xm(cm.tr)}。` : '',
      '扣除非经常性损益后的利润、资产减值、净资产逐年的变化。'],
    ['现金看得见，拿不到', '账上的货币资金可能受限、被大股东占用，或者存在集团的财务公司里。',
      '2024年7月，ST亿利一季报货币资金接近39亿元、市值不到14亿元，但存放在亿利财务公司的39.06亿元已被划为次级贷款，存款面临重大可收回性风险（<a href="https://news.10jqka.com.cn/20240717/c659871841.shtml" target="_blank" rel="noopener">证券时报</a>）。',
      '受限货币资金、存放关联财务公司的存款、利息收入和平均现金余额是否相称。也可以在<a href="zhencha.html">财报侦探</a>里查“存贷双高”。'],
    ['利润不变成现金', '利润年年有，经营现金流却跟不上，钱压在应收账款和合同资产里。',
      `破净公司里近三年利润含金量（经营现金流 ÷ 利润）不到一半的，持有三年平均只多赚${sgn(cash.port36)}个百分点，单只跑赢的只有${pct0(cash.win36)}。`,
      '应收账款和合同资产占收入的比例、经营现金流与利润的比值、坏账计提。'],
    ['永远便宜', '没有人点火的烟蒂，价差可以一直拉大：回报率不低，但钱不回到股东手里。',
      tj ? `中国铁建2018年5月末市净率${x2(tj.pb0)}倍，回报率${pct1(tj.roe0)}；到${tLast}末市净率${x2(tj.pbNow)}倍，含分红回报${xm(tj.tr)}。${tjNow && num(tjNow.cash) && tjNow.cash < 0.5 ? `它近三年的利润含金量是${tjNow.cash.toFixed(2)}：账面年年赚钱，经营现金流却${tjNow.cash < 0 ? '是负的' : '不到利润的一半'}。` : ''}` : '',
      '分红比例、经营现金流、应收周转天数；有没有回购注销、估值提升计划。'],
    ['大股东的算盘', '大股东持股越多，越不在乎二级市场的价格；在港股，他还可能在股价低迷时把公司私有化。',
      'Z Fin 的私有化注销价比最后交易日高约61%，却仍比每股资产净值低约72%（<a href="https://m.gelonghui.com/p/5678225" target="_blank" rel="noopener">格隆汇</a>）。',
      '大股东持股比例和质押、关联交易、资金占用；港股还要看是否在港股通名单里、有没有私有化的先例。'],
    ['会归零', '壳没了以后，跌破1元面值、市值低于5亿元，或者亏损加营收不达标，都会退市。退市不是“便宜”的终点，是零。',
      '2022年A股退市46家，2023年45家，2024年首次超过50家（<a href="https://cj.sina.com.cn/articles/view/6372873842/17bda567202001cbmi" target="_blank" rel="noopener">时代财经</a>）。',
      '股价离1元有多远、市值离5亿元有多远、营收是否低于3亿元（主板）、审计意见。'],
    ['看不见的', '数据库只记得活下来的烟蒂。退市的公司大多从样本里消失了，回测出来的烟蒂总是比真实的好看。',
      '本页的数据里，2013年5月以来离开地图的公司，不到一成在离开前两年还有市净率可算；把它们按不同比例算回去，见<a href="#yikuang">一筐</a>一章最后一张图。',
      '回测时问一句：样本里有没有退市的公司？']
  ];
  $('reefs').innerHTML = R.map(([h, what, eg, look], i) => `<div class="reef"><h4><span class="no">${String(i + 1).padStart(2, '0')}</span>${h}</h4><p><span class="k">什么样</span><span>${what}</span></p>${eg ? `<p><span class="k">例子</span><span>${eg}</span></p>` : ''}<p><span class="k">怎么查</span><span>${look}</span></p></div>`).join('');
}

// ================================================================ 第七章 · 对岸
const AH = YD.ah.rows.map(r => asObj(YD.ah.cols, r));
let ahSort = ['pbH', 1];
function drawAh() {
  const H = narrow() ? 330 : 400;
  const { svg, w, h } = svgIn($('pAh'), H, 'A股与H股的市净率');
  const m = { l: 46, r: 14, t: 12, b: 34 };
  const x = d3.scaleLog([0.15, 12], [m.l, w - m.r]).clamp(true);
  const y = d3.scaleLog([0.06, 8], [h - m.b, m.t]).clamp(true);
  svg.append('rect').attr('x', m.l).attr('width', w - m.r - m.l).attr('y', y(1)).attr('height', y(0.06) - y(1)).attr('fill', cssv('--c1')).attr('opacity', 0.07);
  for (const v of [0.2, 0.5, 1, 2, 5, 10]) {
    svg.append('line').attr('class', v === 1 ? 'zero' : 'grid').attr('y1', m.t).attr('y2', h - m.b).attr('x1', x(v)).attr('x2', x(v));
    svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - m.b + 16).attr('text-anchor', 'middle').text(v + '倍');
  }
  for (const v of [0.1, 0.2, 0.5, 1, 2, 5]) {
    svg.append('line').attr('class', v === 1 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '倍');
  }
  const a = Math.max(x.domain()[0], y.domain()[0]), b = Math.min(x.domain()[1], y.domain()[1]);
  svg.append('line').attr('x1', x(a)).attr('y1', y(a)).attr('x2', x(b)).attr('y2', y(b)).attr('stroke', cssv('--fg-3')).attr('stroke-dasharray', '4 3');
  svg.append('text').attr('class', 'tick').attr('x', w - m.r).attr('y', h - 2).attr('text-anchor', 'end').text('A股市净率 →');
  svg.append('text').attr('class', 'quad').attr('x', w - m.r - 4).attr('y', y(1) + 16).attr('text-anchor', 'end').text('H股破净');
  svg.append('text').attr('class', 'tick').attr('x', m.l + 4).attr('y', m.t + 10).text('↑ H股市净率');
  const col = d => cssv(GRPV[grpOf(d.sec)]);
  svg.append('g').selectAll('circle').data(AH).join('circle').attr('cx', d => x(d.pbA)).attr('cy', d => y(d.pbH)).attr('r', 4.2)
    .attr('fill', col).attr('fill-opacity', 0.6).attr('stroke', col).attr('stroke-width', 0.8);
  const lab = AH.filter(d => d.pbH < 0.2).sort((p, q) => q.cap - p.cap).slice(0, narrow() ? 3 : 6).map(d => ({ x: x(d.pbA), y: y(d.pbH), r: 4, text: CO[d.j][1] }));
  placeLabels(svg, lab, { l: m.l, r: w - m.r, t: m.t, b: h - m.b }, AH.map(d => ({ x: x(d.pbA), y: y(d.pbH), r: 4 })));
  nearest(svg, AH, d => x(d.pbA), d => y(d.pbH), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    d => `<div class="t">${esc(CO[d.j][1])} <span class="s">${CO[d.j][0]} · ${d.h}.HK</span></div><div class="s">${secName(d.sec)}</div>` +
      rows(['A股市净率', x2(d.pbA) + ' 倍'], ['H股市净率', x2(d.pbH) + ' 倍'], ['A股比H股贵', pct0(d.prem)], ['回报率（最近一年）', pct1(d.roe)]),
    d => { location.href = `ganggu.html#co=${CO[d.j][0]}`; });
}
function ahTables() {
  const nA = AH.filter(d => d.pbA < 1).length, nH = AH.filter(d => d.pbH < 1).length, onlyH = AH.filter(d => d.pbH < 1 && d.pbA >= 1).length, half = AH.filter(d => d.pbH < 0.5).length;
  $('ahFx').textContent = `1港元 = ${YD.ah.fx}元`;
  $('ahSub').textContent = `${dayS(YD.ah.date)}收盘的${AH.length}对A+H公司。悬停看名字，点一下去“港股通”页比一比。`;
  $('ahTiles').innerHTML = [[`${nA}家`, 'A股破净'], [`${nH}家`, 'H股破净'], [`${onlyH}家`, '只在H股破净'], [`${half}家`, 'H股市净率不到0.5'], [`${x2(median(AH.map(d => d.pbH)))} / ${x2(median(AH.map(d => d.pbA)))}`, 'H股 / A股市净率中位数']]
    .map(([v, k]) => `<div class="tile"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  $('tDa1').innerHTML = `${dayS(YD.ah.date)}收盘，${AH.length}对A+H公司里，A股破净的${nA}家，H股破净的<b>${nH}</b>家：有${onlyH}家在A股不破净、到了H股就破净。H股市净率的中位数是${x2(median(AH.map(d => d.pbH)))}倍，A股是${x2(median(AH.map(d => d.pbA)))}倍。恒生沪深港通AH股溢价指数在2024年2月接近158点（<a href="https://www.tmtpost.com/7948517.html" target="_blank" rel="noopener">财华社</a>），2026年10月27日冲到134.26点（<a href="https://finance.eastmoney.com/a/202611073925245338.html" target="_blank" rel="noopener">证券时报</a>），12月初在138点左右（<a href="https://cn.investing.com/indices/hs-cahpi-technical" target="_blank" rel="noopener">英为财情</a>）：按这个指数，A股平均比H股贵近四成。`;
  const cols = [['名称', null, 'l'], ['H股代码', null, 'l'], ['A股市净率', 'pbA'], ['H股市净率', 'pbH'], ['回报率', 'roe'], ['A股比H股贵', 'prem'], ['股息税', null]];
  const render = (el, list) => {
    el.innerHTML = '<thead><tr>' + cols.map(([t, k, c]) => `<th class="${c || ''}"${k && ahSort[0] === k ? ` aria-sort="${ahSort[1] > 0 ? 'ascending' : 'descending'}"` : ''}>${k ? `<button data-k="${k}">${t}</button>` : t}</th>`).join('') + '</tr></thead><tbody>' +
      list.map(d => `<tr><td><a class="co" href="ganggu.html#co=${CO[d.j][0]}">${esc(CO[d.j][1])}</a></td><td class="l">${d.h}</td><td>${x2(d.pbA)}</td><td><b>${x2(d.pbH)}</b></td><td class="${d.roe < 0 ? 'neg' : ''}">${pct1(d.roe)}</td><td>${pct0(d.prem)}</td><td>${d.tax}%</td></tr>`).join('') + '</tbody>';
    el.querySelectorAll('th button').forEach(b => b.onclick = () => { const k = b.dataset.k; ahSort = [k, ahSort[0] === k ? -ahSort[1] : (k === 'pbH' || k === 'pbA' ? 1 : -1)]; ahTables(); });
  };
  const L = AH.filter(d => d.pbH < 1).sort((p, q) => (p[ahSort[0]] - q[ahSort[0]]) * ahSort[1]);
  render($('ahTab'), L.slice(0, 12));
  render($('ahTabAll'), AH.slice().sort((p, q) => (p[ahSort[0]] - q[ahSort[0]]) * ahSort[1]));
  $('ahMore').querySelector('summary').textContent = `看全部${AH.length}对`;
}

// ================================================================ 第八章 · 点火
const TL = [
  ['2016-09', '最严借壳新规', '重组上市的认定标准变严，配套融资被禁止，壳开始贬值。', 'https://stock.stockstar.com/JC2017032700000308.shtml', '证券之星'],
  ['2022-11', '“中国特色估值体系”', '证监会主席提出探索建立中国特色估值体系，“中字头”次日集体大涨；当时上市银行的市净率约0.51倍。', 'https://cs.com.cn/xwzx/hg/202211/t20221122_6309513.html', '中国证券报'],
  ['2024-01', '市值管理进央企考核', '国资委表示将把市值管理成效纳入中央企业负责人考核，引导央企用增持、回购、分红回报投资者。', 'https://cs.com.cn/xwzx/hg/202401/t20240124_6386939.html', '中国证券报'],
  ['2024-04', '新“国九条”：分红不达标要ST', '主板公司最近三年累计分红低于年均净利润的30%、且累计低于5000万元的，实施ST；回购注销算作分红，2025年起实施。退市标准同时收紧。', 'https://www.yicai.com/news/102065274.html', '第一财经'],
  ['2024-09', '“并购六条”', '支持产业整合、简化上市公司之间的重组审核，吸收合并多了一条出路。', 'https://www.csrc.gov.cn/csrc/c100028/c7508366/content.shtml', '中国证监会'],
  ['2024-10', '主板市值退市提到5亿元', '连续20个交易日总市值低于5亿元即退市。', 'https://m.gelonghui.com/p/1556821', '格隆汇'],
  ['2024-11', '市值管理指引：破净要交“估值提升计划”', '长期破净的公司要制定估值提升计划、经董事会审议后披露，每年评估；市净率低于行业平均的，还要在业绩说明会上专门说明。', 'https://www.jiemian.com/article/11997303.html', '界面新闻'],
  ['2026-11', '两年，260多份计划', '已有超过260家公司披露估值提升计划（另据<a href="https://news.10jqka.com.cn/20261125/c682172704.shtml" target="_blank" rel="noopener">证券日报</a>，2026年内近90家）；有的写明了量化目标，比如上港集团承诺2026–2028年每年分红不低于归母净利润的30%。', 'https://wap.eastmoney.com/a/202611233937006097.html', '证券时报']
];
function timeline() {
  $('timeline').innerHTML = TL.map(([d, t, s, u, src]) => `<li><span class="d">${d.replace('-', '.')}</span><span><b>${t}</b><span class="m">${s}（<a href="${u}" target="_blank" rel="noopener">${src}</a>）</span></span></li>`).join('');
  $('tDh1').innerHTML = `2026年9月末，A股42家上市银行仍然全部破净，板块平均市净率约0.6倍；可就在这一年，工商银行、建设银行等11只银行股创出了历史新高（<a href="https://news.10jqka.com.cn/20261008/c680456279.shtml" target="_blank" rel="noopener">同花顺财经</a>）。点火不一定要回到1倍：只要分红是真的、利润还在，破净的银行一样能涨。`;
  const sel = $('bankFrom');
  sel.innerHTML = MON.slice(0, LAST - 6).map((mo, t) => `<option value="${t}">${ym(t)}</option>`).join('');
  sel.value = String(MON.indexOf('2022-11'));
  sel.onchange = drawBank;
}
function drawBank() {
  const B = YD.bank, t0 = +$('bankFrom').value;
  const H = narrow() ? 250 : 290;
  const { svg, w, h } = svgIn($('pBank'), H, '银行含分红回报与市净率');
  const m = { l: 40, r: 44, t: 14, b: 26 };
  const bi = B.idx.map(v => v / B.idx[t0]), ai = B.all.map(v => v / B.all[t0]);
  const x = d3.scaleLinear([t0, LAST], [m.l, w - m.r]);
  const vals = bi.slice(t0).concat(ai.slice(t0));
  const y = d3.scaleLog([Math.min(0.8, d3.min(vals) * 0.95), Math.max(1.3, d3.max(vals) * 1.05)], [h - m.b, m.t]);
  const y2 = d3.scaleLinear([0, Math.max(1.4, d3.max(B.pb.slice(t0)) * 1.1)], [h - m.b, m.t]);
  for (const v of [0.8, 1, 1.25, 1.5, 2, 3, 4]) {
    if (v < y.domain()[0] || v > y.domain()[1]) continue;
    svg.append('line').attr('class', v === 1 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text('×' + v);
  }
  for (const v of y2.ticks(4)) svg.append('text').attr('class', 'tick').attr('x', w - m.r + 6).attr('y', y2(v) + 4).style('fill', cssv('--c4')).text(v.toFixed(1));
  svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y2(1)).attr('y2', y2(1)).attr('stroke', cssv('--c4')).attr('stroke-dasharray', '2 4').attr('opacity', 0.7);
  const span = LAST - t0;
  yearAxis(svg, x, h - m.b, t0, LAST, span > 96 ? 2 : 1);
  const L = (arr, c, wd, sc) => svg.append('path').attr('d', d3.line().x((_, i) => x(t0 + i)).y(v => sc(v))(arr.slice(t0))).attr('fill', 'none').attr('stroke', c).attr('stroke-width', wd);
  L(B.pb, cssv('--c4'), 1.6, y2); L(ai, cssv('--fg-3'), 1.8, y); L(bi, cssv('--c3'), 2.6, y);
  nearest(svg, d3.range(t0, NW), t => x(t), t => y(bi[t]), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    t => `<div class="t">${ym(t)}末</div>` + rows(['银行含分红', xm(bi[t]), cssv('--c3')], ['全部A股（等权）', xm(ai[t]), cssv('--fg-3')], ['银行市净率中位数', x2(B.pb[t]) + ' 倍', cssv('--c4')]));
  $('sBank').innerHTML = `从${ym(t0)}末到${tLast}末，上市银行含分红<b>${xm(bi[LAST])}</b>，全部A股（等权）${xm(ai[LAST])}；银行市净率的中位数从${x2(B.pb[t0])}倍到${x2(B.pb[LAST])}倍。${B.pb[LAST] < 1 ? '破净一直没有消失，钱是靠分红和利润赚到的。' : ''}`;
}

// ================================================================ 第十章 · 筛选（先解压全部破净行）
let PN = null;   // 面板：列名 → TypedArray
async function loadPanel() {
  if (!('DecompressionStream' in window)) throw new Error('old');
  const u = Uint8Array.from(atob(YD.panel.z), c => c.charCodeAt(0));
  const st = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'));
  const buf = new Uint8Array(await new Response(st).arrayBuffer());
  const n = YD.panel.n, P = {}; let off = 0;
  for (const [name, dt] of YD.panel.cols) {
    const two = dt.includes('16');
    if (two) {
      const lo = buf.subarray(off, off + n), hi = buf.subarray(off + n, off + 2 * n), a = new Uint16Array(n);
      for (let i = 0; i < n; i++) a[i] = lo[i] | (hi[i] << 8);
      P[name] = dt.startsWith('int') ? new Int16Array(a.buffer) : a; off += 2 * n;
    } else { P[name] = buf.slice(off, off + n); off += n; }
  }
  const dq = (a, sc) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] === -32768 ? NaN : a[i] / sc; return o; };
  PN = { n, j: P.j, t: P.t, pb: Float32Array.from(P.pb, v => v / 250), roe: dq(P.roe, 10), roe5: dq(P.roe5, 10),
    flag: P.flag, lev: P.lev, cash: dq(P.cash, 100), cap: Float32Array.from(P.cap, v => Math.pow(10, (v - 10000) / 5000)), sec: P.sec,
    e12: dq(P.e12, 10), e36: dq(P.e36, 10), r12: dq(P.r12, 10), r36: dq(P.r36, 10) };
}
const F0 = { pb: 1, roe: -21, roe5: -21, flag: 9, lev: 100, cash: 0, size: 0, sec: -1, noEst: false, noFin: false };
const FLT = Object.assign({}, F0);
let resSort = ['pb', 1];
function initFilters() {
  const rng = (k, label, min, max, step, fmt) => `<label><span class="k">${label}</span><input type="range" id="f_${k}" min="${min}" max="${max}" step="${step}" value="${FLT[k]}"><b id="v_${k}">${fmt(FLT[k])}</b></label>`;
  const selx = (k, label, opts) => `<label><span class="k">${label}</span><select id="f_${k}">${opts.map(([v, t]) => `<option value="${v}"${v === FLT[k] ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const FMT = { pb: v => (+v).toFixed(2) + '倍', roe: v => +v <= -21 ? '不限' : (+v > 0 ? '+' : '') + v + '%', roe5: v => +v <= -21 ? '不限' : (+v > 0 ? '+' : '') + v + '%', lev: v => +v >= 100 ? '不限' : v + '%' };
  $('filters').innerHTML = rng('pb', '市净率不高于', 0.2, 1, 0.05, FMT.pb) + rng('roe', '回报率不低于', -21, 20, 1, FMT.roe) + rng('roe5', '五年平均不低于', -21, 20, 1, FMT.roe5) +
    rng('lev', '负债率不高于', 30, 100, 5, FMT.lev) +
    selx('flag', '财报疑点', [[9, '不限'], [0, '没有'], [1, '最多一个']]) + selx('cash', '利润含金量', [[0, '不限'], [0.5, '至少一半'], [1, '至少一倍']]) +
    selx('size', '市值', [[0, '不限'], [1, '50亿以下'], [2, '50–500亿'], [3, '500亿以上']]) +
    selx('sec', '行业', [[-1, '全部']].concat(SECT.map(s => [s.i, s.n])));
  for (const k of ['pb', 'roe', 'roe5', 'lev']) $('f_' + k).oninput = () => { FLT[k] = +$('f_' + k).value; $('v_' + k).textContent = FMT[k](FLT[k]); runScreen(); };
  for (const k of ['flag', 'cash', 'size', 'sec']) $('f_' + k).onchange = () => { FLT[k] = +$('f_' + k).value; runScreen(); };
  $('fChips').innerHTML = `<button class="chip" id="c_noEst" aria-pressed="false">去掉房地产</button><button class="chip" id="c_noFin" aria-pressed="false">去掉银行、证券、保险</button><button class="chip" id="c_reset">恢复默认</button>`;
  $('c_noEst').onclick = () => { FLT.noEst = !FLT.noEst; $('c_noEst').setAttribute('aria-pressed', FLT.noEst); runScreen(); };
  $('c_noFin').onclick = () => { FLT.noFin = !FLT.noFin; $('c_noFin').setAttribute('aria-pressed', FLT.noFin); runScreen(); };
  $('c_reset').onclick = () => { Object.assign(FLT, F0); initFilters(); runScreen(); };
}
function match(i) {
  const P = PN, s = P.sec[i];
  if (P.pb[i] > FLT.pb + 1e-6) return false;
  if (FLT.roe > -21 && !(P.roe[i] >= FLT.roe)) return false;
  if (FLT.roe5 > -21 && !(P.roe5[i] >= FLT.roe5)) return false;
  if (FLT.flag !== 9 && !(P.flag[i] !== 255 && P.flag[i] <= FLT.flag)) return false;
  const fin = isFinS(s);
  if (FLT.lev < 100 && !fin && !(P.lev[i] !== 255 && P.lev[i] <= FLT.lev)) return false;
  if (FLT.cash > 0 && !(P.cash[i] >= FLT.cash)) return false;
  const c = P.cap[i];
  if (FLT.size === 1 && !(c < 50)) return false;
  if (FLT.size === 2 && !(c >= 50 && c < 500)) return false;
  if (FLT.size === 3 && !(c >= 500)) return false;
  if (FLT.sec >= 0 && s !== FLT.sec) return false;
  if (FLT.noEst && isEstS(s)) return false;
  if (FLT.noFin && fin) return false;
  return true;
}
function histStats(sel) {
  const P = PN, by12 = new Map(), by36 = new Map(); const e12 = [], r12 = [], e36 = [], r36 = [];
  for (let i = 0; i < P.n; i++) {
    if (!sel(i)) continue;
    const t = P.t[i];
    if (isFinite(P.e12[i])) { e12.push(P.e12[i]); r12.push(P.r12[i]); if (!by12.has(t)) by12.set(t, []); by12.get(t).push(P.e12[i]); }
    if (isFinite(P.e36[i])) { e36.push(P.e36[i]); r36.push(P.r36[i]); if (!by36.has(t)) by36.set(t, []); by36.get(t).push(P.e36[i]); }
  }
  const port = M => M.size ? d3.mean([...M.values()].map(a => d3.mean(a))) : NaN;
  const share = (a, f) => a.length ? a.filter(f).length / a.length * 100 : NaN;
  const byYear = new Map();
  for (const [t, a] of by12) { const yr = +MON[t].slice(0, 4); if (!byYear.has(yr)) byYear.set(yr, []); byYear.get(yr).push(d3.mean(a)); }
  return { n12: e12.length, m12: by12.size, port12: port(by12), win12: share(e12, v => v > 0), crash12: share(r12, v => v <= -50),
    n36: e36.length, m36: by36.size, port36: port(by36), win36: share(e36, v => v > 0), crash36: share(r36, v => v <= -50),
    year: new Map([...byYear].map(([yr, a]) => [yr, d3.mean(a)])) };
}
let BASE = null;
function runScreen() {
  if (!PN) return;
  const P = PN;
  const today = []; for (let i = 0; i < P.n; i++) if (P.t[i] === LAST && match(i)) today.push(i);
  const S = histStats(match);
  if (!BASE) BASE = histStats(() => true);
  $('resSum').innerHTML = `今天（${tLast}末）符合条件的有<b>${today.length}</b>家。历史上（${ym(0)}–${ym(LAST - 12)}）每个月末符合条件的共<b>${cnt(S.n12)}</b>次、分布在${S.m12}个月：每月买一筐、持有一年，平均比全部A股多赚<b>${sgn(S.port12)}</b>个百分点（同期全部破净：${sgn(BASE.port12)}），单只跑赢的比例${pct0(S.win12)}，腰斩${pct1(S.crash12)}；持有三年，平均多赚<b>${sgn(S.port36)}</b>个百分点（全部破净：${sgn(BASE.port36)}），跑赢${pct0(S.win36)}，腰斩${pct1(S.crash36)}。` +
    (S.m12 < 24 ? ' <span class="pill warn">样本月份太少，别当真</span>' : '');
  $('resTiles').innerHTML = [[today.length + '家', '今天符合条件'], [sgn(S.port12), '一年：每月一筐多赚（百分点）'], [pct0(S.win12), '一年：单只跑赢'], [sgn(S.port36), '三年：每月一筐多赚（百分点）'], [pct1(S.crash36), '三年：腰斩的比例']]
    .map(([v, k]) => `<div class="tile"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  drawHist(S);
  const L = today.map(i => ({ i, j: P.j[i], pb: P.pb[i], roe: P.roe[i], roe5: P.roe5[i], flag: P.flag[i] === 255 ? null : P.flag[i], lev: P.lev[i] === 255 ? null : P.lev[i], cash: P.cash[i], cap: P.cap[i], sec: P.sec[i] }));
  const key = resSort[0];
  L.sort((a, b) => { const va = num(a[key]) ? a[key] : (resSort[1] > 0 ? 1e9 : -1e9), vb = num(b[key]) ? b[key] : (resSort[1] > 0 ? 1e9 : -1e9); return (va - vb) * resSort[1]; });
  $('resH').textContent = `今天符合条件的${L.length}家`;
  const cols = [['公司', null, 'l'], ['行业', null, 'l'], ['市净率', 'pb'], ['回报率', 'roe'], ['五年平均', 'roe5'], ['含金量', 'cash'], ['疑点', 'flag'], ['负债率', 'lev'], ['市值', 'cap']];
  const render = (el, list) => {
    el.innerHTML = '<thead><tr>' + cols.map(([t, k, c]) => `<th class="${c || ''}"${k && resSort[0] === k ? ` aria-sort="${resSort[1] > 0 ? 'ascending' : 'descending'}"` : ''}>${k ? `<button data-k="${k}">${t}</button>` : t}</th>`).join('') + '</tr></thead><tbody>' +
      list.map(d => `<tr><td><a class="co" href="kanshu.html#s=${CO[d.j][0]}&d=${MON[LAST]}&k=pb,roe,roe5,cash,lev,flag">${esc(CO[d.j][1])}</a> <a class="co-c" href="zhencha.html#co=${CO[d.j][0]}" title="在财报侦探里查">${CO[d.j][0]}</a></td><td class="l">${secName(d.sec)}</td><td><b>${x2(d.pb)}</b></td>` +
        `<td class="${d.roe < 0 ? 'neg' : ''}">${pct1(d.roe)}</td><td>${pct1(d.roe5)}</td><td>${num(d.cash) ? d.cash.toFixed(2) : '—'}</td><td${d.flag >= 2 ? ' class="neg"' : ''}>${d.flag == null ? '—' : d.flag}</td><td>${d.lev == null ? '—' : d.lev + '%'}</td><td>${fmtYi(d.cap)}</td></tr>`).join('') + '</tbody>';
    el.querySelectorAll('th button').forEach(b => b.onclick = () => { const k = b.dataset.k; resSort = [k, resSort[0] === k ? -resSort[1] : (k === 'pb' || k === 'flag' || k === 'lev' ? 1 : -1)]; runScreen(); });
  };
  render($('resTab'), L.slice(0, 15));
  if (!L.length) $('resTab').querySelector('tbody').innerHTML = `<tr><td colspan="9" class="l" style="color:var(--fg-3);padding:14px 0">今天没有符合这些条件的公司；上面历史上的同类成绩照样可以参考。</td></tr>`;
  $('resMore').hidden = L.length <= 15;
  $('resMore').querySelector('summary').textContent = `看全部${L.length}家`;
  render($('resTabAll'), L);
}
function drawHist(S) {
  const yrs = d3.range(+MON[0].slice(0, 4), +MON[LAST - 12].slice(0, 4) + 1);
  const H = narrow() ? 190 : 210;
  const { svg, w, h } = svgIn($('pHist'), H, '历史同类逐年的平均超额');
  const m = { l: 40, r: 8, t: 14, b: 24 };
  const x = d3.scaleBand(yrs.map(String), [m.l, w - m.r]).padding(0.2);
  const vals = yrs.flatMap(y => [S.year.get(y), BASE.year.get(y)]).filter(num);
  const ext = Math.max(10, d3.max(vals.map(Math.abs)) * 1.12);
  const y = d3.scaleLinear([-ext, ext], [h - m.b, m.t]).clamp(true);
  for (const v of y.ticks(4)) {
    svg.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v));
  }
  const bw = x.bandwidth();
  yrs.forEach(yr => {
    const xx = x(String(yr)), b = BASE.year.get(yr), v = S.year.get(yr);
    svg.append('text').attr('class', 'tick').attr('x', xx + bw / 2).attr('y', h - m.b + 15).attr('text-anchor', 'middle').text(narrow() ? String(yr).slice(2) : yr);
    if (num(b)) svg.append('path').attr('d', colPath(xx, y(0), bw, y(0) - y(b))).attr('fill', cssv('--mute')).attr('opacity', 0.55);
    if (num(v)) svg.append('path').attr('d', colPath(xx + bw * 0.25, y(0), bw * 0.5, y(0) - y(v))).attr('fill', v >= 0 ? cssv('--malachite') : cssv('--cinnabar'));
  });
  nearest(svg, yrs, yr => x(String(yr)) + bw / 2, yr => y(S.year.get(yr) || 0), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    yr => `<div class="t">${yr}年各月买入，持有一年</div>` + rows(['符合条件的一筐', num(S.year.get(yr)) ? sgn(S.year.get(yr)) + ' 个百分点' : '没有'], ['全部破净', num(BASE.year.get(yr)) ? sgn(BASE.year.get(yr)) + ' 个百分点' : '—']));
}

// ================================================================ 第九章 · 练眼
const QZ = YD.quiz.rows.map(r => asObj(YD.quiz.cols, r));
const QKEY = 'agu-yandi-quiz-v1';
const store = { get() { try { return JSON.parse(localStorage.getItem(QKEY)) || { done: [] }; } catch (e) { return { done: [] }; } },
  set(v) { try { localStorage.setItem(QKEY, JSON.stringify(v)); } catch (e) { /* 存不了就只在这一页里记 */ } } };
let QS = store.get(); if (!Array.isArray(QS.done)) QS = { done: [] };
let qCur = null, qRevealed = false, qP = 50;
const qWin = q => q.r12 > q.mk12;
function nextQ() {
  const seen = new Set(QS.done.map(d => d.i));
  const left = d3.range(QZ.length).filter(i => !seen.has(i));
  qCur = left.length ? left[Math.floor(Math.random() * left.length)] : Math.floor(Math.random() * QZ.length);
  qRevealed = false; qP = 50; drawQuiz();
}
function baseRate(q) {
  if (!PN) return null;
  const rb = v => v < 0 ? 0 : v < 5 ? 1 : v < 10 ? 2 : 3, fb = v => v == null || v === 255 ? 3 : Math.min(2, v);
  const R = rb(q.roe), Fq = fb(q.flag); let n = 0, k = 0;
  for (let i = 0; i < PN.n; i++) {
    if (!isFinite(PN.e12[i]) || !isFinite(PN.roe[i])) continue;
    if (rb(PN.roe[i]) !== R || fb(PN.flag[i]) !== Fq) continue;
    n++; if (PN.e12[i] > 0) k++;
  }
  return n ? [k / n * 100, n] : null;
}
function drawQuiz() {
  const q = QZ[qCur], done = QS.done, nDone = done.length;
  const ROEB = ['亏损', '0–5%', '5–10%', '10%以上'];
  const cell = (k, v, s) => `<div><div class="k">${k}</div><div class="v">${v}${s ? `<small>${s}</small>` : ''}</div></div>`;
  let html = `<div class="qh"><h4>第 ${nDone + (qRevealed ? 0 : 1)} 题</h4><span>一家当时破净的A股公司 · 名字和日期藏起来了</span></div><div class="qgrid">` +
    cell('行业', secName(q.sec)) + cell('市值', fmtYi(q.cap)) + cell('市净率', x2(q.pb), '倍') + cell('回报率（最近一年）', pct1(q.roe)) +
    cell('五年平均回报率', pct1(q.roe5)) + cell('利润比上一年', num(q.nig) ? sgnp(q.nig, 0) : '—') + cell('利润含金量', num(q.cash) ? q.cash.toFixed(2) : '—', num(q.cash) ? '倍' : '') +
    cell('资产负债率', num(q.lev) ? q.lev + '%' : '—') + cell('财报疑点', q.flag == null ? '—' : q.flag, q.flag == null ? '' : '个') + cell('过去一年涨跌', sgnp(q.m12, 0)) + '</div>';
  if (!qRevealed) {
    html += `<div class="ask"><label for="qp">一年后，它跑赢同期全部A股的把握有几成？</label><span class="p" id="qpv">${qP}%</span><input type="range" id="qp" min="5" max="95" step="5" value="${qP}"><span></span><div class="ends"><span>肯定跑输</span><span>说不准</span><span>肯定跑赢</span></div></div>` +
      `<div class="btns"><button class="btn" id="qGo">交卷，看答案</button><button class="btn ghost" id="qSkip">换一题</button></div>`;
  } else {
    const win = qWin(q), last = done[done.length - 1], br = baseRate(q);
    const yrs = ym(q.t);
    html += `<div class="rev"><h5>${esc(CO[q.j][1])}<small>${CO[q.j][0]} · ${yrs}末</small></h5>` +
      `<p><span class="verdict" style="background:${win ? 'var(--malachite)' : 'var(--cinnabar)'}">${win ? '跑赢' : '跑输'}</span>一年后含分红回报 <b>${sgnp(q.r12)}</b>，同期全部A股（等权）${sgnp(q.mk12)}。` +
      `${q.gone ? '一年内离开了地图。' : `一年后市净率 ${x2(q.pb12)} 倍。`}</p>` +
      `<p>你说的把握是 <b>${last.p}%</b>，这一题的得分（布里尔分数，越低越好）是 <b>${((last.p / 100 - (win ? 1 : 0)) ** 2).toFixed(3)}</b>；一直说“五成”是 0.250。` +
      (br ? ` 和它相似的烟蒂（回报率同为“${ROEB[q.roe < 0 ? 0 : q.roe < 5 ? 1 : q.roe < 10 ? 2 : 3]}”、财报疑点同一档），历史上一年后跑赢的比例是 <b>${pct0(br[0])}</b>（${cnt(br[1])}次）。` : '') + `</p>` +
      `<p><a href="kanshu.html#s=${CO[q.j][0]}&d=${MON[q.t]}&k=pb,roe,roe5,cash,lev,flag">在“看数”里看它那个月的全部指标</a></p></div>` +
      `<div class="btns"><button class="btn" id="qNext">下一题</button></div>`;
  }
  const bs = done.length ? d3.mean(done, d => (d.p / 100 - d.y) ** 2) : NaN, hit = done.filter(d => d.p !== 50).length ? done.filter(d => d.p !== 50 && (d.p > 50) === !!d.y).length / done.filter(d => d.p !== 50).length * 100 : NaN;
  html += `<div class="score"><span>已答<b>${done.length}</b>题</span><span>平均布里尔分数<b>${num(bs) ? bs.toFixed(3) : '—'}</b></span><span>方向猜对<b>${pct0(hit)}</b></span>${done.length ? '<button class="chip" id="qReset">清空成绩</button>' : ''}</div>`;
  $('quiz').innerHTML = html;
  if (!qRevealed) {
    $('qp').oninput = () => { qP = +$('qp').value; $('qpv').textContent = qP + '%'; };
    $('qGo').onclick = () => { QS.done.push({ i: qCur, p: qP, y: qWin(q) ? 1 : 0 }); store.set(QS); qRevealed = true; drawQuiz(); drawCal(); };
    $('qSkip').onclick = nextQ;
  } else $('qNext').onclick = nextQ;
  if ($('qReset')) $('qReset').onclick = () => { QS = { done: [] }; store.set(QS); qRevealed = false; drawQuiz(); drawCal(); };
}
function drawCal() {
  const D = QS.done, B = [[5, 25], [30, 45], [50, 50], [55, 70], [75, 95]];
  const H = narrow() ? 230 : 260;
  const { svg, w, h } = svgIn($('pCal'), H, '把握和结果的对照');
  const m = { l: 40, r: 14, t: 12, b: 30 };
  const x = d3.scaleLinear([0, 100], [m.l, w - m.r]), y = d3.scaleLinear([0, 100], [h - m.b, m.t]);
  for (const v of [0, 25, 50, 75, 100]) {
    svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%');
    svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', h - m.b + 15).attr('text-anchor', 'middle').text(v + '%');
  }
  svg.append('text').attr('class', 'tick').attr('x', w - m.r).attr('y', h - 2).attr('text-anchor', 'end').text('你说的把握 →');
  svg.append('line').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(100)).attr('y2', y(100)).attr('stroke', cssv('--fg-3')).attr('stroke-dasharray', '4 3');
  const base = d3.mean(QZ, q => qWin(q) ? 100 : 0);
  svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(base)).attr('y2', y(base)).attr('stroke', cssv('--c4')).attr('stroke-dasharray', '2 4');
  svg.append('text').attr('class', 'lab dim hp').attr('x', m.l + 4).attr('y', y(base) - 5).text(`题库里跑赢的比例 ${pct0(base)}`);
  const pts = B.map(([a, b]) => { const g = D.filter(d => d.p >= a && d.p <= b); return { a, b, n: g.length, px: g.length ? d3.mean(g, d => d.p) : (a + b) / 2, hy: g.length ? d3.mean(g, d => d.y) * 100 : NaN }; }).filter(p => p.n);
  svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', p => x(p.px)).attr('cy', p => y(p.hy)).attr('r', p => 4 + Math.sqrt(p.n) * 1.6)
    .attr('fill', cssv('--c1')).attr('fill-opacity', 0.6).attr('stroke', cssv('--c1'));
  if (pts.length) nearest(svg, pts, p => x(p.px), p => y(p.hy), { l: m.l, r: w - m.r, t: m.t, b: h - m.b },
    p => `<div class="t">你说 ${p.a === p.b ? p.a : p.a + '–' + p.b}% 的题</div>` + rows(['题数', p.n], ['实际跑赢', pct0(p.hy)]));
  $('calSub').textContent = '横轴是你给的把握，纵轴是这些题实际跑赢的比例；点越靠近对角线，你的把握越准。';
  const bs = D.length ? d3.mean(D, d => (d.p / 100 - d.y) ** 2) : NaN;
  $('sCal').innerHTML = D.length < 10 ? `再答${10 - D.length}题，这张图才开始有意思。题库里一年后跑赢的只有${pct0(base)}：烟蒂作为一个整体并不总是赢，赢面在“一筐”的平均里，而不在单支的胜率里。` :
    `你答了${D.length}题，平均布里尔分数${bs.toFixed(3)}，${bs < 0.25 ? '<b>比一直说“五成”好</b>：你看出了一点东西。' : '还没有比一直说“五成”好：别灰心，大多数人在单支烟蒂上都是这样，这正是要捡一筐的原因。'}`;
}

// ================================================================ 组装
function readTheme() { const a = document.documentElement.getAttribute('data-theme'); DARK = a ? a === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
function drawAll() {
  readTheme(); untip();
  drawHero(); drawKe(); drawDelist(); drawNow(); drawSec(); drawFate(); drawBasket(); drawEx(); drawDist(); drawSens();
  drawDec(); drawGap(); calc(); drawAh(); drawBank(); drawCal();
  if (PN) runScreen();
}
initFate(); initBasket(); timeline(); reefs(); drawTraps(); ahTables(); initFilters();
seg($('segDist'), ['一年', '三年'], 0, i => { distH = i ? '36' : '12'; drawDist(); });
seg($('segTrap'), ['一年', '三年'], 1, i => { trapH = i ? 36 : 12; drawTraps(); });
for (const id of ['cPb0', 'cPb1', 'cG', 'cD', 'cN']) $(id).oninput = calc;
$('qN').textContent = cnt(QZ.length);
drawAll();
nextQ();
loadPanel().then(() => { runScreen(); if (qRevealed) drawQuiz(); }).catch(() => {
  $('resSum').textContent = '这个浏览器太旧，解不开筛选用的压缩数据。请用较新的 Chrome、Edge、Safari（16.4 以上）或 Firefox（113 以上）。';
});
let rzT = null, lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rzT); rzT = setTimeout(drawAll, 150); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawAll);
new MutationObserver(drawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
