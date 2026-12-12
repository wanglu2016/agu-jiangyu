"""体检页的数据 → ../assets/tijian.js
只读已经生成的看数（../assets/ks/：逐月指标、复权价、参照公司）、地图的逐月行业（../assets/data.js）和年报摘要（../assets/quality.js），不需要原始行情。

每年5月末是一个起点（年报4月30日前披露完毕，只用当时已经披露的上一年年报），样本是当天的参照公司（上市满一年、当天有交易，含日后退市的）。
每个“公司×起点”写一行：起点时的指标（市值及其当时的百分位、市盈率、市净率、净资产收益率、五年平均回报率、营收与利润增速、含金量、疑点数、近一年涨跌）
和此后的结局（1/3/5年含分红回报、期间是否退市、3/5年后的市盈率、3年内是否回到净资产以上、未来3/5/10年利润与营收的年化增速、平均与最低回报率、
是否亏损、是否回升）。页面用这些行当场算任意“参考类”的基准率；缺年报公司的处理和三值判定写在 ../assets/tijian-page.js 里。
大盘 = 图上全部公司按市值加权、买入后不再调整（与看数同口径），退市公司按最后交易价。
行用 CSV 存，zlib 压缩后 base64；列名见 COLS，f 列是位标记（见 FLAGS）。约半分钟。
"""
import os, re, json, math, zlib, base64
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..'); KS = os.path.join(R, 'assets', 'ks')

# ---------------------------------------------------------------- 看数（与 make_biaoli.py 同一种读法）
s = open(os.path.join(KS, 'index.js'), encoding='utf-8').read()
I = json.loads(s[s.index('{'):].rstrip().rstrip(';'))
MON = I['months']; NW = len(MON); CO = I['co']; N = len(CO); VF = I['vf']; PF = I['pf']; NYK = I['ny']; LAST = NW - 1
def unplanes(b, n):
    a = np.frombuffer(b, np.uint8)
    return (a[:n].astype(np.uint16) | (a[n:2 * n].astype(np.uint16) << 8)).view(np.int16)
def dec(kind, sc, q):
    q = q.astype(float); out = np.full(q.shape, np.nan); m = q != -32768
    if kind == 'g': out[m] = 10 ** (q[m] / 2000)
    elif kind == 'l': out[m] = q[m] / sc
    else: out[m] = q[m]
    return out
P = {v[0]: np.full((N, NW), np.nan) for v in VF}
ADJ = np.full((N, NW), np.nan); ON = np.zeros((N, NW), bool); BEND = np.zeros(N, int)
for j, c in enumerate(CO):
    code, a, b = c[0], c[3], c[4]; BEND[j] = b
    m = re.fullmatch(r"AGU_KS\.s\('([^']*)','([^']*)'\);\n?", open(os.path.join(KS, 's', code + '.js'), encoding='utf-8').read())
    raw = zlib.decompress(base64.b64decode(m.group(2))); n = b - a + 1; off = 0
    for key, kind, sc in VF:
        P[key][j, a:b + 1] = dec(kind, sc, unplanes(raw[off:off + 2 * n], n)); off += 2 * n
    off += len(PF) * n + 2 * NYK
    ADJ[j, a:b + 1] = np.frombuffer(raw[off:off + 4 * n], '<f4'); ON[j, a:b + 1] = True
    if b < LAST: ADJ[j, b + 1:] = ADJ[j, b]          # 退市后停在最后交易价
REF = np.zeros((N, NW), bool)
for wi, mo in enumerate(MON):
    m = re.fullmatch(r"AGU_KS\.m\('([^']*)','([^']*)'\);\n?", open(os.path.join(KS, 'm', mo + '.js'), encoding='utf-8').read())
    raw = zlib.decompress(base64.b64decode(m.group(2))); n = int(ON[:, wi].sum())
    ii = unplanes(raw[:2 * n], n).view(np.uint16).astype(int)
    REF[ii, wi] = np.frombuffer(raw[2 * n:3 * n], np.uint8) == 1

# ---------------------------------------------------------------- 地图：逐月行业
d = open(os.path.join(R, 'assets', 'data.js'), encoding='utf-8').read()
D = json.loads(d[d.index('{'):d.index('window.AGU_LAYOUT')].rstrip().rstrip(';'))
SECT = D['sectors']; dmi = {m: i for i, m in enumerate(D['months'])}; dco = {c[0]: c for c in D['co']}
SEC = np.full((N, NW), -1, int)
for j, c in enumerate(CO):
    dc = dco.get(c[0])
    if dc is None: continue
    for wi, mo in enumerate(MON):
        t = dmi[mo]
        if t > dc[5]: break
        cur = -1
        for (m0, sc) in dc[3]:
            if m0 <= t: cur = sc
        SEC[j, wi] = cur

# ---------------------------------------------------------------- 年报摘要
q = open(os.path.join(R, 'assets', 'quality.js'), encoding='utf-8').read()
QD = json.loads(q[q.index('{'):].rstrip().rstrip(';')); FY0, FY1 = QD['fy0'], QD['fy1']; NY = FY1 - FY0 + 1
QF = np.frombuffer(base64.b64decode(QD['fin']), '<i2').reshape(len(D['co']), NY * 3 + NY + 1)
def dq(x):
    x = x.astype(np.float64); out = np.full(x.shape, np.nan); mm = x != -32768; aa = np.abs(x[mm])
    out[mm] = np.where(aa == 0, 0.0, np.sign(x[mm]) * 10 ** ((aa - 1) / 3200 - 4)); return out
qidx = {c[0]: i for i, c in enumerate(D['co'])}
REVq, NIq, EQq = dq(QF[:, :NY]), dq(QF[:, NY:2 * NY]), dq(QF[:, 2 * NY:3 * NY + 1])
REV = np.full((N, NY), np.nan); NI = REV.copy(); EQ = np.full((N, NY + 1), np.nan)
for j, c in enumerate(CO):
    qi = qidx.get(c[0])
    if qi is not None: REV[j], NI[j], EQ[j] = REVq[qi], NIq[qi], EQq[qi]
AVGEQ = (EQ[:, :-1] + EQ[:, 1:]) / 2
with np.errstate(invalid='ignore', divide='ignore'):
    ROEF = np.where(np.isfinite(NI) & (AVGEQ > 0), NI / AVGEQ * 100, np.nan)   # 与看数同口径：归母净利润 ÷ 年初年末平均归母净资产

# ---------------------------------------------------------------- 每个“公司×起点”一行
YEARS = [y for y in range(2013, int(MON[-1][:4]) + 1) if f'{y}-05' in MON and MON.index(f'{y}-05') + 12 <= LAST]   # 至少有一年后的结果
HS = (12, 36, 60)
def cagr(a, b, n):
    if not (np.isfinite(a) and np.isfinite(b)) or a <= 0: return np.nan
    return -100.0 if b <= 0 else ((b / a) ** (1 / n) - 1) * 100     # 期末转亏记作 −100%
def fy(arr, j, k): return arr[j, k] if 0 <= k < arr.shape[1] else np.nan
rows, BM = [], []
for yi, y in enumerate(YEARS):
    t = MON.index(f'{y}-05'); k = y - 1 - FY0
    U = ON[:, t] & np.isfinite(P['cap'][:, t]) & np.isfinite(ADJ[:, t]); w = np.where(U, P['cap'][:, t], 0); w = w / w.sum()
    bm = []
    for h in HS:
        if t + h > LAST: bm.append(None); continue
        r = ADJ[:, t + h] / ADJ[:, t] - 1
        bm.append(round(float(np.nansum(w * np.where(np.isfinite(r), r, 0)) * 100), 3))
    BM.append(bm)
    ids = np.where(REF[:, t])[0]
    cpct = (P['cap'][ids, t].argsort().argsort() + 0.5) / len(ids) * 100
    for ii, j in enumerate(ids):
        r = {'y': yi, 'j': int(j), 'sec': int(SEC[j, t]), 'cap': float(P['cap'][j, t]), 'cpct': float(cpct[ii])}
        for key in ('pe', 'pb', 'roe', 'roe5', 'revg', 'nig', 'cash', 'flag', 'm12'): r[key] = float(P[key][j, t])
        r['hasf'] = bool(0 <= k < NY and np.isfinite(NI[j, k]))
        for h in HS:
            ok = t + h <= LAST
            r[f'r{h}'] = float(ADJ[j, t + h] / ADJ[j, t] - 1) * 100 if ok else np.nan
            r[f'dl{h}'] = bool(ok and BEND[j] < t + h and BEND[j] < LAST)
        for h in (36, 60): r[f'pe{h}'] = float(P['pe'][j, t + h]) if t + h <= LAST and ON[j, t + h] else np.nan
        r['pbrec'] = None
        if t + 36 <= LAST and np.isfinite(P['pb'][j, t]) and P['pb'][j, t] < 1:
            seg = P['pb'][j, t + 1:t + 37]; r['pbrec'] = bool(np.isfinite(seg).any() and np.nanmax(seg) >= 1)
        n0 = fy(NI, j, k)
        for n, key in ((3, 'g3'), (5, 'g5'), (10, 'g10')): r[key] = cagr(n0, fy(NI, j, k + n), n) if k + n < NY else np.nan
        r['rg5'] = cagr(fy(REV, j, k), fy(REV, j, k + 5), 5) if k + 5 < NY else np.nan
        for n in (3, 5, 10):
            seg = ROEF[j, k + 1:k + n + 1] if k + n < NY else np.array([])
            r[f'rm{n}'] = float(seg.mean()) if len(seg) == n and np.isfinite(seg).all() else np.nan
        seg5 = ROEF[j, k + 1:k + 6] if k + 5 < NY else np.array([]); ns5 = NI[j, k + 1:k + 6] if k + 5 < NY else np.array([])
        r['rmin5'] = float(seg5.min()) if len(seg5) == 5 and np.isfinite(seg5).all() else np.nan
        full5 = len(ns5) == 5 and np.isfinite(ns5).all()
        r['loss5'] = bool((ns5 < 0).any()) if full5 else None
        r['pos5'] = bool((ns5 > 0).all()) if full5 else None
        n1 = fy(NI, j, k + 1)
        r['up1'] = bool(n1 > n0) if k + 1 < NY and np.isfinite(n0) and np.isfinite(n1) else None
        r['prof1'] = bool(n1 > 0) if k + 1 < NY and np.isfinite(n0) and np.isfinite(n1) else None
        ns3 = NI[j, k + 1:k + 4] if k + 3 < NY else np.array([])
        r['prof3'] = bool((ns3 > 0).all()) if len(ns3) == 3 and np.isfinite(ns3).all() else None
        ps = NI[j, k - 4:k + 1] if k >= 4 else np.array([])
        r['past5'] = bool((ps > 0).all()) if len(ps) == 5 and np.isfinite(ps).all() else None
        rows.append(r)

# ---------------------------------------------------------------- 写出
COLS = ['y', 'j', 'sec', 'cpct', 'cap', 'pe', 'pb', 'roe', 'roe5', 'nig', 'revg', 'cash', 'flag', 'm12', 'r12', 'r36', 'r60', 'pe36', 'pe60',
        'g3', 'g5', 'g10', 'rg5', 'rm3', 'rm5', 'rm10', 'rmin5', 'f']
DEC = dict(cpct=0, cap=1, pe=1, pb=2, roe=1, roe5=1, nig=1, revg=1, cash=2, flag=0, m12=1, r12=1, r36=1, r60=1, pe36=1, pe60=1,
           g3=1, g5=1, g10=1, rg5=1, rm3=1, rm5=1, rm10=1, rmin5=1)
FLAGS = {'hasf': 0, 'dl12': 1, 'dl36': 2, 'dl60': 3}                                                     # 一位：是/否
TRI = {'pbrec': 4, 'loss5': 6, 'pos5': 8, 'up1': 10, 'prof1': 12, 'prof3': 14, 'past5': 16}            # 两位：0 未知，1 否，2 是
def fmt(v, dd):
    if v is None or not math.isfinite(v): return ''
    s = f'{v:.{dd}f}'
    if '.' in s: s = s.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s
lines = [','.join(COLS)]
for r in rows:
    f = sum(1 << b for key, b in FLAGS.items() if r[key])
    for key, b in TRI.items(): f |= (0 if r[key] is None else 2 if r[key] else 1) << b
    lines.append(','.join(str(f) if c == 'f' else str(r[c]) if c in ('y', 'j', 'sec') else fmt(r[c], DEC[c]) for c in COLS))
csv = '\n'.join(lines) + '\n'
t = LAST; ids = np.where(REF[:, t])[0]
caps = np.sort(P['cap'][ids, t]); pe = P['pe'][ids, t]; okp = np.isfinite(pe) & (pe > 0); secnow = SEC[ids, t]
secpe = [round(float(np.median(pe[okp & (secnow == s)])), 1) if (okp & (secnow == s)).sum() >= 5 else None for s in range(len(SECT))]
med = [float(np.median([r['pe'] for r in rows if r['y'] == yi and r['pe'] > 0])) for yi in range(len(YEARS))]
out = dict(years=YEARS, bm=BM, sect=[[s_[1], s_[2]] for s_ in SECT], co=[[c[0], c[1]] for c in CO], last=MON[-1],
           capq=[round(float(np.quantile(caps, i / 100)), 2) for i in range(101)], pemed=round(float(np.median(pe[okp])), 1),
           histpe=round(float(np.median(med)), 1), secpe=secpe, cols=COLS, n=len(rows),
           z=base64.b64encode(zlib.compress(csv.encode('utf-8'), 9)).decode('ascii'))
dst = os.path.join(R, 'assets', 'tijian.js')
with open(dst, 'w', encoding='utf-8') as fh:
    fh.write('window.AGU_TJ = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
# 核对：随便一只股票五年跑赢大盘的比例；回报率 ≥ 20% 的公司此后五年每年 ≥ 15% 的比例（不含缺数据）
c5 = [r for r in rows if BM[r['y']][2] is not None and math.isfinite(r['r60'])]
beat = sum(r['r60'] > BM[r['y']][2] for r in c5) / len(c5)
g = [r for r in rows if YEARS[r['y']] <= FY1 - 4 and r['roe'] >= 20 and math.isfinite(r['rmin5'])]
print(f'{len(rows)} 家次，{sum(r["hasf"] for r in rows)} 家次有年报；五年跑赢大盘 {beat * 100:.1f}%；好生意五年每年 ≥15% {sum(r["rmin5"] >= 15 for r in g) / len(g) * 100:.1f}%；'
      f'2013年以来市盈率中位数 {out["histpe"]} 倍 → {os.path.relpath(dst, H)} {os.path.getsize(dst) // 1024} KB')
