"""生成“表里”页（../biaoli.html）的数据 ../assets/biaoli.js：市盈率、市净率、换手率、净资产收益率、股息率背后的规律。

只读本项目已经生成的数据，不需要原始行情和报表：
  ../assets/ks/        看数：每只股票每个月末的市值、股价、市盈率、市净率、净资产收益率、换手率……和复权价（含分红）
  ../assets/quality.js 年报摘要：2010–2025 年的归母净利润、归母净资产（算回报率的持久性和“一元测试”）
  ../assets/data.js    地图：年末市值、行业

口径
  参照公司：看数里的“合格公司”（上市满一年、当天有交易），所有截面统计只在参照公司里做。
  股息率：看数没有分红字段。复权因子 = 复权价 ÷ 实际股价，因子每跳一次就是一次除权除息：
          跳幅 < 15% 当作现金分红，分红率 = 1 − 1/跳幅；跳幅 ≥ 15% 当作送转，送转比例按 0.1 向下取整，余下的算分红；
          跳幅 4% 以上、同月（或下个月）总股本也增加 4% 以上的，按股本的变动算送转（或配股）比例（这样 10 送 1 不会被当成 9% 的分红）。
          月度的分红率相加 = 近12个月股息率。股价精度约 0.12%，小于 0.15% 的跳动当作噪声。
  换手率：看数的换手率 = 近20个交易日日均成交额 ÷ 总市值；年化 = ×250，平均持有天数 = 1 ÷ 日换手率。
  “超额”：此后 h 个月的含分红回报 − 同月全部参照公司的等权平均。
  质量的价格：每个月对“五年平均回报率在 2%–40% 之间、市净率为正”的参照公司做截面回归 ln(市净率) = a + b·ln(五年平均回报率)；
          b 越大，市场为高回报率付的钱越多：回报率高一倍，市净率高 2^b − 1。
输出 window.AGU_BL（格式见文末 OUT 的注释）。没有随机抽样，同样的输入得到同样的输出。
"""
import os, re, json, base64, zlib
import numpy as np

H = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(H, '..')
KS = os.path.join(R, 'assets', 'ks')

# ---------------------------------------------------------------- 读看数（与 make_yandi.py 相同）
s = open(os.path.join(KS, 'index.js'), encoding='utf-8').read()
I = json.loads(s[s.index('{'):].rstrip().rstrip(';'))
MON = I['months']; NW = len(MON); CO = I['co']; N = len(CO); VF = I['vf']; PF = I['pf']; NYK = I['ny']
SECT = I['sec']; LAST = NW - 1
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
ADJ = np.full((N, NW), np.nan); ON = np.zeros((N, NW), bool)
for j, c in enumerate(CO):
    code, a, b = c[0], c[3], c[4]
    m = re.fullmatch(r"AGU_KS\.s\('([^']*)','([^']*)'\);\n?", open(os.path.join(KS, 's', code + '.js'), encoding='utf-8').read())
    raw = zlib.decompress(base64.b64decode(m.group(2))); n = b - a + 1; off = 0
    for key, kind, sc in VF:
        P[key][j, a:b + 1] = dec(kind, sc, unplanes(raw[off:off + 2 * n], n)); off += 2 * n
    off += len(PF) * n + 2 * NYK
    ADJ[j, a:b + 1] = np.frombuffer(raw[off:off + 4 * n], '<f4'); ON[j, a:b + 1] = True
    if b < LAST: ADJ[j, b + 1:] = ADJ[j, b]
REF = np.zeros((N, NW), bool)
for wi, mo in enumerate(MON):
    m = re.fullmatch(r"AGU_KS\.m\('([^']*)','([^']*)'\);\n?", open(os.path.join(KS, 'm', mo + '.js'), encoding='utf-8').read())
    raw = zlib.decompress(base64.b64decode(m.group(2))); n = int(ON[:, wi].sum())
    ii = unplanes(raw[:2 * n], n).view(np.uint16).astype(int)
    REF[ii, wi] = np.frombuffer(raw[2 * n:3 * n], np.uint8) == 1
cap, px, pe, pb, roe, roe5, turn, sec, m12 = (P[k] for k in ('cap', 'px', 'pe', 'pb', 'roe', 'roe5', 'turn', 'sec', 'm12'))
def dqn(q):
    q = np.asarray(q, float); out = np.full(q.shape, np.nan); m = np.isfinite(q) & (q != -32768); a = np.abs(q[m])
    out[m] = np.where(a == 0, 0.0, np.sign(q[m]) * 10 ** ((a - 1) / 3200 - 4)); return out
NIM = dqn(P['ni'])                     # 每个月末已知的最近一年归母净利润（亿元）
EQM = cap / pb                         # 归母净资产（亿元，净资产为负时没有）
SK = [x[0] for x in SECT]; FINS = {SK.index(k) for k in ('bank', 'broker', 'insur')}
print('公司', N, '月份', MON[0], MON[-1])

# ---------------------------------------------------------------- 股息率：复权因子的跳动
with np.errstate(invalid='ignore', divide='ignore'):
    FAC = ADJ / px
    ratio = FAC[:, 1:] / FAC[:, :-1]
    SH = cap / px                        # 总股本（亿股）
    sj = SH[:, 1:] / SH[:, :-1]
    sj = np.fmax(sj, np.concatenate([sj[:, 1:], np.full((N, 1), np.nan)], 1))   # 股本的变动有时晚一个月才更新
DIV = np.full((N, NW), np.nan)          # DIV[:, t]：t−1 月末到 t 月末之间的分红 ÷ 除息前股价
with np.errstate(invalid='ignore'):
    d = np.where(ratio < 1.15, 1 - 1 / ratio, np.nan)
    spl = ratio >= 1.15
    k = np.floor(ratio * 10 + 1e-6) / 10
    d = np.where(spl, np.clip(1 - k / ratio, 0, 0.1), d)
    # 跳幅 4% 以上、同一个月股本也增加了 4% 以上：是送转（如 10 送 1）或配股，比例取股本的变动
    bon = (ratio >= 1.04) & (sj >= 1.04)
    kb = np.minimum(np.round(sj * 100) / 100, ratio)
    d = np.where(bon, np.clip(1 - kb / ratio, 0, 0.1), d)
    d = np.where(np.abs(d) < 0.0015, 0, d); d = np.where(d < 0, 0, d)
DIV[:, 1:] = d
DY = np.full((N, NW), np.nan)
for t in range(12, NW):
    blk = DIV[:, t - 11:t + 1]
    DY[:, t] = np.where(np.isfinite(blk).sum(1) >= 9, np.nansum(blk, 1) * 100, np.nan)
r1 = lambda x, d=1: None if x is None or not np.isfinite(x) else round(float(x), d)
def fwd(h):
    Rr = np.full((N, NW), np.nan); E = np.full((N, NW), np.nan)
    for t in range(NW - h):
        r = ADJ[:, t + h] / ADJ[:, t] - 1; ok = REF[:, t] & np.isfinite(r)
        Rr[ok, t] = r[ok]; E[ok, t] = r[ok] - r[ok].mean()
    return Rr, E
R1m, _ = fwd(1); R12, E12 = fwd(12); R36, E36 = fwd(36)
chk = {c[0]: j for j, c in enumerate(CO)}
for code in ('601398', '600519', '600900'):
    j = chk[code]; print('股息率核对', CO[j][1], {MON[t]: r1(DY[j, t], 2) for t in (MON.index('2019-12'), MON.index('2022-12'), LAST)})

# ---------------------------------------------------------------- 页首：全市场的五个刻度（整体法）与中位数
hero = {k: [] for k in ('pe', 'pb', 'roe', 'dy', 'turn', 'mpe', 'mpb', 'mroe', 'mdy', 'mturn', 'paid', 'f12')}
for t in range(NW):
    rf = REF[:, t]; ok = rf & np.isfinite(NIM[:, t]) & np.isfinite(EQM[:, t])
    hero['pe'].append(r1(np.nansum(cap[ok, t]) / np.nansum(NIM[ok, t]), 2))
    hero['pb'].append(r1(np.nansum(cap[ok, t]) / np.nansum(EQM[ok, t]), 3))
    hero['roe'].append(r1(np.nansum(NIM[ok, t]) / np.nansum(EQM[ok, t]) * 100, 2))
    okd = rf & np.isfinite(DY[:, t])
    hero['dy'].append(r1(np.nansum(DY[okd, t] * cap[okd, t]) / np.nansum(cap[okd, t]), 3) if okd.sum() > 100 else None)
    okt = rf & np.isfinite(turn[:, t])
    hero['turn'].append(r1(np.nansum(turn[okt, t] * cap[okt, t]) / np.nansum(cap[okt, t]) * 2.5, 2))
    hero['mpe'].append(r1(np.nanmedian(pe[rf, t]), 1)); hero['mpb'].append(r1(np.nanmedian(pb[rf, t]), 2))
    hero['mroe'].append(r1(np.nanmedian(roe[rf, t]), 2)); hero['mdy'].append(r1(np.nanmedian(DY[okd, t]), 2) if okd.sum() > 100 else None)
    hero['mturn'].append(r1(np.nanmedian(turn[okt, t]) * 2.5, 2)); hero['paid'].append(r1((DY[okd, t] > 0).mean() * 100, 1) if okd.sum() > 100 else None)
    hero['f12'].append(r1(np.nanmean(R12[rf, t]) * 100) if np.isfinite(R12[rf, t]).any() else None)
print('页首（最后一个月）', {k: v[-1] for k, v in hero.items()})

# ---------------------------------------------------------------- 方程与质量的价格
qa, qb, qn = [], [], []
for t in range(NW):
    m = REF[:, t] & (roe5[:, t] > 2) & (roe5[:, t] < 40) & (pb[:, t] > 0)
    b, a = np.polyfit(np.log(roe5[m, t]), np.log(pb[m, t]), 1)
    qa.append(round(float(a), 4)); qb.append(round(float(b), 4)); qn.append(int(m.sum()))
qa = np.array(qa); qb = np.array(qb)
s12 = []; s36 = []; tops = []
for t in range(NW):
    q = REF[:, t] & np.isfinite(roe5[:, t]); r = roe5[q, t]; lo, hi = np.percentile(r, [20, 80])
    top = q & (roe5[:, t] >= hi); bot = q & (roe5[:, t] <= lo)
    s12.append(r1((np.nanmean(E12[top, t]) - np.nanmean(E12[bot, t])) * 100) if np.isfinite(E12[top, t]).any() else None)
    s36.append(r1((np.nanmean(E36[top, t]) - np.nanmean(E36[bot, t])) * 100) if np.isfinite(E36[top, t]).any() else None)
    tops.append([r1(lo), r1(hi)])
okk = np.array([x is not None for x in s36])
corr36 = float(np.corrcoef(qb[okk], np.array([x for x in s36 if x is not None]))[0, 1])
print('质量的价格：斜率', qb.min(), '–', qb.max(), '；与此后三年高低回报率之差的相关', round(corr36, 2))
# 截面快照：每年5月和最后一个月
SNAP = [m for m in MON if m.endswith('-05') and m >= '2014'] + ([MON[LAST]] if not MON[LAST].endswith('-05') else [])
# 快照压成一张表：每行一家公司在一个快照月里的数值（两字节的列先低字节后高字节两段），zlib 压缩后 base64
SJ, SI, SPE, SPB, SR5, SCAP, SSEC, SDY, STU = [], [], [], [], [], [], [], [], []
for si, mo in enumerate(SNAP):
    t = MON.index(mo)
    m = REF[:, t] & (pe[:, t] > 0) & (pb[:, t] > 0) & np.isfinite(roe5[:, t])
    for j in np.where(m)[0]:
        SJ.append(j); SI.append(si); SPE.append(pe[j, t]); SPB.append(pb[j, t]); SR5.append(roe5[j, t]); SCAP.append(cap[j, t])
        SSEC.append(sec[j, t] if np.isfinite(sec[j, t]) else 255); SDY.append(DY[j, t]); STU.append(turn[j, t] * 2.5)
lg = lambda v: np.clip(np.round(np.log10(np.maximum(np.asarray(v, float), 1e-3)) * 6000) + 20000, 0, 65535).astype('<u2')   # 10^((q−20000)/6000)
q16 = lambda v, sc: np.where(np.isfinite(v), np.clip(np.round(np.asarray(v, float) * sc), -32767, 32767), -32768).astype('<i2')
SC = [('j', np.array(SJ, '<u2')), ('si', np.array(SI, 'u1')), ('pe', lg(SPE)), ('pb', lg(SPB)), ('roe5', q16(SR5, 10)), ('cap', lg(SCAP)),
      ('sec', np.array(SSEC, 'u1')), ('dy', q16(SDY, 100)), ('turn', q16(STU, 100))]
blob = b''
for nm_, a_ in SC:
    if a_.dtype.itemsize == 2:
        bb = a_.view(np.uint8).reshape(-1, 2); blob += bb[:, 0].tobytes() + bb[:, 1].tobytes()
    else: blob += a_.tobytes()
snapz = base64.b64encode(zlib.compress(blob, 9)).decode()
print('快照', len(SJ), '行，', len(snapz) // 1024, 'KB')
# 截面的“回报率翻倍，市盈率怎么变”：ln(市盈率) 对 ln(期末回报率 = 市净率/市盈率) 的斜率
pe_slope = []
for t in range(NW):
    m = REF[:, t] & (pe[:, t] > 0) & (pb[:, t] > 0)
    roeE = pb[m, t] / pe[m, t]; ok = (roeE > 0.02) & (roeE < 0.4)
    pe_slope.append(round(float(np.polyfit(np.log(roeE[ok]), np.log(pe[m, t][ok]), 1)[0]), 3))
print('市盈率对回报率的弹性（最后一个月）', pe_slope[-1])
# 分档：五年平均回报率分档的市净率中位数（每年5月和最后一个月）
QB = [2, 5, 8, 11, 15, 20, 30, 40]
qbins = {}
for mo in SNAP:
    t = MON.index(mo); m = REF[:, t] & (pb[:, t] > 0)
    qbins[mo] = [r1(np.median(pb[m & (roe5[:, t] >= lo) & (roe5[:, t] < hi), t]), 2) for lo, hi in zip(QB[:-1], QB[1:])]

# ---------------------------------------------------------------- 重力：回报率的持久性（年报，非金融）
def qload():
    src = open(os.path.join(R, 'assets', 'data.js'), encoding='utf-8').read()
    D = json.loads(src[src.index('{'):src.index('window.AGU_LAYOUT')].rstrip().rstrip(';'))
    qs = open(os.path.join(R, 'assets', 'quality.js'), encoding='utf-8').read()
    Q = json.loads(qs[qs.index('{'):].rstrip().rstrip(';'))
    return D, Q
D, QD = qload()
DM = D['months']; NM = len(DM); DCO = D['co']; ND = len(DCO)
qc = np.frombuffer(base64.b64decode(D['caps']), '<u2')
DCAP = np.full((ND, NM), np.nan); DSEC = np.full((ND, NM), -1, np.int16); off = 0
for j, c in enumerate(DCO):
    a, b = c[4], c[5]; n = b - a + 1
    DCAP[j, a:b + 1] = 10 ** (qc[off:off + n] / 9000 - 2); off += n
    sc = c[3]
    for kk, (mm, ss) in enumerate(sc):
        e = sc[kk + 1][0] if kk + 1 < len(sc) else b + 1
        DSEC[j, mm:e] = ss
FY0, FY1 = QD['fy0'], QD['fy1']; NY = FY1 - FY0 + 1; PER = NY * 4 + 1
QF = np.frombuffer(base64.b64decode(QD['fin']), '<i2').reshape(ND, PER)
NI = dqn(QF[:, NY:2 * NY]); EQ = dqn(QF[:, 2 * NY:3 * NY + 1])
E0, E1 = EQ[:, :NY], EQ[:, 1:]
AVGEQ = np.where(E1 > 0, np.where(E0 > 0, (E0 + E1) / 2, E1), np.nan)
with np.errstate(invalid='ignore', divide='ignore'):
    ROEY = np.where(np.isfinite(NI) & (AVGEQ > 0), NI / AVGEQ * 100, np.nan)
secy = lambda y: DSEC[:, DM.index(f'{y}-12')]
nonfin = lambda y: np.array([x >= 0 and x not in FINS for x in secy(y)])
GB = [(-999, 0), (0, 5), (5, 10), (10, 15), (15, 20), (20, 30), (30, 999)]
GL = ['亏损', '0–5%', '5–10%', '10–15%', '15–20%', '20–30%', '30%以上']
HG = 10
paths = {i: [[] for _ in range(HG + 1)] for i in range(len(GB))}
for y0 in range(FY0, FY1 + 1):
    k0 = y0 - FY0; nf = nonfin(y0)
    for i, (lo, hi) in enumerate(GB):
        mm = nf & (ROEY[:, k0] >= lo) & (ROEY[:, k0] < hi)
        for h in range(HG + 1):
            if k0 + h > NY - 1: break
            v = ROEY[mm, k0 + h]; paths[i][h] += list(v[np.isfinite(v)])
grav = dict(labels=GL, n0=[len(paths[i][0]) for i in range(len(GB))],
            med=[[r1(np.median(paths[i][h])) if len(paths[i][h]) >= 30 else None for h in range(HG + 1)] for i in range(len(GB))],
            p25=[[r1(np.percentile(paths[i][h], 25)) if len(paths[i][h]) >= 30 else None for h in range(HG + 1)] for i in range(len(GB))],
            p75=[[r1(np.percentile(paths[i][h], 75)) if len(paths[i][h]) >= 30 else None for h in range(HG + 1)] for i in range(len(GB))])
surv = {}
for y0 in range(FY0, FY1):
    k0 = y0 - FY0; mm = nonfin(y0) & (ROEY[:, k0] >= 20); alive = mm.copy()
    for h in range(1, NY - k0):
        alive = alive & (ROEY[:, k0 + h] >= 15)
        surv.setdefault(h, [0, 0]); surv[h][0] += int(alive.sum()); surv[h][1] += int(mm.sum())
grav['surv'] = [[h, round(a / b * 100, 1), b] for h, (a, b) in sorted(surv.items()) if b >= 200]
ind = {}
for y0 in range(FY0, FY1 - 2):
    k0 = y0 - FY0; sy = secy(y0)
    for j in np.where(ROEY[:, k0] >= 15)[0]:
        si = int(sy[j])
        if si < 0 or not np.isfinite(ROEY[j, k0 + 3]): continue
        ind.setdefault(si, [0, 0]); ind[si][1] += 1; ind[si][0] += int(ROEY[j, k0 + 3] >= 15)
grav['ind'] = sorted([[si, round(a / b * 100, 1), b] for si, (a, b) in ind.items() if b >= 40], key=lambda x: -x[1])
print('重力：30%以上一档', grav['med'][-1][:6], '；存活', grav['surv'][:5], '；行业', grav['ind'][:2], grav['ind'][-2:])

# ---------------------------------------------------------------- 一元测试：2015年末 → 2025年末
kmap = {c[0]: j for j, c in enumerate(CO)}
dmap = {c[0]: j for j, c in enumerate(DCO)}
T0, T1 = DM.index('2015-12'), DM.index('2025-12')
kk0, kk1 = 2015 - FY0 + 1, 2025 - FY0 + 1
tk0, tk1 = MON.index('2016-01'), MON.index('2025-12')
divsum = np.zeros(N)
for t in range(tk0, tk1 + 1):
    dd = DIV[:, t]; c0 = cap[:, t - 1]
    divsum += np.where(np.isfinite(dd) & np.isfinite(c0), dd * c0, 0)
one = []
for jk, c in enumerate(CO):
    jd = dmap[c[0]]
    c0, c1 = DCAP[jd, T0], DCAP[jd, T1]; e0, e1 = EQ[jd, kk0], EQ[jd, kk1]
    if not all(np.isfinite([c0, c1, e0, e1])) or e0 <= 0: continue
    ni = NI[jd, 2016 - FY0:2025 - FY0 + 1]
    if np.isfinite(ni).sum() < 10: continue
    one.append([jk, int(DSEC[jd, T1]), r1(np.nanmean(ROEY[jd, 2016 - FY0:2025 - FY0 + 1])), r1(e1 - e0, 1), r1(c1 - c0, 1), r1(divsum[jk], 1), r1(np.nansum(ni), 1), r1(c0, 1), r1(e0, 1)])
O = np.array([[x if x is not None else np.nan for x in r] for r in one], float)
fin = np.isin(O[:, 1], list(FINS))
OB = [(-999, 0), (0, 5), (5, 8), (8, 12), (12, 15), (15, 20), (20, 999)]
OL = ['亏损', '0–5%', '5–8%', '8–12%', '12–15%', '15–20%', '20%以上']
obk = []
for (lo, hi), lab in zip(OB, OL):
    mm = (O[:, 2] >= lo) & (O[:, 2] < hi) & ~fin & (O[:, 3] > 0)
    pay = O[mm, 5].sum() / O[mm, 6].sum() * 100 if O[mm, 6].sum() > 0 else None
    obk.append([lab, int(mm.sum()), r1(O[mm, 4].sum() / O[mm, 3].sum(), 2), r1(np.median(O[mm, 4] / O[mm, 3]), 2), r1(pay, 0), r1(O[mm, 3].sum(), 0), r1(O[mm, 4].sum(), 0)])
mm = fin & (O[:, 3] > 0)
obk.append(['银行、证券、保险', int(mm.sum()), r1(O[mm, 4].sum() / O[mm, 3].sum(), 2), r1(np.median(O[mm, 4] / O[mm, 3]), 2), r1(O[mm, 5].sum() / O[mm, 6].sum() * 100, 0), r1(O[mm, 3].sum(), 0), r1(O[mm, 4].sum(), 0)])
oind = []
for si in range(len(SECT)):
    mm = (O[:, 1] == si) & (O[:, 3] > 0)
    if mm.sum() >= 8: oind.append([si, int(mm.sum()), r1(O[mm, 4].sum() / O[mm, 3].sum(), 2), r1(np.nanmean(O[mm, 2]), 1)])
oind.sort(key=lambda x: -x[2])
otot = [r1(O[:, 3].sum(), 0), r1(O[:, 4].sum(), 0), r1(O[:, 5].sum(), 0), r1(O[:, 6].sum(), 0), len(O)]
print('一元测试：合计', otot, round(O[:, 4].sum() / O[:, 3].sum(), 2)); [print('  ', x) for x in obk]

# ---------------------------------------------------------------- 分母：市盈率十档 → 下一年利润、此后一年超额
NIK = np.full((N, NY), np.nan)
for jk, c in enumerate(CO): NIK[jk] = NI[dmap[c[0]]]
ped = [[[], [], [], []] for _ in range(10)]; loss = [[], []]
pe5c = {'pe': [[] for _ in range(10)], 'pe5': [[] for _ in range(10)]}
MAYS = [i for i, m in enumerate(MON) if m.endswith('-05') and i + 12 <= LAST]
for t in MAYS:
    k = int(MON[t][:4]) - 1 - FY0
    if k + 1 >= NY: continue
    n0, n1 = NIK[:, k], NIK[:, k + 1]
    mm = REF[:, t] & np.isfinite(n0) & np.isfinite(n1) & np.isfinite(E12[:, t])
    pos = mm & (n0 > 0) & np.isfinite(pe[:, t]); ls = mm & (n0 <= 0)
    qs = np.percentile(pe[pos, t], np.arange(10, 100, 10)); dc = np.searchsorted(qs, pe[:, t])
    for q in range(10):
        ss = pos & (dc == q)
        ped[q][0] += list(n1[ss] / n0[ss] - 1); ped[q][1] += list(E12[ss, t]); ped[q][2] += list(pe[ss, t]); ped[q][3] += list(E36[ss, t][np.isfinite(E36[ss, t])])
    loss[0] += list(n1[ls] > 0); loss[1] += list(E12[ls, t])
    if k >= 4:
        n5 = np.nanmean(NIK[:, k - 4:k + 1], 1); okn = np.isfinite(NIK[:, k - 4:k + 1]).sum(1) == 5
        p5 = np.where(okn & (n5 > 0), cap[:, t] / n5, np.nan)
        for key, v in (('pe', pe[:, t]), ('pe5', p5)):
            m2 = REF[:, t] & np.isfinite(pe[:, t]) & np.isfinite(p5) & np.isfinite(E12[:, t])
            qq = np.percentile(v[m2], np.arange(10, 100, 10)); dd2 = np.searchsorted(qq, v)
            for q in range(10): pe5c[key][q].append(float(np.mean(E12[m2 & (dd2 == q), t])))
pedec = []
for q in range(10):
    g = np.array(ped[q][0]); e = np.array(ped[q][1]); e3 = np.array(ped[q][3])
    pedec.append([r1(np.median(ped[q][2])), r1(np.median(g) * 100), r1((g < 0).mean() * 100), r1(e.mean() * 100), r1(np.median(e) * 100), r1(e3.mean() * 100), len(g)])
pel = [r1(np.mean(loss[0]) * 100), r1(np.mean(loss[1]) * 100), r1(np.median(loss[1]) * 100), len(loss[1])]
pe5 = {key: [r1(np.mean(v) * 100) for v in arr] for key, arr in pe5c.items()}
print('分母：最低一档', pedec[0], '；最高', pedec[-1], '；亏损', pel)

# ---------------------------------------------------------------- 股息
tot = pr = 1.0
for t in range(NW - 1):
    mm = REF[:, t] & np.isfinite(ADJ[:, t + 1]) & np.isfinite(ADJ[:, t])
    rr = ADJ[mm, t + 1] / ADJ[mm, t]; dd = np.nan_to_num(DIV[mm, t + 1])
    tot *= rr.mean(); pr *= (rr / (1 + dd)).mean()
divs = dict(tot=round(tot, 3), price=round(pr, 3), years=round((NW - 1) / 12, 2))
trap = {}
for key in ('fell', 'paid'):
    trap[key] = [[], []]
for t in MAYS:
    mm = REF[:, t] & np.isfinite(DY[:, t]) & (DY[:, t] > 0) & np.isfinite(E12[:, t])
    if mm.sum() < 100: continue
    top = mm & (DY[:, t] >= np.percentile(DY[mm, t], 90))
    fell = top & (m12[:, t] <= -30)
    for key, ss in (('fell', fell), ('paid', top & ~fell)):
        trap[key][0] += list(E12[ss, t]); trap[key][1] += list(E36[ss, t][np.isfinite(E36[ss, t])])
for key in trap:
    a, b = np.array(trap[key][0]), np.array(trap[key][1])
    trap[key] = [len(a), r1(a.mean() * 100), r1((a > 0).mean() * 100), r1(b.mean() * 100) if len(b) else None, r1((b > 0).mean() * 100) if len(b) else None]
# 股息率五档：此后三年的超额（不分红的单独一档）
dyq = [[] for _ in range(6)]; dyq1 = [[] for _ in range(6)]
for t in range(12, NW - 12):
    mm = REF[:, t] & np.isfinite(DY[:, t])
    z = mm & (DY[:, t] == 0); p = mm & (DY[:, t] > 0)
    qs = np.percentile(DY[p, t], [20, 40, 60, 80]); dc = np.searchsorted(qs, DY[:, t])
    groups = [z] + [p & (dc == q) for q in range(5)]
    for i, g in enumerate(groups):
        if np.isfinite(E36[g, t]).any(): dyq[i].append(np.nanmean(E36[g, t]))
        dyq1[i].append(np.nanmean(E12[g, t]))
divs['q36'] = [r1(np.mean(v) * 100) for v in dyq]; divs['q12'] = [r1(np.mean(v) * 100) for v in dyq1]
divs['trap'] = trap
print('股息：等权含分红', divs['tot'], '不含', divs['price'], '；陷阱', trap, '；五档三年', divs['q36'])

# ---------------------------------------------------------------- 换手
td = [[[] for _ in range(6)] for _ in range(10)]
for t in range(NW):
    mm = REF[:, t] & np.isfinite(turn[:, t]) & (turn[:, t] > 0)
    qs = np.percentile(turn[mm, t], np.arange(10, 100, 10)); dc = np.searchsorted(qs, turn[:, t])
    for q in range(10):
        ss = mm & (dc == q)
        td[q][0].append(np.median(100 / turn[ss, t])); td[q][1].append(np.nanmedian(pb[ss, t])); td[q][2].append(np.nanmedian(pe[ss, t]))
        td[q][3].append(np.nanmedian(cap[ss, t]))
        if t + 12 <= LAST: td[q][4].append(np.nanmean(E12[ss, t]))
        if t + 36 <= LAST: td[q][5].append(np.nanmean(E36[ss, t]))
turnd = [[r1(np.median(x[0]), 0), r1(np.mean(x[1]), 2), r1(np.mean(x[2]), 0), r1(np.mean(x[3]), 0), r1(np.mean(x[4]) * 100), r1(np.mean(x[5]) * 100)] for x in td]
# 同样大小的公司里：按当月市值分五档，每档里换手率最低一成与最高一成的一年超额
tsz = [[[], []] for _ in range(5)]
for t in range(NW - 12):
    mm = REF[:, t] & np.isfinite(turn[:, t]) & (turn[:, t] > 0) & np.isfinite(E12[:, t])
    cq = np.searchsorted(np.percentile(cap[mm, t], [20, 40, 60, 80]), cap[:, t])
    for sq in range(5):
        g = mm & (cq == sq); q = np.percentile(turn[g, t], [10, 90])
        tsz[sq][0].append(E12[g & (turn[:, t] <= q[0]), t].mean()); tsz[sq][1].append(E12[g & (turn[:, t] >= q[1]), t].mean())
turnsz = [[r1(np.mean(a) * 100), r1(np.mean(b) * 100)] for a, b in tsz]
print('换手：同样大小的公司里', turnsz)
print('换手十档：', turnd[0], turnd[-1])

# ---------------------------------------------------------------- 赛马：每月的截面秩相关
def rank(v):
    o = np.argsort(v, kind='mergesort'); r = np.empty(len(v)); r[o] = np.arange(len(v))
    # 并列取平均
    sv = v[o]; i = 0
    while i < len(v):
        j2 = i
        while j2 + 1 < len(v) and sv[j2 + 1] == sv[i]: j2 += 1
        if j2 > i: r[o[i:j2 + 1]] = (i + j2) / 2
        i = j2 + 1
    return r
RES = np.full((N, NW), np.nan)
for t in range(NW):
    mm = REF[:, t] & (roe5[:, t] > 0) & (pb[:, t] > 0)
    RES[mm, t] = np.log(pb[mm, t]) - (qa[t] + qb[t] * np.log(np.clip(roe5[mm, t], 2, 40)))
with np.errstate(invalid='ignore', divide='ignore'):
    IND = [('ep', '市盈率（盈利收益率）', NIM / cap), ('bp', '市净率（倒数）', 1 / pb), ('roe', '净资产收益率', roe), ('roe5', '五年平均回报率', roe5),
           ('dy', '股息率', DY), ('turn', '换手率（越低越好）', -turn), ('res', '相对回报率的便宜程度', -RES)]
race = dict(keys=[x[0] for x in IND], names=[x[1] for x in IND], h=[1, 12, 36], ic={}, spr={})
RH = {1: R1m, 12: R12, 36: R36}
for key, name, X in IND:
    for h in (1, 12, 36):
        ics = []; sp = []
        for t in range(NW):
            if t < 12 or t + h > LAST: ics.append(None); sp.append(None); continue
            mm = REF[:, t] & np.isfinite(X[:, t]) & np.isfinite(RH[h][:, t])
            if mm.sum() < 200: ics.append(None); sp.append(None); continue
            x, y = X[mm, t], RH[h][mm, t]
            ics.append(round(float(np.corrcoef(rank(x), rank(y))[0, 1]), 4))
            q = np.percentile(x, [10, 90]); sp.append(round(float((y[x >= q[1]].mean() - y[x <= q[0]].mean()) * 100), 2))
        race['ic'][f'{key}{h}'] = ics; race['spr'][f'{key}{h}'] = sp
    v = [x for x in race['ic'][f'{key}12'] if x is not None]; v3 = [x for x in race['ic'][f'{key}36'] if x is not None]
    print(f'赛马 {name:12s} 一年 IC {np.mean(v):+.3f} 为正 {np.mean(np.array(v) > 0) * 100:.0f}%  三年 {np.mean(v3):+.3f} 为正 {np.mean(np.array(v3) > 0) * 100:.0f}%')

# ---------------------------------------------------------------- 写文件
OUT = dict(
    v=1, months=MON, day=I['days'][LAST], sec=SECT, co=[[c[0], c[1]] for c in CO],
    hero=hero,                    # 每月：整体法的市盈率 pe、市净率 pb、回报率 roe（%）、市值加权股息率 dy（%）、年化换手 turn（倍）；m 开头的是中位数；paid：近12个月分过红的比例（%）；f12：此后一年全部参照公司的等权回报（%）
    qual=dict(a=qa.tolist(), b=qb.tolist(), n=qn, s12=s12, s36=s36, cut=tops, corr36=round(corr36, 3), peSlope=pe_slope, bins=QB, bmed=qbins),
    snap=dict(months=SNAP, n=len(SJ), cols=[[c[0], str(c[1].dtype)] for c in SC], z=snapz),   # pe、pb、cap：10^((q−20000)/6000)；roe5：q/10；dy、turn：q/100；−32768 为没有
    grav=grav,                    # labels、n0、med/p25/p75[档][年]；surv：[年, 每年都 ≥15% 的比例, 样本]；ind：[国, 三年后仍 ≥15% 的比例, 样本]
    one=dict(cols=['j', 'sec', 'roe10', 'dE', 'dC', 'div', 'ni', 'c0', 'e0'], rows=one, buckets=obk, bucketCols=['label', 'n', 'ratio', 'med', 'payout', 'dE', 'dC'], ind=oind, tot=otot),
    pe=dict(dec=pedec, decCols=['pe', 'gMed', 'down', 'ex12', 'ex12med', 'ex36', 'n'], loss=pel, pe5=pe5),
    div=divs, turn=dict(dec=turnd, cols=['hold', 'pb', 'pe', 'cap', 'ex12', 'ex36'], size=turnsz),   # size：市值五档里，换手率最低一成、最高一成的一年超额
    race=race,
)
txt = '/* “表里”页的数据：由 tools/make_biaoli.py 从看数（assets/ks）、年报摘要（quality.js）和地图（data.js）算出，勿手改 */\nwindow.AGU_BL=' + \
      json.dumps(OUT, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + ';\n'
open(os.path.join(R, 'assets', 'biaoli.js'), 'w', encoding='utf-8').write(txt)
print('写入 assets/biaoli.js', len(txt.encode()) // 1024, 'KB')
