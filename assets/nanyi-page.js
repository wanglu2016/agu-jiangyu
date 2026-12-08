/* “难易”页：数据在 assets/nanyi.js（tools/make_nanyi.py 生成），这里只负责展示、筛选和排序。 */
"use strict";
const D = window.AGU_NY;
const ROWS = D.rows.map((r, i) => ({ i, code: r[0], name: r[1], mkt: r[2], grp: r[3], sec: r[4], cap: r[5], lab: r[6], pr: r[7], why: r[8], raw: r[9], ser: r[10], ex: r[11] }));
const CELLS = D.cells;                    // 顺序：景气半年、一年、五年，股价半年、一年、五年
const FEATS = D.feats, RAWK = D.rawk, FY = D.asof.fy;
const LAB = { p: '正面', n: '负面', h: '太难' }, LAB1 = { p: '正', n: '负', h: '难' };
const GRP = ['沪深300', '其后500', 'A+H的H股', '港股大公司'];
const GRPL = ['沪深300', '其后的500家（近似中证500）', 'A+H 公司的H股', '只在港股上市的大公司'];
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cssv = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const fin = v => v !== null && v !== undefined && isFinite(v);
const pct = (v, d = 0) => fin(v) ? (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d) + '%' : '—';
const fmtCap = v => !fin(v) ? '—' : v >= 10000 ? (v / 10000).toFixed(2) + '万亿' : Math.round(v).toLocaleString('zh-CN') + '亿';
const hasRule = j => CELLS[j].hi !== null || CELLS[j].lo !== null;
const cellName = j => `${CELLS[j].kind}·${CELLS[j].hz}`;

// ---------------------------------------------------------------- 理由：把特征和这家公司的数值写成一句话
const RV = (r, k) => r.raw ? r.raw[RAWK.indexOf(k)] : null;
function serStats(r) {
  const s = r.ser || []; const last = s.slice(-6);
  const ok = last.every(fin);
  const ng = ok ? last.slice(1).filter((v, i) => v > last[i]).length : null;
  const loss = last.slice(1).filter(v => fin(v) && v <= 0).length;
  const mx = Math.max(...s.filter(fin)); const pk = mx > 0 && fin(s[s.length - 1]) ? s[s.length - 1] / mx : null;
  const a = s[s.length - 6], b = s[s.length - 1]; const cg = a > 0 && b > 0 ? (Math.pow(b / a, 0.2) - 1) * 100 : null;
  return { ng, loss, pk, cg };
}
function phrase(r, f) {
  const v = k => RV(r, k), st = serStats(r);
  switch (f) {
    case 'ep': return fin(v('pe')) ? `市盈率 ${v('pe').toFixed(1)} 倍` : (fin(r.ser && r.ser[7]) && r.ser[7] <= 0 ? `${FY}年亏损` : '市盈率无意义');
    case 'bp': return fin(v('pb')) ? `市净率 ${v('pb').toFixed(2)} 倍` : '市净率无意义';
    case 'sp': return fin(v('ps')) ? `市销率 ${v('ps').toFixed(2)} 倍` : '市销率无意义';
    case 'roe': return fin(v('roe')) ? `${FY}年 ROE ${v('roe').toFixed(1)}%` : 'ROE 缺数据';
    case 'roe5': return fin(v('roe5')) ? `近五年平均 ROE ${v('roe5').toFixed(1)}%` : '平均 ROE 缺数据';
    case 'revg': return `${FY}年营收 ${pct(v('revg'), 1)}`;
    case 'nig': return fin(v('nig')) ? `${FY}年利润 ${pct(v('nig'), 1)}` : `${FY}年利润无法比较（上年亏损）`;
    case 'cash': return fin(v('cash')) ? `经营现金流是利润的 ${v('cash').toFixed(2)} 倍` : '现金流不适用';
    case 'lev': return `资产负债率 ${fin(v('lev')) ? v('lev').toFixed(0) : '—'}%`;
    case 'm1': return `近1个月股价 ${pct(v('m1'), 1)}`;
    case 'm3': return `近3个月股价 ${pct(v('m3'), 1)}`;
    case 'm12': return `近12个月股价 ${pct(v('m12'), 1)}`;
    case 'm36': return fin(v('m36')) ? `近3年股价 ${pct(v('m36'), 0)}` : '上市不满3年';
    case 'hi52': return fin(v('hi52')) ? (v('hi52') > -3 ? '股价在一年内高点附近' : `比一年内最高价低 ${Math.abs(v('hi52')).toFixed(0)}%`) : '—';
    case 'vol': return `年化波动 ${fin(v('vol')) ? v('vol').toFixed(0) : '—'}%`;
    case 'turn': return `日均换手 ${fin(v('turn')) ? v('turn').toFixed(2) : '—'}%`;
    case 'sec12': return `所在行业近12个月 ${pct(v('sec12'), 0)}`;
    case 'size': return `市值 ${fmtCap(r.cap)}元`;
    case 'ng5': return st.ng === null ? '利润历史不满六年' : `近五年里 ${st.ng} 年利润增长`;
    case 'loss5': return st.loss ? `近五年亏损 ${st.loss} 年` : '近五年没有亏损';
    case 'peak': return st.pk === null ? '利润处在低谷或亏损' : `利润是近八年最高时的 ${Math.round(st.pk * 100)}%`;
    case 'cagr5': return st.cg === null ? '五年利润增速无法计算' : `近五年利润年均 ${pct(st.cg, 1)}`;
    case 'stab': {
      const s = (r.ser || []).filter(v => fin(v) && v > 0); if (s.length < 5) return '利润历史太短或有亏损';
      const d = s.slice(1).map((v, k) => Math.log(v / s[k])), m = d.reduce((x, y) => x + y, 0) / d.length;
      const sd = Math.sqrt(d.reduce((x, y) => x + (y - m) * (y - m), 0) / d.length);
      return sd < 0.12 ? '近八年利润逐年起伏很小' : sd < 0.3 ? '近八年利润起伏不大' : '近八年利润起伏很大';
    }
  }
  return f;
}
const FEAT_HI = { ep: '市盈率低', bp: '市净率低', sp: '市销率低', roe: 'ROE 高', roe5: '五年平均 ROE 高', revg: '营收增长快', nig: '利润增长快', cash: '现金流好',
  lev: '负债率高', m1: '近1月涨得多', m3: '近3月涨得多', m12: '近12月涨得多', m36: '近3年涨得多', hi52: '离一年高点近', vol: '波动大', turn: '换手高',
  sec12: '行业近一年涨得多', size: '市值大', ng5: '近五年利润增长的次数多', loss5: '近五年亏损的次数多', peak: '利润处在近年高位', cagr5: '近五年利润增速高', stab: '利润稳定' };
function reason(r, j) {
  const L = r.lab[j];
  if (r.grp === 3) return '项目里没有这家公司的历年财报和历史行情，看不清。';
  if (!hasRule(j)) return '这一格没有任何规则在历史上做到三次对两次，所以每家都写太难。';
  const ws = (r.why[j] || []).map(f => phrase(r, FEATS[f]));
  const c = CELLS[j], p = r.pr[j];
  if (L === 'h') {
    const need = [c.hi !== null ? `≥${Math.round(c.hi * 100)}%才写正面` : '', c.lo !== null ? `≤${Math.round(c.lo * 100)}%才写负面` : ''].filter(Boolean).join('，');
    return `胜算 ${p}%，${need}。影响最大的：${ws.join('、')}。`;
  }
  if (r.mkt === 'H' && j === 5) return `按H股的估值套用A股的规律：${ws.join('、')}。港股没有历史可检验。`;
  return `主要依据：${ws.join('、')}。`;
}

// ---------------------------------------------------------------- 状态
const ST = { mkt: 'all', grp: 'all', sec: 'all', q: '', F: [null, null, null, null, null, null], sort: 'cap', dir: -1, shown: 60, sel: null, preset: null };
function base(r, skip) {
  if (ST.mkt !== 'all' && r.mkt !== ST.mkt) return false;
  if (ST.grp !== 'all' && r.grp !== +ST.grp) return false;
  if (ST.sec !== 'all' && r.sec !== +ST.sec) return false;
  if (ST.q) { const q = ST.q.trim().toLowerCase(); if (q && !(r.name.toLowerCase().includes(q) || r.code.includes(q) || (r.ex && r.ex[0] && r.ex[0].includes(q)))) return false; }
  for (let j = 0; j < 6; j++) if (j !== skip && ST.F[j] && r.lab[j] !== ST.F[j]) return false;
  return true;
}
const matched = () => ROWS.filter(r => base(r, -1));

// ---------------------------------------------------------------- 页首
function drawHero() {
  const nA = ROWS.filter(r => r.mkt === 'A').length, nH = ROWS.length - nA;
  $('hA').textContent = nA; $('hH').textContent = nH;
  let th = 0; ROWS.forEach(r => { for (const c of r.lab) if (c === 'h') th++; });
  const allH = ROWS.filter(r => r.lab === 'hhhhhh').length, allP = ROWS.filter(r => r.lab === 'pppppp').length;
  const maxP = Math.max(...ROWS.map(r => r.lab.split('p').length - 1));
  const nMax = ROWS.filter(r => r.lab.split('p').length - 1 === maxP).length;
  $('facts').innerHTML = [
    [`${Math.round(th / (ROWS.length * 6) * 100)}<small>%</small>`, `的格子写着<b>太难</b>：${ROWS.length} 家 × 6 格 = ${(ROWS.length * 6).toLocaleString('zh-CN')} 个判断`],
    [`${allH}<small>家</small>`, `六个格子<b>全是太难</b>，占候选的 ${Math.round(allH / ROWS.length * 100)}%`],
    [`${allP}<small>家</small>`, `六格全是正面。半年后、一年后的股价，没有一家能判断；最多只能写 ${maxP} 个正面，有 ${nMax} 家`]
  ].map(([n, k]) => `<li><span class="n num">${n}</span><span class="k">${k}</span></li>`).join('');
  $('how').innerHTML = `A股行情截至 ${D.asof.day}，年报截至${FY}年报；港股股价是 ${D.asof.h} 的快照。判断由程序按统一规则算出，理由是对这家公司影响最大的两个数，规则和回测见“依据”。文字由 AI 写成，会错，也会过时；不构成投资建议。`;
  const g = $('grid6'); let h = '<div></div>' + ['半年后', '一年后', '五年后'].map(x => `<div class="colh">${x}</div>`).join('');
  ['景气', '股价'].forEach((kind, a) => {
    h += `<div class="rh">${kind}</div>`;
    for (let b = 0; b < 3; b++) {
      const j = a * 3 + b, c = { p: 0, n: 0, h: 0 }; ROWS.forEach(r => c[r.lab[j]]++);
      const C = CELLS[j], tot = ROWS.length;
      const seg = ['p', 'n', 'h'].filter(k => c[k]).map(k => `<button class="${k}" style="width:${c[k] / tot * 100}%" data-j="${j}" data-v="${k}" title="${cellName(j)}：${LAB[k]} ${c[k]} 家（点一下筛出来）" aria-label="${cellName(j)} ${LAB[k]} ${c[k]} 家"></button>`).join('');
      const rule = !hasRule(j) ? `最看好的5%，后来只有 ${C.best}% 跑赢：没有一档能三次对两次`
        : [C.hi !== null ? `被判正面的，过去 ${C.shi[0]}% 说对了` : '', C.lo !== null ? `被判负面的，${C.slo[0]}% 说对了` : (C.hi !== null ? '负面看不准，不写' : '')].filter(Boolean).join('；');
      h += `<div class="box"><div class="bar">${seg}</div><div class="nums"><span class="p">正面 <b>${c.p}</b></span><span class="n">负面 <b>${c.n}</b></span><span>太难 <b>${c.h}</b></span></div><div class="rule">${rule}</div></div>`;
    }
  });
  g.innerHTML = h;
  g.querySelectorAll('.bar button').forEach(b => b.onclick = () => { ST.F = [null, null, null, null, null, null]; ST.F[+b.dataset.j] = b.dataset.v; ST.preset = null; ST.shown = 60; update(); $('shaixuan').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
}

// ---------------------------------------------------------------- 筛选控件
const PRESETS = [
  ['能看清的都正面', ['p', 'p', 'p', null, null, 'p']],
  ['景气三格都正面', ['p', 'p', 'p', null, null, null]],
  ['五年后都正面', [null, null, 'p', null, null, 'p']],
  ['景气向好、股价看不清', ['p', 'p', 'p', null, null, 'h']],
  ['半年后景气转差', ['n', null, null, null, null, null]],
  ['五年后股价负面', [null, null, null, null, null, 'n']],
  ['六格全是太难', ['h', 'h', 'h', 'h', 'h', 'h']],
  ['六格全是正面', ['p', 'p', 'p', 'p', 'p', 'p']],
  ['清空', [null, null, null, null, null, null]]
];
function drawControls() {
  let h = '<div></div>' + ['半年后', '一年后', '五年后'].map(x => `<div class="colh">${x}</div>`).join('');
  ['景气', '股价'].forEach((kind, a) => {
    h += `<div class="rh">${kind}</div>`;
    for (let b = 0; b < 3; b++) {
      const j = a * 3 + b;
      const cnt = { p: 0, n: 0, h: 0 }; let any = 0;
      ROWS.forEach(r => { if (base(r, j)) { cnt[r.lab[j]]++; any++; } });
      h += `<span class="seg" role="group" aria-label="${cellName(j)}">` +
        [[null, '不限', any], ['p', '正', cnt.p], ['n', '负', cnt.n], ['h', '难', cnt.h]].map(([v, t, n]) =>
          `<button class="${v ? 'v' + v : ''}" data-j="${j}" data-v="${v || ''}" aria-pressed="${ST.F[j] === v}" ${v && !n && ST.F[j] !== v ? 'disabled' : ''} title="${cellName(j)}：${v ? LAB[v] : '不限'}（${n} 家）">${t}<small>${n}</small></button>`).join('') + '</span>';
    }
  });
  $('f6').innerHTML = h;
  $('f6').querySelectorAll('button').forEach(b => b.onclick = () => { const j = +b.dataset.j; ST.F[j] = b.dataset.v || null; ST.preset = null; ST.shown = 60; update(); });
  $('presets').innerHTML = PRESETS.map(([t, f], k) => `<button data-k="${k}" class="${ST.preset === k ? 'on' : ''}">${t}</button>`).join('');
  $('presets').querySelectorAll('button').forEach(b => b.onclick = () => { const k = +b.dataset.k; ST.F = PRESETS[k][1].slice(); ST.preset = PRESETS[k][0] === '清空' ? null : k; ST.shown = 60; update(); });
}

// ---------------------------------------------------------------- 结果表
const LORD = { p: 2, h: 1, n: 0 };
function sortRows(list) {
  const k = ST.sort, d = ST.dir;
  const key = r => k === 'cap' ? (r.cap || 0) : k === 'name' ? r.name : k.startsWith('c') ? (LORD[r.lab[+k.slice(1)]] * 1000 + (fin(r.pr[+k.slice(1)]) ? r.pr[+k.slice(1)] : 0)) : 0;
  return list.slice().sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * d || (b.cap || 0) - (a.cap || 0); });
}
function chip(r, j) {
  const L = r.lab[j]; const p = hasRule(j) && fin(r.pr[j]) && r.grp !== 3 ? `<small>${r.pr[j]}</small>` : '';
  return `<span class="chip ${L}">${LAB1[L]}${p}</span>`;
}
function drawTable() {
  const list = sortRows(matched()); const nA = list.filter(r => r.mkt === 'A').length;
  const F = ST.F; const allP = F.every(v => v === 'p');
  $('count').innerHTML = `<b class="num">${list.length}</b>家符合（A股 ${nA}，H股 ${list.length - nA}）` +
    (allP ? '。半年后、一年后的股价这两格，历史上没有任何规则能做到三次对两次，所以没有一家能六格全是正面。' : '');
  const th = (k, t, sub, cls = '') => `<th class="s ${cls} ${ST.sort === k ? 'sorted' : ''}" data-k="${k}">${t}${ST.sort === k ? (ST.dir < 0 ? ' ↓' : ' ↑') : ''}${sub ? `<span class="grp">${sub}</span>` : ''}</th>`;
  let h = `<thead><tr>${th('name', '公司', '', 'l')}<th class="l mkc">市场</th><th class="l secc">行业</th>${th('cap', '市值', '元', 'capc')}` +
    CELLS.map((c, j) => th('c' + j, c.hz, c.kind)).join('') + '</tr></thead><tbody>';
  if (!list.length) h += `<tr><td colspan="10" class="empty">没有符合的公司。${allP ? '' : '换一个组合试试。'}</td></tr>`;
  for (const r of list.slice(0, ST.shown))
    h += `<tr data-i="${r.i}" class="${ST.sel === r.i ? 'sel' : ''}"><td class="l"><span class="nm">${esc(r.name)}</span><span class="cd">${r.code}</span></td>` +
      `<td class="l mkc"><span class="mk ${r.mkt === 'H' ? 'h' : ''}">${r.mkt} · ${GRP[r.grp]}</span></td><td class="l secc">${r.sec >= 0 ? esc(D.sec[r.sec]) : '—'}</td><td class="r capc">${fmtCap(r.cap)}</td>` +
      CELLS.map((c, j) => `<td>${chip(r, j)}</td>`).join('') + '</tr>';
  $('tRes').innerHTML = h + '</tbody>';
  $('tRes').querySelectorAll('th.s').forEach(t => t.onclick = () => { const k = t.dataset.k; if (ST.sort === k) ST.dir = -ST.dir; else { ST.sort = k; ST.dir = k === 'name' ? 1 : -1; } drawTable(); });
  $('tRes').querySelectorAll('tbody tr[data-i]').forEach(tr => tr.onclick = () => { ST.sel = +tr.dataset.i; drawTable(); drawCard(true); });
  const more = $('more'); more.hidden = list.length <= ST.shown; more.textContent = `再看 ${Math.min(60, list.length - ST.shown)} 家（还有 ${list.length - ST.shown} 家）`;
}
$('more').onclick = () => { ST.shown += 60; drawTable(); };

// ---------------------------------------------------------------- 一家公司
function drawCard(scroll) {
  const card = $('card');
  if (ST.sel === null) { card.hidden = true; return; }
  const r = ROWS[ST.sel]; card.hidden = false;
  const kv = [];
  kv.push(['市值', fmtCap(r.cap) + '元']);
  if (r.grp === 3) {
    kv.push(['股价', r.ex[1] + ' 港元']); if (fin(r.raw[0])) kv.push(['市盈率', r.raw[0] + ' 倍']); if (fin(r.ex[4])) kv.push(['股息率', r.ex[4] + '%']);
  } else {
    if (fin(RV(r, 'pe'))) kv.push([r.mkt === 'H' ? '市盈率（按H股价）' : '市盈率', RV(r, 'pe').toFixed(1) + ' 倍']);
    if (fin(RV(r, 'pb'))) kv.push([r.mkt === 'H' ? '市净率（按H股价）' : '市净率', RV(r, 'pb').toFixed(2) + ' 倍']);
    if (fin(RV(r, 'roe'))) kv.push([`${FY}年 ROE`, RV(r, 'roe').toFixed(1) + '%']);
    kv.push([`${FY}年利润`, pct(RV(r, 'nig'), 1)]);
    kv.push(['近12个月股价', pct(RV(r, 'm12'), 1) + (r.mkt === 'H' ? '（A股）' : '')]);
    if (r.mkt === 'H' && r.ex) kv.push(['A股比H股贵', pct(r.ex[3], 0)]);
  }
  const cells = CELLS.map((c, j) => {
    const L = r.lab[j], p = hasRule(j) && r.grp !== 3 && fin(r.pr[j]) ? `<small>胜算 ${r.pr[j]}%</small>` : '';
    return `<div class="cell ${L}"><div class="t">${cellName(j)}</div><div class="v">${LAB[L]}${p}</div><div class="w">${esc(reason(r, j))}</div></div>`;
  }).join('');
  const kcode = r.mkt === 'A' ? r.code : (r.ex && r.ex[0]);
  const links = [];
  if (kcode) { links.push(`<a href="kanshu.html#s=${kcode}&k=pe,pb,roe,revg,nig,m12,cash">在“看数”里查${r.mkt === 'H' ? '它的A股' : '这家'}</a>`); links.push(`<a href="index.html#co=${kcode}">在地图上看</a>`); }
  if (r.mkt === 'A') { const h = ROWS.find(x => x.mkt === 'H' && x.ex && x.ex[0] === r.code); if (h) links.push(`<a href="#" data-i="${h.i}" class="jump">它的H股（${h.code}）</a>`); }
  if (r.mkt === 'H' && r.ex && r.ex[0]) { const a = ROWS.find(x => x.mkt === 'A' && x.code === r.ex[0]); if (a) links.push(`<a href="#" data-i="${a.i}" class="jump">它的A股（${a.code}）</a>`); }
  card.innerHTML = `<h4>${esc(r.name)} <small>${r.code} · ${r.mkt}股 · ${GRPL[r.grp]}${r.sec >= 0 ? ' · ' + esc(D.sec[r.sec]) : ''}</small></h4>
    <div class="kv">${kv.map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}</div>
    <div class="cells">${cells}</div>
    ${r.ser && r.ser.some(fin) ? `<div class="niplot" id="niplot"></div>` : ''}
    <div class="links">${links.join('')}</div>`;
  card.querySelectorAll('a.jump').forEach(a => a.onclick = e => { e.preventDefault(); ST.sel = +a.dataset.i; drawTable(); drawCard(false); });
  if (r.ser && r.ser.some(fin)) drawNI(r);
  if (scroll) card.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}
function drawNI(r) {
  const el = $('niplot'), w = Math.min(520, el.clientWidth || 520), h = 120, m = { l: 44, r: 8, t: 18, b: 20 };
  const ys = r.ser.map((v, k) => [D.fy0 + k, v]).filter(d => fin(d[1]));
  const x = d3.scaleBand(ys.map(d => d[0]), [m.l, w - m.r]).padding(0.25);
  const ext = d3.extent([0, ...ys.map(d => d[1])]); const y = d3.scaleLinear(ext, [h - m.b, m.t]).nice(3);
  const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', '近八年归母净利润');
  svg.append('text').attr('class', 'tick').attr('x', m.l).attr('y', 11).text(`归母净利润（亿元）${r.mkt === 'H' ? '，A股年报' : ''}`);
  y.ticks(3).forEach(v => { svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', cssv('--line')); svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(Math.abs(v) >= 100 ? Math.round(v) : +v.toFixed(1)); });
  ys.forEach(([yr, v]) => {
    svg.append('rect').attr('x', x(yr)).attr('width', x.bandwidth()).attr('y', Math.min(y(0), y(v))).attr('height', Math.max(1, Math.abs(y(v) - y(0)))).attr('rx', 2).attr('fill', v >= 0 ? cssv('--fg-2') : cssv('--neg'));
    svg.append('text').attr('class', 'tick').attr('x', x(yr) + x.bandwidth() / 2).attr('y', h - 5).attr('text-anchor', 'middle').text(String(yr).slice(2));
  });
}

// ---------------------------------------------------------------- 依据
const DEF = {
  J6: `下一份年报（${FY + 1}年报，${FY + 2}年4月底前公布）的归母净利润比${FY}年高为正面，低为负面。`,
  J12: `${FY + 2}年的利润比${FY + 1}年高为正面，低为负面。`,
  J60: `${FY + 6}年的利润比${FY + 1}年高为正面，低为负面。`,
  P6: '6个月后的复权涨幅，跑赢候选池的中位数为正面，跑输为负面。',
  P12: '12个月后的复权涨幅，跑赢 / 跑输候选池的中位数。',
  P60: '60个月后的复权涨幅，跑赢 / 跑输候选池的中位数。'
};
function drawRules() {
  const pos = cssv('--pos'), neg = cssv('--neg'), fg3 = cssv('--fg-3'), line = cssv('--line-2');
  $('rules').innerHTML = CELLS.map((c, j) => {
    const now = { p: 0, n: 0, h: 0 }; ROWS.forEach(r => now[r.lab[j]]++);
    let v;
    if (!hasRule(j)) v = `<b class="h">一律太难。</b>最看好的5%，后来只有 ${c.best}% 跑赢；最不看好的5%，${c.worst}% 跑输，和抛硬币差不多。`;
    else {
      const a = c.hi !== null ? `胜算 ≥ ${Math.round(c.hi * 100)}% 写<b class="p">正面</b>：过去被这样判的，留出检验 ${c.shi[0]}% 说对（${c.shi[1].toLocaleString('zh-CN')} 次）${c.shi[2] !== null ? `，滚动检验 ${c.shi[2]}%` : '，五年太长，做不了滚动检验'}。` : '';
      const b = c.lo !== null ? `胜算 ≤ ${Math.round(c.lo * 100)}% 写<b class="n">负面</b>：留出检验 ${c.slo[0]}% 说对（${c.slo[1].toLocaleString('zh-CN')} 次）${c.slo[2] !== null ? `，滚动检验 ${c.slo[2]}%` : ''}。` : `<b class="h">负面</b>看不准（最不看好的5%，后来只有 ${c.worst}% 真的负面），不写。`;
      v = a + b;
    }
    const fac = c.coef.map(([k, b]) => `${FEAT_HI[k]}<b>${b > 0 ? '＋' : '－'}</b>`).join('、');
    return `<div class="rul"><h4>${cellName(j)}</h4><div class="meta">基础比例 ${c.base}% · ${c.y0}–${c.y1}年出发的样本</div>
      <div class="def">${DEF[c.k]}</div><div class="verdict">${v}</div>
      <div class="by" data-j="${j}"></div>
      <div class="fac">模型最看重：${fac}（＋偏向正面，－偏向负面）${hasRule(j) ? '' : '。这一格达不到门槛，只供参考'}</div>
      <div class="fac">现在：正面 <b>${now.p}</b> · 负面 <b>${now.n}</b> · 太难 <b>${now.h}</b></div></div>`;
  }).join('');
  $('rules').querySelectorAll('.by').forEach(el => {
    const c = CELLS[+el.dataset.j]; const data = c.byyr;
    if (!hasRule(+el.dataset.j)) { el.remove(); return; }
    const w = Math.max(200, el.clientWidth), h = 74, m = { l: 26, r: 4, t: 6, b: 16 };
    const x = d3.scaleBand(data.map(d => d[0]), [m.l, w - m.r]).padding(0.2), y = d3.scaleLinear([0, 100], [h - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', `${cellName(+el.dataset.j)}逐年命中率`);
    [0, 50, 100].forEach(v => svg.append('text').attr('class', 'tick').attr('x', m.l - 4).attr('y', y(v) + 3).attr('text-anchor', 'end').text(v));
    svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(66.7)).attr('y2', y(66.7)).attr('stroke', fg3).attr('stroke-dasharray', '3 3');
    svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', line);
    const bw = x.bandwidth() / 2;
    data.forEach(([yr, ph, nh, pl, nl]) => {
      if (ph !== null) svg.append('rect').attr('x', x(yr)).attr('width', bw).attr('y', y(ph)).attr('height', y(0) - y(ph)).attr('fill', pos).append('title').text(`${yr}年出发：判正面 ${nh} 次，对了 ${ph}%`);
      if (pl !== null) svg.append('rect').attr('x', x(yr) + bw).attr('width', bw).attr('y', y(pl)).attr('height', y(0) - y(pl)).attr('fill', neg).append('title').text(`${yr}年出发：判负面 ${nl} 次，对了 ${pl}%`);
      if (data.length <= 14) svg.append('text').attr('class', 'tick').attr('x', x(yr) + x.bandwidth() / 2).attr('y', h - 3).attr('text-anchor', 'middle').text(String(yr).slice(2));
    });
  });
  const tp = (c, s, t) => t === null ? '—' : `${s[0]}% / ${s[2] !== null ? s[2] + '%' : '—'}`;
  $('tRules').innerHTML = `<thead><tr><th>格子</th><th>基础比例</th><th>正面门槛</th><th>正面命中<br>留出/滚动</th><th>负面门槛</th><th>负面命中<br>留出/滚动</th><th>现在 正/负/难</th></tr></thead><tbody>` +
    CELLS.map((c, j) => { const now = { p: 0, n: 0, h: 0 }; ROWS.forEach(r => now[r.lab[j]]++);
      return `<tr><td>${cellName(j)}</td><td>${c.base}%</td><td>${c.hi !== null ? '≥' + Math.round(c.hi * 100) + '%' : '不写'}</td><td>${tp(c, c.shi, c.hi)}</td><td>${c.lo !== null ? '≤' + Math.round(c.lo * 100) + '%' : '不写'}</td><td>${tp(c, c.slo, c.lo)}</td><td>${now.p} / ${now.n} / ${now.h}</td></tr>`; }).join('') + '</tbody>';
}

// ---------------------------------------------------------------- 文字与边界
function drawText() {
  const s3 = ROWS.filter(r => r.lab.slice(0, 3) === 'ppp'), s4 = s3.filter(r => r.lab[5] === 'p');
  const hk = ROWS.filter(r => r.grp === 3).length, ah = ROWS.filter(r => r.grp === 2).length;
  $('t1').innerHTML = `景气三格都是正面的有 <b>${s3.length}</b> 家，其中五年后股价也正面的 <b>${s4.length}</b> 家，这已经是能做到的“最多正面”。`;
  const nRule = CELLS.filter((c, j) => hasRule(j)).length;
  $('t2').innerHTML = `六个格子里只有 <b>${nRule}</b> 个能开口，而且多数只敢说正面：利润一年后、五年后会不会变差，股价五年后之外的任何时段，历史上都没法三次对两次。`;
  const lim = [
    `A股行情截至 ${D.asof.day}（看数数据的最后一个月末），年报截至${FY}年报；季报没有收录，${FY + 1}年前三季度的业绩只能通过股价间接反映。港股股价是 ${D.asof.h} 的快照，港元按 ${D.asof.fx} 折人民币。`,
    `候选池：沪深300用 GitHub 上 yfiua/index-constituents 每月自动抓取的公开名单（${(/(\d{4})(\d{2})(\d{2})/.exec(D.csi300) || []).slice(1).map(Number).join('-')}${D.dropped.length ? '，去掉已退市的 ' + D.dropped.join('、') : ''}）；其余按近12个月平均总市值从大到小补足800家，近似中证500，和官方名单会有出入。名称带 ST、上市不满一年的不进。总市值含H股等境外股份并按A股价格折算，与地图同口径。`,
    `H股：A+H 公司的H股 ${ah} 家（绝大多数在港股通内），加上项目快照里标为港股通的港股大公司 ${hk} 家。港股通的600多家里，其余约400家较小的公司项目里没有数据，这一版没有收录。`,
    'A+H 公司：景气三格是同一家公司，照抄A股的判断；股价·五年后把市盈率、市净率、市销率按两地股价换成H股的，再套用A股的模型，港股没有历史可以检验。只在港股上市的大公司，项目里没有它们的历年财报和历史行情，六格都写太难，这和“看不懂”不是一回事。',
    '回测：景气三格用2014–2025年每年10月末的截面（与现在同一时点：上一年年报已出、当年年报未出），股价三格用每个月末的截面。五年后的两格只有2014–2020（景气）或2014–2021年（股价）出发的样本，基本是同一段行情，规律可能会变。',
    '门槛：一家公司的胜算至少是三分之二、并且比基础比例高十个百分点，才写正面（负面同理）；这一格被判正面（负面）的那组，在留出检验和滚动检验里都要至少三次对两次、不少于200个样本，否则这一边一律太难。',
    '理由只列对这家公司判断影响最大的两个数，是统计上的关联，不是因果。利润指归母净利润，亏损的比较按数值大小。',
    '本页的判断由程序按统一规则算出，文字说明由 AI（Claude）编写，会有错漏，欢迎在 Issues 中指出。不构成投资建议。'
  ];
  $('limits').innerHTML = lim.map(x => `<li>${esc(x)}</li>`).join('');
  $('footLim').innerHTML = lim.slice(0, 3).concat(lim.slice(6)).map(x => `<li>${esc(x)}</li>`).join('');
}

// ---------------------------------------------------------------- 启动
function update() { drawControls(); drawTable(); drawCard(false); writeHash(); }
function writeHash() {
  const f = ST.F.map(v => v || '-').join('');
  try { history.replaceState(null, '', f === '------' && ST.mkt === 'all' ? location.pathname : `#f=${f}${ST.mkt !== 'all' ? '&m=' + ST.mkt : ''}`); } catch (e) { /* 本地文件 */ }
}
function readHash() {
  const m = /f=([pnh-]{6})/.exec(location.hash); if (m) ST.F = m[1].split('').map(c => c === '-' ? null : c);
  const k = /m=(A|H)/.exec(location.hash); if (k) ST.mkt = k[1];
}
D.sec.forEach((s, k) => { if (ROWS.some(r => r.sec === k)) $('selSec').insertAdjacentHTML('beforeend', `<option value="${k}">${esc(s)}</option>`); });
$('segMkt').querySelectorAll('button').forEach(b => b.onclick = () => { ST.mkt = b.dataset.v; $('segMkt').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); ST.shown = 60; update(); });
$('selGrp').onchange = e => { ST.grp = e.target.value; ST.shown = 60; update(); };
$('selSec').onchange = e => { ST.sec = e.target.value; ST.shown = 60; update(); };
$('q').oninput = e => { ST.q = e.target.value; ST.shown = 60; update(); };
readHash();
$('segMkt').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === ST.mkt));
drawHero(); drawText(); drawRules(); update();
let rsT = 0, lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rsT); rsT = setTimeout(() => { drawRules(); drawCard(false); }, 160); });
const redraw = () => { drawRules(); drawCard(false); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
const navA = [...document.querySelectorAll('#bar nav a')], secs = navA.map(a => document.querySelector(a.getAttribute('href')));
const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) navA.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }, { rootMargin: '-45% 0px -50% 0px' });
secs.forEach(s => io.observe(s));
