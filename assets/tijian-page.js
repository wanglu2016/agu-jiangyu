/* 体检页：计算核心、基准率之书和界面。数据来自 assets/tijian.js（tools/make_tijian.py 生成）。
   计算核心与 tools/make_tijian.py 的口径一致：每行是一个“公司×起点”，参考类的基准率当场计算；
   缺年报的公司按本类在有年报公司中的比例分摊进本类，估计值按它们的平均结局计，区间取最坏/最好的结局。 */
// 体检的计算核心：读 rows.csv 的列，算参考类的基准率与缺数据区间。与 engine.py 同一算法。
const E = (() => {
  const NUMS = ['y','j','sec','cpct','cap','pe','pb','roe','roe5','nig','revg','cash','flag','m12','r12','r36','r60','pe36','pe60','g3','g5','g10','rg5','rm3','rm5','rm10','rmin5','f'];
  const TRI = { pbrec: 4, loss5: 6, pos5: 8, up1: 10, prof1: 12, prof3: 14, past5: 16 };
  let C = null, N = 0, META = null, BY = [], WF = [], NF = [];
  const ok = x => x === x;
  function load(csv, meta) {
    META = meta;
    const lines = csv.split('\n'); const head = lines[0].split(',');
    const idx = NUMS.map(k => head.indexOf(k));
    N = 0; for (let i = 1; i < lines.length; i++) if (lines[i]) N++;
    C = {}; for (const k of NUMS) C[k] = k === 'f' ? new Int32Array(N) : new Float32Array(N);
    let r = 0;
    for (let i = 1; i < lines.length; i++) {
      const L = lines[i]; if (!L) continue;
      const p = L.split(',');
      for (let c = 0; c < NUMS.length; c++) { const v = p[idx[c]]; const k = NUMS[c]; C[k][r] = v === '' ? (k === 'f' ? 0 : NaN) : +v; }
      r++;
    }
    const Y = meta.years.length; BY = []; WF = []; NF = [];
    for (let y = 0; y < Y; y++) { BY.push([]); WF.push([]); NF.push([]); }
    for (let i = 0; i < N; i++) { const y = C.y[i]; BY[y].push(i); (C.f[i] & 1 ? WF : NF)[y].push(i); }
    // 每个起点里市盈率（>0）的分位
    C.pepct = new Float32Array(N).fill(NaN);
    for (let y = 0; y < Y; y++) {
      const a = BY[y].filter(i => ok(C.pe[i]) && C.pe[i] > 0).sort((p, q) => C.pe[p] - C.pe[q]);
      const vals = a.map(i => C.pe[i]);
      for (const i of a) { let lo = 0, hi = vals.length; const v = C.pe[i]; while (lo < hi) { const m = (lo + hi) >> 1; if (vals[m] < v) lo = m + 1; else hi = m; } C.pepct[i] = (lo + 0.5) / vals.length * 100; }
    }
    return N;
  }
  const hasf = i => (C.f[i] & 1) === 1;
  const dl = (i, h) => (C.f[i] & (h === 12 ? 2 : h === 36 ? 4 : 8)) !== 0;
  const tri = (i, k) => { const v = (C.f[i] >> TRI[k]) & 3; return v === 0 ? null : v === 2; };
  const HI = { 12: 0, 36: 1, 60: 2 };
  // 有结果的起点
  function coh(h, fy) {
    const out = [];
    for (let y = 0; y < META.years.length; y++) {
      if (h && META.bm[y][HI[h]] == null) continue;
      if (fy && META.years[y] - 1 + fy > 2025) continue;
      out.push(y);
    }
    return out;
  }
  // 结局：1 成功，0 失败，2 成功但期间退市（下界按失败算），-1 未知
  const O = {
    beat: h => i => { const v = C['r' + h][i]; if (!ok(v)) return -1; return v > META.bm[C.y[i]][HI[h]] ? (dl(i, h) ? 2 : 1) : 0; },
    tri: (k, want = true) => i => { const v = tri(i, k); return v === null ? -1 : (v === want ? 1 : 0); },
    ge: (k, x) => i => { const v = C[k][i]; return ok(v) ? (v >= x ? 1 : 0) : -1; },
    retge: (h, tgt) => i => { const v = C['r' + h][i]; if (!ok(v)) return -1; return v >= tgt ? (dl(i, h) ? 2 : 1) : 0; },
    pege: (h, x) => i => { const v = C['pe' + h][i]; if (ok(v)) return v >= x ? 1 : 0; return dl(i, h) ? -1 : 0; },
    and: (a, b) => i => { const p = a(i), q = b(i); if (p === 0 || q === 0) return 0; if (p < 0 || q < 0) return -1; return (p === 2 || q === 2) ? 2 : 1; },
  };
  // 参考类的基准率。缺年报的公司按本类在有年报公司中的比例分摊进本类：估计值按它们的平均结局计，区间取最坏/最好的结局。
  function rate(filt, usesF, out, cohorts) {
    let n = 0, s = 0, sdl = 0, u = 0, M = 0, lo = 0, hi = 0, mid = 0; const comp = new Set(); const yr = {};
    for (const y of cohorts) {
      const pool = usesF ? WF[y] : BY[y];
      let ys = 0, yk = 0, mem = 0;
      for (const i of pool) {
        if (!filt(i)) continue;
        mem++; n++; comp.add(C.j[i]);
        const o = out(i);
        if (o < 0) { u++; continue; }
        yk++;
        if (o >= 1) { s++; ys++; if (o === 2) sdl++; }
      }
      if (yk) yr[META.years[y]] = [ys / yk, yk];
      if (usesF && WF[y].length && mem) {
        const m = mem / WF[y].length * NF[y].length;
        let fs = 0, fs2 = 0, fl = 0, fu = 0;
        for (const i of NF[y]) { const o = out(i); if (o === 1) fs++; else if (o === 2) fs2++; else if (o === 0) fl++; else fu++; }
        lo += Math.max(0, m - (fl + fs2 + fu));
        hi += Math.min(m, fs + fs2 + fu);
        const kn = fs + fs2 + fl;
        mid += m * (kn ? (fs + fs2) / kn : (yk ? ys / yk : 0));
        M += m;
      }
    }
    const known = n - u, tot = known + M;
    return { pt: tot ? (s + mid) / tot : NaN, lo: n + M ? (s - sdl + lo) / (n + M) : NaN, hi: n + M ? (s + u + hi) / (n + M) : NaN, n, comp: comp.size, yr };
  }
  // 价格反推：年化回报 ≈ (1+g)·(期末PE/现在PE)^(1/N) − 1 + 股息率；股息率 = 分红率 ÷ √(现在PE·期末PE)
  function implied(pe0, pen, n, r, d) {
    const y = d / Math.sqrt(pe0 * pen);
    const g = (1 + r - y) / Math.pow(pen / pe0, 1 / n) - 1;
    return { g, roe: g / (1 - d), y };
  }
  function cap2pct(cap) {
    const q = META.capq; if (cap <= q[0]) return 0.5;
    for (let i = 0; i < 100; i++) if (q[i] <= cap && cap <= q[i + 1]) return i + (cap - q[i]) / ((q[i + 1] - q[i]) || 1);
    return 99.5;
  }
  function classes(inp) {
    const S = inp.sec, R0 = inp.roe, P0 = inp.pe, G0 = inp.g, CP = cap2pct(inp.cap);
    const wR = Math.max(4, 0.2 * Math.abs(R0)), wG = Math.max(10, 0.3 * Math.abs(G0));
    const fR = i => Math.abs(C.roe[i] - R0) <= wR;
    const fP = i => ok(C.pe[i]) && C.pe[i] >= P0 / 1.3 && C.pe[i] <= P0 * 1.3;
    const fG = i => Math.abs(C.nig[i] - G0) <= wG;
    const fS = i => C.sec[i] === S;
    const fC = i => Math.abs(C.cpct[i] - CP) <= 12;
    const all = [
      { k: 'all', nm: '全市场', f: () => true, F: false, d: 0, how: '同一起点的全部参照公司' },
      { k: 'sec', nm: '同行业', f: fS, F: false, d: 1, how: `行业：${META.sect[S] ? META.sect[S][0] : '—'}` },
      { k: 'cap', nm: '规模相近', f: fC, F: false, d: 1, how: `市值排在当时全市场第 ${Math.max(0, CP - 12).toFixed(0)}–${Math.min(100, CP + 12).toFixed(0)} 百分位` },
      { k: 'roe', nm: '回报率相近', f: fR, F: true, d: 1, how: `净资产收益率 ${(R0 - wR).toFixed(0)}%–${(R0 + wR).toFixed(0)}%` },
      { k: 'pe', nm: '估值相近', f: fP, F: true, d: 1, how: `市盈率 ${(P0 / 1.3).toFixed(1)}–${(P0 * 1.3).toFixed(1)} 倍` },
      { k: 'g', nm: '增速相近', f: fG, F: true, d: 1, how: `上一年利润增速 ${(G0 - wG).toFixed(0)}%–${(G0 + wG).toFixed(0)}%` },
      { k: 'roe+pe', nm: '回报率＋估值', f: i => fR(i) && fP(i), F: true, d: 2 },
      { k: 'sec+roe', nm: '同行业＋回报率', f: i => fS(i) && fR(i), F: true, d: 2 },
      { k: 'sec+pe', nm: '同行业＋估值', f: i => fS(i) && fP(i), F: true, d: 2 },
      { k: 'roe+pe+g', nm: '回报率＋估值＋增速', f: i => fR(i) && fP(i) && fG(i), F: true, d: 3 },
      { k: 'sec+roe+pe', nm: '同行业＋回报率＋估值', f: i => fS(i) && fR(i) && fP(i), F: true, d: 3 },
    ];
    const H = Object.fromEntries(all.filter(c => c.how).map(c => [c.k, c.how]));
    for (const c of all) if (!c.how) c.how = c.k.split('+').map(k => H[k]).join('；');
    return all;
  }
  // 对一个判断做体检
  function check(inp) {
    const N_ = inp.n, h = { 3: 36, 5: 60 }[N_] || null;
    const im = implied(inp.pe, inp.pen, N_, inp.r, inp.d);
    const gk = { 3: 'g3', 5: 'g5', 10: 'g10' }[N_], rk = { 3: 'rm3', 5: 'rm5', 10: 'rm10' }[N_];
    const tgt = (Math.pow(1 + inp.r, N_) - 1) * 100;
    const P = [
      { k: 'p1', out: O.ge(gk, im.g * 100), fy: N_ },
      { k: 'p2', out: O.ge(rk, im.roe * 100), fy: N_ },
    ];
    if (h) {
      const o3 = O.pege(h, inp.pen);
      P.push({ k: 'p3', out: o3, h });
      P.push({ k: 'p13', out: O.and(O.ge(gk, im.g * 100), o3), h });
      P.push({ k: 'p4', out: O.retge(h, tgt), h });
    }
    const cls = classes(inp);
    for (const c of cls) {
      c.r = {};
      for (const p of P) c.r[p.k] = rate(c.f, c.F, p.out, p.h ? coh(p.h) : coh(null, p.fy));
      const any = c.r.p1; c.n = any.n; c.comp = any.comp;
      c.valid = c.k !== 'all' && c.n >= 30 && c.comp >= 10;
    }
    const V = {};
    for (const p of P) V[p.k] = verdict(cls.filter(c => c.valid).map(c => c.r[p.k]));
    const valid = cls.filter(c => c.valid);
    const best = valid.slice().sort((a, b) => b.d - a.d || b.n - a.n)[0] || cls[0];
    return { im, tgt, h, P: P.map(p => p.k), cls, V, best };
  }
  // 三值：全部有效参考类的上界 ≤ 1/3 → 历史上多半没做到；下界 ≥ 2/3 → 多半做到了；估计值相差 25 个百分点以上 → 取决于拿谁比；其余 → 说不清
  function verdict(rs) {
    rs = rs.filter(r => ok(r.pt));
    if (!rs.length) return { v: 'na', lo: NaN, hi: NaN };
    const mn = Math.min(...rs.map(r => r.pt)), mx = Math.max(...rs.map(r => r.pt));
    let v = 'mid';
    if (rs.every(r => r.hi <= 1 / 3)) v = 'no';
    else if (rs.every(r => r.lo >= 2 / 3)) v = 'yes';
    else if (mx - mn >= 0.25) v = 'split';
    return { v, lo: mn, hi: mx };
  }
  return { load, rate, coh, O, check, implied, classes, verdict, cap2pct, get C() { return C; }, get META() { return META; }, get N() { return N; }, hasf, tri, BY: () => BY };
})();

// 基准率之书：20 条常见说法，各自精确成一条可以对答案的命题。t：abs 看成功率本身，rel 看是否比全部公司高（low：说法认为更低）。
const BOOK = (E) => {
  const C = E.C, O = E.O, ok = x => x === x;
  const nonfin = i => C.sec[i] > 2;
  return [
    { g: '生意', s: '好生意会一直好', p: '去年净资产收益率 ≥ 20% 的公司，此后五年每年都 ≥ 15%', f: i => C.roe[i] >= 20, F: true, o: O.ge('rmin5', 15), c: [null, 5], t: 'abs' },
    { g: '生意', s: '高增长会延续', p: '去年利润增长 ≥ 30% 的公司，此后五年利润年化增长 ≥ 15%', f: i => C.nig[i] >= 30, F: true, o: O.ge('g5', 15), c: [null, 5], t: 'abs' },
    { g: '生意', s: '营收高增长会延续', p: '去年营收增长 ≥ 30% 的公司，此后五年营收年化增长 ≥ 15%', f: i => C.revg[i] >= 30, F: true, o: O.ge('rg5', 15), c: [null, 5], t: 'abs' },
    { g: '生意', s: '利润大跌后会反弹', p: '去年利润下滑 ≥ 30% 的公司，今年利润回升', f: i => C.nig[i] <= -30, F: true, o: O.tri('up1'), c: [null, 1], t: 'rel' },
    { g: '生意', s: '亏损公司明年会扭亏', p: '去年亏损的公司，今年盈利', f: i => E.hasf(i) && !(C.pe[i] > 0), F: true, o: O.tri('prof1'), c: [null, 1], t: 'abs' },
    { g: '生意', s: '连续五年赚钱的公司很稳', p: '过去五年年年盈利的公司，此后五年也年年盈利', f: i => E.tri(i, 'past5') === true, F: true, o: O.tri('pos5'), c: [null, 5], t: 'abs' },
    { g: '生意', s: '利润含金量低是危险信号', p: '三年经营现金流不到利润一半的非金融公司，此后五年出现亏损', f: i => nonfin(i) && C.cash[i] < 0.5, F: true, o: O.tri('loss5'), c: [null, 5], t: 'rel' },
    { g: '生意', s: '财报疑点多的公司容易出事', p: '有两个以上财报疑点的公司，此后五年出现亏损', f: i => C.flag[i] >= 2, F: true, o: O.tri('loss5'), c: [null, 5], t: 'rel' },
    { g: '估值', s: '高估值靠高增长消化', p: '市盈率 ≥ 50 倍的公司，此后五年利润年化增长 ≥ 15%', f: i => C.pe[i] >= 50, F: true, o: O.ge('g5', 15), c: [null, 5], t: 'abs' },
    { g: '估值', s: '高估值股票长期也能跑赢', p: '市盈率 ≥ 50 倍的公司，此后五年跑赢大盘', f: i => C.pe[i] >= 50, F: true, o: O.beat(60), c: [60, null], t: 'rel' },
    { g: '估值', s: '低估值是安全边际', p: '市盈率 ≤ 10 倍的公司，此后五年跑赢大盘', f: i => C.pe[i] > 0 && C.pe[i] <= 10, F: true, o: O.beat(60), c: [60, null], t: 'rel' },
    { g: '估值', s: '低市盈率常常是利润要掉', p: '市盈率在当时最低一成的公司，今年利润下滑', f: i => C.pepct[i] <= 10, F: true, o: O.tri('up1', false), c: [null, 1], t: 'rel' },
    { g: '估值', s: '破净迟早会回到净资产', p: '市净率 < 1 的公司，三年内有月末回到净资产以上', f: i => C.pb[i] < 1, F: true, o: O.tri('pbrec'), c: [36, null], t: 'abs', nobase: true },
    { g: '估值', s: '破净股是便宜货', p: '市净率 < 1 的公司，此后三年跑赢大盘', f: i => C.pb[i] < 1, F: true, o: O.beat(36), c: [36, null], t: 'rel' },
    { g: '估值', s: '好公司加合理价格', p: '五年平均净资产收益率 ≥ 15% 且市盈率 ≤ 20 倍，此后五年跑赢大盘', f: i => C.roe5[i] >= 15 && C.pe[i] > 0 && C.pe[i] <= 20, F: true, o: O.beat(60), c: [60, null], t: 'rel' },
    { g: '价格', s: '强者恒强', p: '过去一年涨幅 ≥ 100% 的股票，此后一年跑赢大盘', f: i => C.m12[i] >= 100, F: false, o: O.beat(12), c: [12, null], t: 'rel' },
    { g: '价格', s: '跌多了会反弹', p: '过去一年跌幅 ≥ 50% 的股票，此后一年跑赢大盘', f: i => C.m12[i] <= -50, F: false, o: O.beat(12), c: [12, null], t: 'rel' },
    { g: '价格', s: '小公司弹性大', p: '市值在当时最小两成的股票，此后五年跑赢大盘', f: i => C.cpct[i] <= 20, F: false, o: O.beat(60), c: [60, null], t: 'rel' },
    { g: '价格', s: '长期持有总能赚钱', p: '随便一只股票，持有五年（含分红）不亏钱', f: () => true, F: false, o: O.ge('r60', 0.0001), c: [60, null], t: 'abs', nobase: true },
    { g: '价格', s: '长期持有能跑赢大盘', p: '随便一只股票，持有五年跑赢大盘', f: () => true, F: false, o: O.beat(60), c: [60, null], t: 'abs', nobase: true },
  ].map(b => { b.cs = E.coh(b.c[0], b.c[1]); return b; });
};

// ---------------------------------------------------------------- 界面
{
const $ = id => document.getElementById(id);
const TJ = window.AGU_TJ;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pc = x => x === x ? Math.round(x * 100) + '%' : '—';
const p0 = x => x === x ? Math.round(x * 100) : '—';
const f1 = x => (Math.round(x * 10) / 10).toString();
const VD = { yes: '多半做到了', no: '多半没做到', split: '取决于拿谁比', mid: '说不清', na: '没有样本' };
const PN = { p1: '①', p2: '②', p3: '③', p13: '①且③', p4: '④' };
const STORE = 'agu-tijian-v1';
const PRE = [
  { k: 'a', nm: '高回报率加高估值', i: { sec: 7, cap: 1000, roe: 25, pe: 40, g: 15, n: 5, r: 10, d: 50, pen: 'hist' },
    q: '一家回报率25%的食品饮料公司，40倍市盈率。你相信它是好公司，五年年化10%。',
    t: R => `好公司不等于好买卖。要拿到10%，利润得每年涨${f1(R.im.g * 100)}%，同时五年后市场还肯给${f1(R.pen)}倍市盈率；历史上两件事一起发生的只有${pc(R.V.p13.lo)}—${pc(R.V.p13.hi)}。` },
  { k: 'b', nm: '破净银行', i: { sec: 0, cap: 3000, roe: 10, pe: 5.5, g: 1, n: 5, r: 8, d: 30, pen: 'keep' },
    q: '5.5倍市盈率、市净率约0.55倍的大银行。你相信便宜就是安全，五年年化8%。',
    t: R => `风险不在利润，在估值和年份。银行自己的历史里，利润做到的有${pc(R.cls[1].r.p1.pt)}，五年后市盈率还守得住${f1(R.pen)}倍的只有${pc(R.cls[1].r.p3.pt)}；回报达不达标，几乎全看从哪一年开始。` },
  { k: 'c', nm: '高增长科技股', i: { sec: 18, cap: 300, roe: 10, pe: 80, g: 50, n: 5, r: 15, d: 10, pen: 'hist' },
    q: '去年利润增长50%的半导体公司，80倍市盈率。你相信高增长能消化估值，五年年化15%。',
    t: R => `利润得每年涨${f1(R.im.g * 100)}%，回报率10%上下的公司里几乎没人做到；可按“同行业”找，半导体自己的历史给出约${pc(R.cls[1].r.p4.pt)}的达标率。这就是参考类问题：它首先是“半导体”，还是首先是“80倍市盈率的公司”？` },
];
const F = ['pe', 'roe', 'g', 'cap', 'r', 'd', 'pen'];
let inp = Object.assign({}, PRE[0].i), cur = 'a', selK = null, READY = false, LAST = null;
try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s && s.i && typeof s.i.pe === 'number') { inp = s.i; cur = s.k || null; } } catch (e) {}

$('sec').innerHTML = TJ.sect.map((s, i) => `<option value="${i}">${esc(s[0])}</option>`).join('');
$('presets').innerHTML = PRE.map(p => `<button type="button" class="chip" data-k="${p.k}" aria-pressed="false">${p.nm}</button>`).join(' ');
$('qHist').textContent = `2013年以来全市场中位数 ${f1(TJ.histpe)} 倍`;
document.querySelectorAll('.lastM').forEach(e => e.textContent = TJ.last.replace('-', '年') + '月');
$('nRows').textContent = TJ.n.toLocaleString('zh-CN');
const penVal = i => i.pen === 'keep' ? i.pe : i.pen === 'hist' ? TJ.histpe : i.pen === 'sec' ? (TJ.secpe[i.sec] || TJ.histpe) : i.pen;
function marks() { for (const b of document.querySelectorAll('#presets .chip')) b.setAttribute('aria-pressed', String(b.dataset.k === cur)); }
function fill() {
  for (const k of F) $(k).value = k === 'pen' ? f1(penVal(inp)) : inp[k];
  $('sec').value = inp.sec; $('n').value = inp.n; marks();
}
function read() { const v = {}; for (const k of F) v[k] = parseFloat($(k).value); v.sec = +$('sec').value; v.n = +$('n').value; return v; }
function validate(v) {
  if (!(v.pe > 0)) return '市盈率要大于0。亏损公司没有市盈率，这个体检不适用；可以看下面基准率之书里的“亏损公司明年会扭亏”。';
  if (!(v.pen > 0)) return '到期市盈率要大于0。';
  if (!(v.cap > 0)) return '市值要大于0。';
  if (![v.roe, v.g, v.r, v.d].every(x => x === x)) return '请把空格都填上数字。';
  if (v.d < 0 || v.d >= 95) return '分红率要在0%到95%之间。';
  if (v.r <= -50 || v.r > 100) return '期望年化回报要在−50%到100%之间。';
  return '';
}
let tm = 0;
function onEdit(e) {
  const v = read(), id = e.target.id;
  for (const k of F) if (k !== 'pen') inp[k] = v[k];
  inp.sec = v.sec; inp.n = v.n;
  if (id === 'pen') inp.pen = v.pen;
  else if ((id === 'pe' && inp.pen === 'keep') || (id === 'sec' && inp.pen === 'sec')) $('pen').value = f1(penVal(inp));
  cur = null; marks(); clearTimeout(tm); tm = setTimeout(run, 120);
}
for (const k of [...F, 'sec', 'n']) $(k).addEventListener('input', onEdit);
function load(p) { inp = Object.assign({}, p.i); cur = p.k; selK = null; fill(); run(); }
$('presets').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) load(PRE.find(x => x.k === b.dataset.k)); });
for (const [id, m] of [['qKeep', 'keep'], ['qHist', 'hist'], ['qSec', 'sec']]) $(id).addEventListener('click', () => { inp.pen = m; $('pen').value = f1(penVal(inp)); run(); });

const pos = x => Math.max(0, Math.min(100, x * 100)).toFixed(1) + '%';
function scale(rs, best) {
  const ok = best && best.pt === best.pt;
  return `<div class="scale" aria-hidden="true"><div class="tr"></div><div class="t3" style="left:33.3%"></div><div class="t3" style="left:66.7%"></div>` +
    (ok ? `<div class="iv" style="left:${pos(best.lo)};width:calc(${pos(best.hi)} - ${pos(best.lo)})"></div>` : '') +
    rs.filter(r => r.pt === r.pt).map(r => `<div class="dt" style="left:${pos(r.pt)}"></div>`).join('') +
    (ok ? `<div class="bt" style="left:${pos(best.pt)}"></div>` : '') + `</div><div class="ax"><span>0</span><span>三分之一</span><span>三分之二</span><span>100%</span></div>`;
}
function propText(k, R, v) {
  const N = v.n;
  return {
    p1: `利润${N}年年化增长不低于${f1(R.im.g * 100)}%`,
    p2: `不靠增发的话，${N}年平均净资产收益率不低于${f1(R.im.roe * 100)}%`,
    p3: `${N}年后市场仍给${f1(R.pen)}倍以上的市盈率`,
    p13: `利润和估值两件事同时做到`,
    p4: `直接对答案：${N}年总回报达到${f1(R.tgt)}%（年化${f1(v.r)}%）`,
  }[k];
}
function run() {
  const v = read(), err = validate(v);
  $('err').hidden = !err; $('err').textContent = err;
  try { localStorage.setItem(STORE, JSON.stringify({ i: inp, k: cur })); } catch (e) {}
  const sp = TJ.secpe[v.sec]; $('qSec').textContent = sp ? `行业现在的中位数 ${f1(sp)} 倍` : '行业现在的中位数';
  if (err || !READY) return;
  const x = { sec: v.sec, cap: v.cap, roe: v.roe, pe: v.pe, g: v.g, n: v.n, r: v.r / 100, d: v.d / 100, pen: v.pen };
  const R = E.check(x); R.pen = x.pen; LAST = { R, v };
  const valid = R.cls.filter(c => c.valid), best = R.best, kk = R.h ? 'p4' : 'p1', kb = best.r[kk];
  $('kBig').textContent = pc(kb.pt);
  $('kCap').textContent = R.h ? `像它的公司里，${v.n}年年化回报达到${f1(v.r)}%的比例` : `像它的公司里，利润${v.n}年年化增长${f1(R.im.g * 100)}%以上的比例`;
  $('kSub').textContent = `最贴近的参考类：${best.nm}（${best.comp}家公司、${best.n}家次），缺数据区间${pc(kb.lo)}—${pc(kb.hi)}；换成其他参考类在${pc(R.V[kk].lo)}—${pc(R.V[kk].hi)}之间。`;
  $('props').innerHTML = R.P.map(k => {
    const vd = R.V[k], b = best.r[k];
    return `<li><div class="ph"><b>${PN[k]} ${esc(propText(k, R, v))}</b><span class="vd ${vd.v}">${VD[vd.v]}</span></div>${scale(valid.map(c => c.r[k]), b)}` +
      `<p class="pn">最贴近的参考类 <b>${pc(b.pt)}</b>（区间${pc(b.lo)}—${pc(b.hi)}）；各参考类${pc(vd.lo)}—${pc(vd.hi)}。</p></li>`;
  }).join('') + (R.h ? '' : `<li class="loading">③④要看十年后的估值和回报，2013年以来的历史还不够长，这里只检验利润和回报率。</li>`);
  const weak = ['p1', 'p2', 'p3'].filter(k => R.P.includes(k)).sort((a, b) => best.r[a].pt - best.r[b].pt)[0];
  let s = '';
  if (R.h) s += `这笔判断要成立，<b>利润和估值得同时做到</b>：历史上像它的公司里，同时做到的在<b>${pc(R.V.p13.lo)}—${pc(R.V.p13.hi)}</b>之间（${VD[R.V.p13.v]}）。`;
  s += `最弱的一环是<b>${PN[weak]}</b>：在最贴近的参考类里只有${pc(best.r[weak].pt)}做到。`;
  if (x.roe < R.im.roe * 100) s += `它现在的回报率${f1(x.roe)}%低于②要求的${f1(R.im.roe * 100)}%，要做到①，多半得靠增发或回报率大幅提高。`;
  $('sum').innerHTML = s; $('copy').hidden = false;
  $('fx').textContent = `价格反推：（1 + g）×（${f1(x.pen)} ÷ ${f1(x.pe)}）^(1/${v.n}) − 1 + 股息率${f1(R.im.y * 100)}% = ${f1(v.r)}%，解得 g = ${f1(R.im.g * 100)}%。②：${f1(R.im.g * 100)}% ÷（1 − ${f1(v.d)}%）= ${f1(R.im.roe * 100)}%。`;
  if (!selK || !R.cls.find(c => c.k === selK && c.n > 0)) selK = best.k;
  $('tbl').tBodies[0].innerHTML = R.cls.map(c => {
    const cell = k => { const r = c.r[k]; return r ? `<td>${pc(r.pt)}<small>${p0(r.lo)}—${p0(r.hi)}</small></td>` : '<td>—</td>'; };
    const on = c.valid || c.k === 'all';
    return `<tr class="${on ? '' : 'off'}${c.k === selK ? ' sel' : ''}"><td><button type="button" data-k="${c.k}">${c.nm}</button>${on ? '' : '<small>样本太少</small>'}</td><td class="how l">${esc(c.how)}</td><td>${c.n.toLocaleString('zh-CN')}<small>${c.comp.toLocaleString('zh-CN')}家</small></td>${cell('p1')}${cell('p2')}${cell('p3')}${cell('p13')}${cell('p4')}</tr>`;
  }).join('');
  detail();
}
$('tbl').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) { selK = b.dataset.k; run(); } });
function detail() {
  const { R, v } = LAST, C = E.C, c = R.cls.find(c => c.k === selK) || R.best, k = R.h ? 'p4' : 'p1', r = c.r[k];
  $('dt1').textContent = `各起点年份 · ${c.nm}`;
  $('dt1s').textContent = R.h ? `每年5月末起步，${v.n}年总回报达到${f1(R.tgt)}%的比例；右边是有结果的家次。` : `每年5月末起步，利润${v.n}年年化增长${f1(R.im.g * 100)}%以上的比例。`;
  $('yrs').innerHTML = Object.entries(r.yr).map(([y, a]) => `<div class="yr"><span>${y}</span><span class="b"><i style="width:${(a[0] * 100).toFixed(1)}%"></i></span><span>${pc(a[0])} · ${a[1]}</span></div>`).join('') || '<p class="loading">没有样本。</p>';
  const met = R.h ? 'r' + R.h : { 3: 'g3', 5: 'g5', 10: 'g10' }[v.n], thr = R.h ? R.tgt : R.im.g * 100, rows = [];
  for (const y of (R.h ? E.coh(R.h) : E.coh(null, v.n))) for (const i of E.BY()[y]) { if (c.F && !E.hasf(i)) continue; if (c.f(i) && C[met][i] === C[met][i]) rows.push(i); }
  rows.sort((a, b) => C[met][b] - C[met][a]);
  const good = rows.filter(i => C[met][i] >= thr), bad = rows.filter(i => C[met][i] < thr);
  const li = a => a.map(i => { const co = TJ.co[C.j[i]]; const val = C[met][i]; return `<li><span>${esc(co[1])}<span class="c">${esc(co[0])}</span></span><span>${TJ.years[C.y[i]]}年起 · 当时${C.pe[i] === C.pe[i] ? f1(C.pe[i]) + '倍' : '亏损'} · ${R.h ? '总回报' : '利润年化'}${!R.h && val <= -99.9 ? '转亏' : f1(val) + '%'}</span></li>`; }).join('');
  $('dt2').textContent = `具体是谁 · ${c.nm}`;
  $('dt2s').textContent = `做到的${good.length}家次，没做到的${bad.length}家次（不含缺数据的）。下面是两头各5个，同一家公司可能在不同年份出现。`;
  $('exs').innerHTML = `<h5>做到了，回报最高的</h5><ul class="ex">${li(good.slice(0, 5))}</ul><h5>没做到，最差的</h5><ul class="ex">${li(bad.slice(-5).reverse())}</ul>`;
}
$('copy').addEventListener('click', async () => {
  if (!LAST) return; const { R, v } = LAST, sec = TJ.sect[v.sec] ? TJ.sect[v.sec][0] : '';
  const L = ['投资逻辑体检（A股疆域图）', `判断：以${v.pe}倍市盈率买入${sec}行业一家净资产收益率${v.roe}%、去年利润增长${v.g}%、市值约${v.cap}亿元的公司，持有${v.n}年，期望年化${v.r}%（分红率${v.d}%，到期市盈率${f1(R.pen)}倍）。`];
  for (const k of R.P) L.push(`${PN[k]} ${propText(k, R, v)}：${VD[R.V[k].v]}；最贴近的参考类${pc(R.best.r[k].pt)}，各参考类${pc(R.V[k].lo)}—${pc(R.V[k].hi)}`);
  L.push(`最贴近的参考类：${R.best.nm}（${R.best.comp}家公司、${R.best.n}家次）。2013—2025年每年5月末起点，历史统计，不构成投资建议。`);
  try { await navigator.clipboard.writeText(L.join('\n')); $('copy').textContent = '已复制'; } catch (e) { $('copy').textContent = '浏览器不允许复制'; }
  setTimeout(() => $('copy').textContent = '复制这份体检', 1600);
});

function cases() {
  $('cases').innerHTML = PRE.map(p => {
    const x = Object.assign({}, p.i, { r: p.i.r / 100, d: p.i.d / 100, pen: penVal(p.i) }), R = E.check(x); R.pen = x.pen;
    return `<article class="case"><h4>${p.nm}</h4><p class="q">${p.q}</p><dl>
      <dt>利润要年化增长</dt><dd>${f1(R.im.g * 100)}%</dd><dt>到期市盈率假设</dt><dd>${f1(x.pen)}倍</dd>
      <dt>利润和估值同时做到</dt><dd>${pc(R.V.p13.lo)}—${pc(R.V.p13.hi)}</dd><dt>回报达标</dt><dd>${pc(R.V.p4.lo)}—${pc(R.V.p4.hi)}</dd>
      <dt>判定</dt><dd><span class="vd ${R.V.p4.v}">${VD[R.V.p4.v]}</span></dd></dl>
      <p class="t">${p.t(R)}</p><button type="button" data-k="${p.k}">代入体检</button></article>`;
  }).join('');
}
$('cases').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; load(PRE.find(x => x.k === b.dataset.k)); $('hero').scrollIntoView(); });

let BK = [], bkG = '全部';
function bverdict(b) {
  const a = b.a;
  if (b.t === 'rel' && b.base) {
    const dd = Math.round((a.pt - b.base.pt) * 100);
    if (a.lo > b.base.pt) return ['yes', `比全部公司高${dd}个百分点`];
    if (a.hi < b.base.pt) return ['no', `比全部公司低${-dd}个百分点`];
    return ['mid', '和全部公司差不多'];
  }
  if (a.lo >= 2 / 3) return ['yes', '多半成立'];
  if (a.hi <= 1 / 3) return ['no', '多半不成立'];
  return ['mid', a.pt >= 0.5 ? '过半，不到三分之二' : '不到一半'];
}
function book() {
  BK = BOOK(E);
  for (const b of BK) {
    b.a = E.rate(b.f, b.F, b.o, b.cs); b.base = b.nobase ? null : E.rate(() => true, false, b.o, b.cs);
    const ys = Object.values(b.a.yr).filter(a => a[1] >= 20).map(a => a[0]);
    b.ylo = Math.min(...ys); b.yhi = Math.max(...ys); b.ny = ys.length;
  }
  $('filt').innerHTML = ['全部', '生意', '估值', '价格'].map(g => `<button type="button" class="chip" data-g="${g}" aria-pressed="${g === bkG}">${g}</button>`).join('');
  drawBook();
}
function drawBook() {
  $('bk').innerHTML = BK.map((b, i) => {
    if (bkG !== '全部' && b.g !== bkG) return '';
    const [vc, vt] = bverdict(b), a = b.a;
    return `<details data-i="${i}"><summary><div><div class="s">${b.s}</div><div class="p">${b.p}</div></div>
      <div class="sc"><div class="scale" aria-hidden="true"><div class="tr"></div><div class="t3" style="left:33.3%"></div><div class="t3" style="left:66.7%"></div><div class="iv" style="left:${pos(a.lo)};width:calc(${pos(a.hi)} - ${pos(a.lo)})"></div>${b.base ? `<div class="dt" style="left:${pos(b.base.pt)}"></div>` : ''}<div class="bt" style="left:${pos(a.pt)}"></div></div>
      <div class="nb">历史上 <b>${pc(a.pt)}</b>（区间${pc(a.lo)}—${pc(a.hi)}）${b.base ? ` · 全部公司${pc(b.base.pt)}（灰点）` : ''}</div></div>
      <div class="nb">各起点年份${pc(b.ylo)}—${pc(b.yhi)}（${b.ny}年）<br>${a.n.toLocaleString('zh-CN')}家次 · ${a.comp.toLocaleString('zh-CN')}家公司</div>
      <div class="v"><span class="vd ${vc}">${vt}</span></div></summary><div class="in" id="bi${i}"></div></details>`;
  }).join('');
}
$('filt').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; bkG = b.dataset.g; for (const c of document.querySelectorAll('#filt .chip')) c.setAttribute('aria-pressed', String(c.dataset.g === bkG)); drawBook(); });
$('bk').addEventListener('toggle', e => {
  const d = e.target; if (!d.open || d.dataset.done) return; d.dataset.done = 1;
  const b = BK[+d.dataset.i], C = E.C;
  const GN = { fin: '金融', prop: '地产建筑', cons: '消费医药', mfg: '制造', tech: '科技', cyc: '周期', infra: '公用交通' };
  const sz = [['小（后三分之一）', i => C.cpct[i] <= 100 / 3], ['中', i => C.cpct[i] > 100 / 3 && C.cpct[i] <= 200 / 3], ['大（前三分之一）', i => C.cpct[i] > 200 / 3]];
  const gr = Object.keys(GN).map(g => [GN[g], i => C.sec[i] >= 0 && TJ.sect[C.sec[i]] && TJ.sect[C.sec[i]][1] === g]);
  const bars = (t, list) => `<div><h5 style="margin:0 0 6px;font-size:13px">${t}</h5><div class="bars">${list.map(([nm, f]) => { const r = E.rate(i => b.f(i) && f(i), b.F, b.o, b.cs); return r.n >= 30 ? `<div><span>${nm}</span><i style="width:${(r.pt * 100).toFixed(1)}%"></i><span>${pc(r.pt)}</span></div>` : `<div><span>${nm}</span><span style="color:var(--fg-3);font-size:12px">样本太少</span><span></span></div>`; }).join('')}</div></div>`;
  $('bi' + d.dataset.i).innerHTML = bars('按规模', sz) + bars('按行业大类', gr);
}, true);

// 启动：解压行数据（与其他页同一种 zlib + base64）
async function inflate(b64) {
  const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const st = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'));
  return await new Response(st).text();
}
fill();
if (!('DecompressionStream' in window)) {
  $('prog').textContent = '这个浏览器太旧，解不开压缩的数据。请用较新的 Chrome、Edge、Safari（16.4 以上）或 Firefox（113 以上）。';
  $('kCap').textContent = '数据没有载入';
} else {
  inflate(TJ.z).then(csv => {
    E.load(csv, TJ); READY = true; run(); cases(); book();
  }).catch(e => { $('prog').textContent = '数据解压失败：' + e.message; $('kCap').textContent = '数据没有载入'; });
}
}
