"""生成“难易”页（../nanyi.html）的数据 ../assets/nanyi.js：A股800家、港股通约250家，每家 2×3 = 6 个格子（景气/股价 × 半年后/一年后/五年后），
每格写“正面”“负面”“太难”之一，并附上历史检验。

只读仓库里已有的文件，不需要原始行情：
  ../assets/ks/index.js、../assets/ks/s/*.js   看数页的逐月指标、年报利润、复权价（make_kanshu.py 生成）
  ../assets/hk.js                              A+H 两地股价、港股大公司快照（make_hk.py 生成）
  nanyi/csi300_YYYYMMDD.csv                    沪深300成分（github.com/yfiua/index-constituents 每月自动抓取的公开名单）

候选池
  A股：沪深300（名单里已退市的去掉）+ 其余公司按近12个月平均市值从大到小补足800家（近似中证500：选样也是按市值排序；
       名称带 ST、上市不满一年的不进）。历史回测时每个月同样取市值前800家。
  H股：hk.js 里的 A+H 公司（H股绝大多数在港股通内），加上 hk.js 里标为港股通的港股大公司。

六个格子的定义
  景气·半年后  下一份年报（2026年报，2027年4月底前公布）的归母净利润比上一份（2025年报）高 → 正面，低 → 负面
  景气·一年后  2027年的利润比2026年高 / 低
  景气·五年后  2031年的利润比2026年高 / 低
  股价·半年后/一年后/五年后  6/12/60个月后的复权价涨幅，跑赢 / 跑输同一候选池的中位数（大盘本身涨跌不在判断之内）

怎么判断
  每格一个逻辑回归：特征是当月能看到的34个数（估值、ROE、增长、现金流、负债、过去1/3/12/36个月涨跌、离一年高点、波动、换手、
  行业涨跌、市值、近五年利润的增长次数/亏损次数/离高点/年均增速/稳定性，都换成候选池里的百分位），标签是上面的结果。
  景气格子用每年10月末的截面（与现在同一时点：2025年报已出、2026年报未出），股价格子用每个月末的截面。
  检验：按年份留出（训练时去掉被检验的那一年及前后各一年），再加只用过去数据的滚动检验（训练集的结果必须在检验那一年之前就已知道）。
  门槛：一家公司的胜算 p ≥ max(2/3, 基础比例+10个百分点) 才写正面，p ≤ min(1/3, 基础比例−10个百分点) 才写负面；
       而且在两种检验里，被判正面（负面）的那一组都要至少三次对两次、样本不少于200个，否则这一格的这一边一律写“太难”。
  A+H 公司的H股：景气与A股同一家公司，照抄；股价·五年后用同一个模型，但把市盈率、市净率、市销率按两地股价换成H股的；
  其余特征沿用A股。港股大公司：项目里没有它们的历年财报和历史行情，六格都写“太难”。
"""
import os, re, json, base64, zlib, csv, time, warnings
import numpy as np
warnings.filterwarnings('ignore')
T_START = time.time()
H = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(H, '..')
CSI300 = os.path.join(H, 'nanyi', 'csi300_20261202.csv')

# ---------------------------------------------------------------- 读看数数据
s = open(os.path.join(R, 'assets', 'ks', 'index.js'), encoding='utf-8').read()
IDX = json.loads(s[s.index('{'):s.rstrip().rstrip(';').rindex('}') + 1])
KM = IDX['months']; W = len(KM); LASTW = W - 1; VF = IDX['vf']; PF = IDX['pf']; NY = IDX['ny']; FY0 = IDX['fy0']
CO = IDX['co']; NC = len(CO); SECS = IDX['sec']
codes = [c[0] for c in CO]; names = [c[1] for c in CO]; ci = {c: i for i, c in enumerate(codes)}
VAL = {k: np.full((NC, W), np.nan) for k, _, _ in VF}
ADJ = np.full((NC, W), np.nan); NIA = np.full((NC, NY), np.nan)
def dq(q):
    """quality.js 的利润编码 → 亿元"""
    q = np.asarray(q, np.float64); out = np.full(q.shape, np.nan); m = np.isfinite(q) & (q != -32768); a = np.abs(q[m])
    out[m] = np.where(a == 0, 0.0, np.sign(q[m]) * 10 ** ((a - 1) / 3200 - 4)); return out
pat = re.compile(r"AGU_KS\.s\('(\w+)','([^']+)'\)")
for i, c in enumerate(CO):
    a, b = c[3], c[4]; n = b - a + 1
    raw = zlib.decompress(base64.b64decode(pat.search(open(os.path.join(R, 'assets', 'ks', 's', c[0] + '.js'), encoding='utf-8').read()).group(2)))
    off = 0
    def i16(cnt):
        global off
        lo = np.frombuffer(raw, np.uint8, cnt, off); hi = np.frombuffer(raw, np.uint8, cnt, off + cnt); off += 2 * cnt
        return (lo.astype(np.uint16) | (hi.astype(np.uint16) << 8)).view(np.int16)
    for key, kind, sc in VF:
        q = i16(n).astype(float); v = np.where(q == -32768, np.nan, q)
        VAL[key][i, a:b + 1] = 10 ** (v / 2000) if kind == 'g' else (v / sc if kind == 'l' else v)
    off += n * len(PF)                                   # 分位不用
    NIA[i] = dq(i16(NY))
    ADJ[i, a:b + 1] = np.frombuffer(raw, '<f4', n, off); off += 4 * n
    if b < LASTW: ADJ[i, b + 1:] = ADJ[i, b]             # 退市后按最后价格（与看数、题库一致）
NI = dq(VAL['ni'])
print('看数数据', NC, '家', W, '个月', f'{time.time() - T_START:.0f}s', flush=True)

# ---------------------------------------------------------------- 候选池与特征
NOT_ST = np.array(['ST' not in nm for nm in names])
def ranked(w):
    cap = VAL['cap'][:, max(0, w - 11):w + 1]
    avg = np.nanmean(cap, axis=1)
    ok = np.isfinite(VAL['cap'][:, w]) & (VAL['list'][:, w] >= 12) & NOT_ST & np.isfinite(avg)
    return [i for i in np.argsort(-np.nan_to_num(avg, nan=-1)) if ok[i]]
def top800(w, s300=None):
    order = ranked(w)
    if s300 is None: s300 = order[:300]
    s3 = set(s300); return list(s300), [i for i in order if i not in s3][:800 - len(s300)]
def fy_known(w):
    y, m = int(KM[w][:4]), int(KM[w][5:]); return y - 1 if m >= 5 else y - 2
def niy(i, fy):
    k = fy - FY0; return NIA[i, k] if 0 <= k < NY else np.nan
FEATS = ['ep', 'bp', 'sp', 'roe', 'roe5', 'revg', 'nig', 'cash', 'lev', 'm1', 'm3', 'm12', 'm36', 'hi52', 'vol', 'turn', 'sec12', 'size',
         'ng5', 'loss5', 'peak', 'cagr5', 'stab']
NAF = ['ep', 'bp', 'sp', 'roe5', 'nig', 'cash', 'm36', 'peak', 'cagr5', 'stab', 'ng5']
def features(w, idx):
    """当月能看到的原始特征：最新年报（5月起才算上一年年报已知）+ 当月行情"""
    idx = np.asarray(idx); f = {}
    cap = VAL['cap'][idx, w]
    f['ep'] = NI[idx, w] / cap
    pb = VAL['pb'][idx, w]; f['bp'] = np.where(pb > 0, 1 / pb, np.nan)
    ps = VAL['ps'][idx, w]; f['sp'] = np.where(ps > 0, 1 / ps, np.nan)
    for k in ['roe', 'roe5', 'revg', 'nig', 'cash', 'lev', 'm1', 'm3', 'm12', 'm36', 'hi52', 'vol', 'turn', 'sec12']: f[k] = VAL[k][idx, w]
    f['size'] = np.log(cap)
    fy = fy_known(w)
    ser = np.array([[niy(i, y) for y in range(fy - 7, fy + 1)] for i in idx]).reshape(len(idx), 8)
    last = ser[:, -6:]
    f['ng5'] = np.sum(np.diff(last, axis=1) > 0, axis=1).astype(float); f['ng5'][np.isnan(last).any(1)] = np.nan
    f['loss5'] = np.sum(last[:, 1:] <= 0, axis=1).astype(float)
    mx = np.nanmax(np.where(np.isfinite(ser), ser, -np.inf), axis=1)
    f['peak'] = np.where(mx > 0, ser[:, -1] / mx, np.nan)
    a, b = ser[:, -6], ser[:, -1]; f['cagr5'] = np.where((a > 0) & (b > 0), (b / a) ** 0.2 - 1, np.nan)
    d = np.diff(np.log(np.where(ser > 0, ser, np.nan)), axis=1)
    f['stab'] = -np.nanstd(d, axis=1); f['stab'][np.sum(np.isfinite(d), 1) < 4] = np.nan
    return f
def pct_in(x, ref):
    """x 在参照分布 ref 里的百分位（0–1）；缺失记 NaN"""
    ref = np.sort(ref[np.isfinite(ref)]); out = np.full(len(x), np.nan); m = np.isfinite(x)
    if len(ref) < 2: return out
    lo = np.searchsorted(ref, x[m], 'left'); hi = np.searchsorted(ref, x[m], 'right')
    out[m] = ((lo + hi) / 2) / len(ref); return out
def design(f, ref=None):
    """特征 → 设计矩阵：百分位减 0.5；常缺的特征另加一列“缺失”"""
    ref = ref or f; cols = []; xn = []
    for k in FEATS:
        p = pct_in(f[k], ref[k]); miss = ~np.isfinite(p)
        cols.append(np.where(miss, 0.0, p - 0.5)); xn.append(k)
        if k in NAF: cols.append(miss.astype(float)); xn.append(k + '_na')
    return np.column_stack(cols), xn

# ---------------------------------------------------------------- 历史截面
rows = []
for w in range(12, W):
    a3, a5 = top800(w); idx = np.array(a3 + a5); f = features(w, idx); X, XN = design(f)
    y = int(KM[w][:4]); out = {}
    for h in (6, 12, 60):
        if w + h <= LASTW:
            r = ADJ[idx, w + h] / ADJ[idx, w] - 1; med = np.nanmedian(r)
            out['P%d' % h] = np.where(np.isfinite(r), (r > med).astype(float), np.nan)
    if KM[w][5:] == '10':
        n0 = np.array([niy(i, y - 1) for i in idx]); n1 = np.array([niy(i, y) for i in idx])
        n2 = np.array([niy(i, y + 1) for i in idx]); n5 = np.array([niy(i, y + 5) for i in idx])
        up = lambda u, v: np.where(np.isfinite(u) & np.isfinite(v), (v > u).astype(float), np.nan)
        out['J6'] = up(n0, n1); out['J12'] = up(n1, n2); out['J60'] = up(n1, n5)
    rows.append(dict(w=w, year=y, X=X, out=out))
print('历史截面', len(rows), f'{time.time() - T_START:.0f}s', flush=True)

# ---------------------------------------------------------------- 模型与检验
def logit_fit(X, y, lam=1.0, it=40):
    X1 = np.column_stack([np.ones(len(X)), X]); b = np.zeros(X1.shape[1]); Rg = np.eye(len(b)) * lam; Rg[0, 0] = 0
    for _ in range(it):
        p = 1 / (1 + np.exp(-X1 @ b)); g = X1.T @ (y - p) - Rg @ b
        Hs = (X1 * (p * (1 - p))[:, None]).T @ X1 + Rg; st = np.linalg.solve(Hs, g); b += st
        if np.abs(st).max() < 1e-7: break
    return b
def logit_pred(b, X): return 1 / (1 + np.exp(-(b[0] + X @ b[1:])))
def stack(cell):
    Xs, Ys, Gs = [], [], []
    for r in rows:
        if cell in r['out']:
            y = r['out'][cell]; m = np.isfinite(y); Xs.append(r['X'][m]); Ys.append(y[m]); Gs.append(np.full(m.sum(), r['year']))
    return np.vstack(Xs), np.concatenate(Ys), np.concatenate(Gs)
CELLS = [('J6', '景气', '半年后', 2), ('J12', '景气', '一年后', 2), ('J60', '景气', '五年后', 6),
         ('P6', '股价', '半年后', 1), ('P12', '股价', '一年后', 1), ('P60', '股价', '五年后', 5)]
MODEL = {}; META = []
for key, kind, hz, gwf in CELLS:
    X, y, g = stack(key); base = float(y.mean())
    pc = np.full(len(y), np.nan); pw = np.full(len(y), np.nan)
    for Y in np.unique(g):
        tr = np.abs(g - Y) > 1                                    # 按年留出，去掉前后各一年
        if tr.sum() >= 1000: pc[g == Y] = logit_pred(logit_fit(X[tr], y[tr]), X[g == Y])
        tr = g <= Y - gwf                                         # 滚动：训练集的结果在检验年之前已知
        if tr.sum() >= 2000: pw[g == Y] = logit_pred(logit_fit(X[tr], y[tr]), X[g == Y])
    need_p, need_n = max(2 / 3, base + .10), max(2 / 3, (1 - base) + .10)
    def grp(p, sel, pos):
        m = np.isfinite(p) & sel
        if m.sum() == 0: return None, 0
        return float(y[m].mean() if pos else 1 - y[m].mean()), int(m.sum())
    hi = lo = None; shi = slo = None
    for t in np.round(np.arange(need_p, 0.951, 0.01), 2):
        a, na = grp(pc, pc >= t, 1); b, nb = grp(pw, pw >= t, 1)
        if na >= 200 and a >= need_p and (nb < 200 or b >= need_p): hi = float(t); shi = [a, na, b if nb >= 200 else None, nb]; break
    for t in np.round(np.arange(min(1 / 3, base - .10), 0.049, -0.01), 2):
        a, na = grp(pc, pc <= t, 0); b, nb = grp(pw, pw <= t, 0)
        if na >= 200 and a >= need_n and (nb < 200 or b >= need_n): lo = float(t); slo = [a, na, b if nb >= 200 else None, nb]; break
    # 最看好的5%、最不看好的5%（留出检验）后来对了多少——给“太难”的格子一个直观的参照
    m = np.isfinite(pc); q95, q05 = np.quantile(pc[m], [.95, .05])
    best = float(y[m & (pc >= q95)].mean()); worst = float(1 - y[m & (pc <= q05)].mean())
    # 被判正面/负面的那一组，逐年对了多少（留出检验）
    yrs = sorted(set(g.tolist())); byyr = []
    for Y in yrs:
        mY = (g == Y) & np.isfinite(pc)
        ph = (mY & (pc >= hi)) if hi else np.zeros(len(y), bool); pl = (mY & (pc <= lo)) if lo else np.zeros(len(y), bool)
        byyr.append([Y, round(float(y[ph].mean()) * 100) if ph.sum() >= 20 else None, int(ph.sum()),
                     round(float(1 - y[pl].mean()) * 100) if pl.sum() >= 20 else None, int(pl.sum())])
    coef = logit_fit(X, y); MODEL[key] = dict(coef=coef, hi=hi, lo=lo)
    cov = lambda sel: round(float(sel[m].mean()) * 100, 1)
    META.append(dict(k=key, kind=kind, hz=hz, base=round(base * 100, 1), n=len(y), y0=int(g.min()), y1=int(g.max()),
                     hi=hi, lo=lo, shi=shi and [round(shi[0] * 100, 1), shi[1], shi[2] and round(shi[2] * 100, 1), shi[3]],
                     slo=slo and [round(slo[0] * 100, 1), slo[1], slo[2] and round(slo[2] * 100, 1), slo[3]],
                     cov_hi=cov(pc >= hi) if hi else 0, cov_lo=cov(pc <= lo) if lo else 0,
                     best=round(best * 100, 1), worst=round(worst * 100, 1), byyr=byyr,
                     coef=[[XN[j], round(float(coef[1 + j]), 2)] for j in np.argsort(-np.abs(coef[1:])) if not XN[j].endswith('_na')][:6]))
    print(key, f'基础{base:.3f} 正面p≥{hi} {shi} 负面p≤{lo} {slo} 最看好5%对{best:.2f} 最不看好5%对{worst:.2f}', flush=True)

# ---------------------------------------------------------------- 现在的判断
off300 = [r[0].split('.')[0] for r in csv.reader(open(CSI300, encoding='utf-8'))][1:]
s300 = [ci[c] for c in off300 if c in ci and np.isfinite(VAL['cap'][ci[c], LASTW])]
dropped = [c for c in off300 if c not in ci or not np.isfinite(VAL['cap'][ci[c], LASTW])]
a3, a5 = top800(LASTW, s300); UNI = np.array(a3 + a5)
FU = features(LASTW, UNI); XU, _ = design(FU)
HK = (lambda t: json.loads(t[t.index('{'):t.rstrip().rstrip(';').rindex('}') + 1]))(open(os.path.join(R, 'assets', 'hk.js'), encoding='utf-8').read())
FX = HK['fx']
def judge(X):
    """每家公司 6 格：标签 p/n/h、胜算（%）、理由（贡献最大的两个特征）"""
    out = []
    for i in range(len(X)):
        lab, pr, why = '', [], []
        for key, *_ in CELLS:
            md = MODEL[key]; p = float(logit_pred(md['coef'], X[i:i + 1])[0])
            L = 'p' if md['hi'] and p >= md['hi'] else ('n' if md['lo'] and p <= md['lo'] else 'h')
            contrib = md['coef'][1:] * X[i]
            order = [j for j in (np.argsort(-contrib) if L != 'n' else np.argsort(contrib)) if not XN[j].endswith('_na')]
            if L == 'h': order = [j for j in np.argsort(-np.abs(contrib)) if not XN[j].endswith('_na')]
            lab += L; pr.append(round(p * 100)); why.append([FEATS.index(XN[j]) for j in order[:2]])
        out.append((lab, pr, why))
    return out
JU = judge(XU)
def r1(v, d=1):
    return None if v is None or not np.isfinite(v) else round(float(v), d)
RAWK = ['pe', 'pb', 'ps', 'roe', 'roe5', 'revg', 'nig', 'cash', 'lev', 'm1', 'm3', 'm12', 'm36', 'hi52', 'vol', 'turn', 'sec12']
def raw_of(i):
    v = [r1(VAL[k][i, LASTW], 2 if k in ('turn', 'cash') else 1) for k in RAWK]
    fy = fy_known(LASTW); ser = [niy(i, y) for y in range(fy - 7, fy + 1)]
    return v, [r1(x, 2) for x in ser]
ROWS = []
for n, i in enumerate(UNI):
    lab, pr, why = JU[n]; raw, ser = raw_of(i)
    ROWS.append([codes[i], names[i], 'A', 0 if n < len(a3) else 1, int(VAL['sec'][i, LASTW]) if np.isfinite(VAL['sec'][i, LASTW]) else -1,
                 r1(VAL['cap'][i, LASTW], 0), lab, pr, why, raw, ser, None])
# A+H：H股
inU = {int(i): n for n, i in enumerate(UNI)}
ahA = [r for r in HK['ah'] if r[0] in ci]
idxA = np.array([ci[r[0]] for r in ahA])
FA = features(LASTW, idxA)
FH = {k: v.copy() for k, v in FA.items()}
ratio = np.array([r[3] / (r[2] * FX) for r in ahA])     # A股价 ÷ H股价（折人民币）；>1 即H股更便宜
for k in ('ep', 'bp', 'sp'): FH[k] = FA[k] * ratio
XA, _ = design(FA, FU); XH, _ = design(FH, FU)
JA = judge(XA); JH = judge(XH)
for n, r in enumerate(ahA):
    i = ci[r[0]]
    labA, prA, whyA = (JU[inU[i]] if i in inU else JA[n])
    labH, prH, whyH = JH[n]
    lab = labA[:3] + 'hh' + labH[5]; pr = prA[:3] + prH[3:5] + [prH[5]]; why = whyA[:3] + whyH[3:]
    raw, ser = raw_of(i)
    for k, j in (('pe', 0), ('pb', 1), ('ps', 2)):
        if raw[j] is not None: raw[j] = round(raw[j] / ratio[n], 1)
    capH = VAL['cap'][i, LASTW]
    ROWS.append([r[1], names[i], 'H', 2, int(VAL['sec'][i, LASTW]) if np.isfinite(VAL['sec'][i, LASTW]) else -1,
                 r1(capH, 0), lab, pr, why, raw, ser, [r[0], r[2], r[3], round((ratio[n] - 1) * 100, 1)]])
# 港股大公司（港股通内）：没有历年财报和历史行情
SKEY = [s[0] for s in SECS]
for r in HK['hk']:
    if r[9] != 1 or any(x[0] == r[0] for x in ROWS if x[2] == 'H'): continue
    sec = SKEY.index(r[7]) if r[7] in SKEY else -1
    ROWS.append([r[0], r[1], 'H', 3, sec, round(r[3] * FX), 'hhhhhh', [None] * 6, [[]] * 6,
                 [r[5], None, None] + [None] * 14, [None] * 8, [None, r[2], None, None, r[4]]])
# 统计
cnt = {k: {'p': 0, 'n': 0, 'h': 0} for k, *_ in CELLS}
for row in ROWS:
    for j, (k, *_) in enumerate(CELLS): cnt[k][row[6][j]] += 1
allh = sum(1 for row in ROWS if row[6] == 'hhhhhh'); tot = len(ROWS) * 6; th = sum(c['h'] for c in cnt.values())
print('候选', len(ROWS), '（A', sum(1 for x in ROWS if x[2] == 'A'), '，H', sum(1 for x in ROWS if x[2] == 'H'), '）；太难占', f'{th / tot:.1%}', '；六格全太难', allh)
print('去掉的沪深300成分（已退市）', dropped)
for k, c in cnt.items(): print(' ', k, c)
out = dict(v=1, asof=dict(a=KM[LASTW], day=IDX['days'][LASTW], fy=fy_known(LASTW), h=HK['date'], fx=FX), fy0=fy_known(LASTW) - 7,
           cells=META, feats=FEATS, rawk=RAWK, sec=[s[1] for s in SECS], dropped=dropped,
           csi300=os.path.basename(CSI300), rows=ROWS)
js = '/* 难易页的数据：由 tools/make_nanyi.py 生成，勿手改 */\nwindow.AGU_NY=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(R, 'assets', 'nanyi.js'), 'w', encoding='utf-8').write(js)
print('nanyi.js', len(js.encode()) // 1024, 'KB', f'{time.time() - T_START:.0f}s')
