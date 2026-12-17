"""生成“分红”页（../fenhong.html）的数据 ../assets/fenhong.js：A股公司分了多少、谁在分、怎么分、能不能持续、对股价意味着什么，以及A+H两地的股息差。

只读本项目已经生成的数据，不需要原始行情和报表：
  ../assets/ks/        看数：每只股票每个月末的市值、股价……和复权价（含分红）
  ../assets/quality.js 年报摘要：2010–2025 年的归母净利润、归母净资产
  ../assets/data.js    地图：公司顺序（与 quality.js 对应）
  ../assets/hk.js      港股快照：A+H 公司的两地股价、只在香港上市的大公司

口径
  现金分红：看数没有分红字段，用复权因子（复权价 ÷ 实际股价）的月度跳动还原（与 make_biaoli.py 同一思路，停牌月份沿用停牌前的因子，
          停牌期间的除权除息记在复牌的月份）：
          跳幅 < 4%，或股本没有同步增加 4% 以上而跳幅 < 15%（股本明确没变时 < 25%，如特别分红）：现金分红，分红率 = 1 − 1/跳幅；
          其余当作送转（或配股）加分红：股本变动（除权前一个月末到除权后第二个月末）与 0.1 的倍数相差不到 0.003 时，送转比例 k 取那个倍数；
          否则在“不超过跳幅的最大的 0.1 的倍数、股本变动贴近的 0.05 的倍数、股本变动本身”里取最大的（宁可把分红算少）；
          k 不低于跳幅 ÷ 1.1。分红率 = 1 − k/跳幅。
          分红金额 = 分红率 × 上月末总市值（总市值含 H 股、按 A 股价折算，所以得到的是公司向 A、H 全体股东分出的总额）。
          月度跳动小于 0.15% 的当作噪声；按年合计时不设门槛（股价的舍入误差在一年里互相抵消），全年合计不到 0.15% 的算没分。
          核对：2024、2025 年合计 2.42、2.64 万亿元，交易所和数据商公布的是约 2.4、2.64 万亿元；2024 财年整体分红率 45.0%，券商统计 45.1%。
  财年分红：y 年 9 月到 y+1 年 8 月实施的现金分红记作 y 财年（中期分红多在当年 9 月到次年 1 月、年度分红多在次年 5–8 月实施）。
  分红率：财年分红 ÷ 当年归母净利润。
  从股东那里拿的钱（估算）：当年末归母净资产 − 上年末归母净资产 − 当年归母净利润 + 当年实施的现金分红。
          包括 IPO、增发、配股、发股收购、到香港上市，扣掉回购注销；也混进了汇率折算等其他综合收益、金融业的永续债和优先股。
          只算当年年末在 A 股上市的公司。
  超额：此后 h 个月含分红回报 − 同月全部参照公司（上市满一年、当天有交易）的等权平均。分组在每年 8 月末（上一财年分红已实施完）。
  A+H：近12个月每股分红（之后的送转折算到现在的股本）÷ 快照日的 A 股价、H 股价 × 港元兑人民币；A、H 每股分红相同。
输出 window.AGU_FH（格式见文末 OUT 的注释）。没有随机抽样，同样的输入得到同样的输出。
"""
import os, re, json, base64, zlib
import numpy as np

H = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(H, '..')
KS = os.path.join(R, 'assets', 'ks')
r1 = lambda x, d=1: None if x is None or not np.isfinite(x) else round(float(x), d)

# ---------------------------------------------------------------- 读看数（与 make_biaoli.py 相同）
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
cap, px, sec = P['cap'], P['px'], P['sec']
SK = [x[0] for x in SECT]; FINS = {SK.index(k) for k in ('bank', 'broker', 'insur')}
print('公司', N, '月份', MON[0], MON[-1])

# ---------------------------------------------------------------- 现金分红：复权因子的跳动
with np.errstate(invalid='ignore', divide='ignore'):
    FAC = ADJ / px
    ratio = FAC[:, 1:] / FAC[:, :-1]
    SH = cap / px                                     # 总股本（亿股）
    sj = SH[:, 1:] / SH[:, :-1]
    sj = np.fmax(sj, np.concatenate([sj[:, 1:], np.full((N, 1), np.nan)], 1))   # 股本的变动有时晚一个月才更新
def split_k(r, s):
    """送转（或配股）比例 k，s 是除权前一个月末到除权后第二个月末的股本变动（股本有时晚一两个月才更新）。
    s 与 0.1 的倍数相差不到 0.003，就取那个倍数；否则在“不超过 r 的最大的 0.1 的倍数、s 贴近的 0.05 的倍数、s 本身”里取最大的
    （宁可把分红算少）。k 不低于 r/1.1，也就是同一个月的分红率不超过 10%。"""
    lo = r / 1.1; ok = lambda x: lo - 1e-9 <= x <= r + 1e-6
    c = [np.floor(r * 10 + 1e-6) / 10]
    if np.isfinite(s) and s >= 1.04:
        h = round(s * 10) / 10
        if abs(s - h) < 0.003 and ok(h): return h
        h2 = round(s * 20) / 20
        if abs(s - h2) < 0.006: c.append(h2)
        c.append(s)
    c = [x for x in c if ok(x)]
    if c: return max(c)
    return min(round(s * 100) / 100, r) if np.isfinite(s) and s >= 1.04 else np.floor(r * 10 + 1e-6) / 10
def ffill(A):
    out = A.copy()
    for t in range(1, A.shape[1]):
        m = ~np.isfinite(out[:, t]); out[m, t] = out[m, t - 1]
    return out
FACf, SHf, PXf = ffill(FAC), ffill(SH), ffill(px)                        # 停牌月份沿用停牌前的值：停牌期间的除权除息记在复牌的那个月
DR = np.full((N, NW), np.nan)                           # 不设门槛的月度分红率
KB = np.ones((N, NW))                                    # 当月的送转比例（没有送转为 1）
for j in range(N):
    for e in range(1, NW):                               # e：除权除息的月份
        if not np.isfinite(FAC[j, e]): continue
        r = FAC[j, e] / FACf[j, e - 1]
        if not np.isfinite(r): continue
        s3 = SHf[j, min(e + 2, LAST)] / SHf[j, e - 1]    # 除权前一个月末到除权后第二个月末的股本变动
        bonus = (r >= 1.04 and np.isfinite(s3) and s3 >= 1.04) or (r >= 1.15 and not (np.isfinite(s3) and s3 < 1.02 and r < 1.25))
        if bonus:
            k = split_k(r, s3); d = min(0.1, max(0.0, 1 - k / r)); KB[j, e] = k
        else:
            d = 1 - 1 / r                                # 股本没变的大额分红（如特别分红）也在这里
        DR[j, e] = d
DM = np.where(DR >= 0.0015, DR, np.where(np.isfinite(DR), 0, np.nan))   # 月度：小于 0.15% 当作没有
CAPf = ffill(cap)
CASH = np.full((N, NW), np.nan); CASH[:, 1:] = DM[:, 1:] * CAPf[:, :-1]  # 每月实施的现金分红（亿元）
CRAW = np.full((N, NW), np.nan); CRAW[:, 1:] = DR[:, 1:] * CAPf[:, :-1]
DY = np.full((N, NW), np.nan)                            # 近12个月股息率（%）
for t in range(12, NW):
    blk = DM[:, t - 11:t + 1]
    DY[:, t] = np.where(np.isfinite(blk).sum(1) >= 9, np.nansum(blk, 1) * 100, np.nan)
chk = {c[0]: j for j, c in enumerate(CO)}
for code in ('601398', '600519', '600900', '002768', '000651'):
    j = chk[code]; print('股息率核对', CO[j][1], {MON[t]: r1(DY[j, t], 2) for t in (MON.index('2015-12'), MON.index('2019-12'), MON.index('2022-12'), LAST)})

# ---------------------------------------------------------------- 日历年与财年
CY = list(range(2014, int(MON[LAST][:4]) + 1))
def months_of(y): return [t for t, m in enumerate(MON) if m.startswith(str(y))]
cal_tot, cal_n, cal_multi, heat = [], [], [], []
for y in CY:
    ms = months_of(y); amt = CASH[:, ms]
    cal_tot.append(r1(np.nansum(amt), 0)); cal_n.append(int(((np.nan_to_num(amt) > 0).sum(1) > 0).sum()))
    cal_multi.append(int(((np.nan_to_num(amt) > 0).sum(1) >= 2).sum()))
    heat.append([r1(np.nansum(CASH[:, t]), 0) for t in ms])
print('日历年分红', dict(zip(CY, cal_tot)))
print('一年两次以上', dict(zip(CY, cal_multi)))
mon_tot = [r1(np.nansum(CASH[:, t]), 1) if t > 0 else None for t in range(NW)]

FYS = list(range(2013, 2026)); NF = len(FYS)
FD = np.full((N, NF), np.nan); ONY = np.zeros((N, NF), bool)
for i, y in enumerate(FYS):
    ms = [t for t, m in enumerate(MON) if f'{y}-09' <= m <= f'{y + 1}-08']
    sdr = np.nansum(DR[:, ms], 1); on = np.isfinite(DR[:, ms]).sum(1) >= 6
    amt = np.nansum(CRAW[:, ms], 1); amt[sdr < 0.0015] = 0; amt[~on] = np.nan
    FD[:, i] = amt; ONY[:, i] = on

# 年报（quality.js 用 data.js 的公司顺序）
src = open(os.path.join(R, 'assets', 'data.js'), encoding='utf-8').read()
D = json.loads(src[src.index('{'):src.index('window.AGU_LAYOUT')].rstrip().rstrip(';'))
qs = open(os.path.join(R, 'assets', 'quality.js'), encoding='utf-8').read()
QD = json.loads(qs[qs.index('{'):].rstrip().rstrip(';'))
def dqn(q):
    q = np.asarray(q, float); out = np.full(q.shape, np.nan); m = np.isfinite(q) & (q != -32768); a = np.abs(q[m])
    out[m] = np.where(a == 0, 0.0, np.sign(q[m]) * 10 ** ((a - 1) / 3200 - 4)); return out
FY0, FY1 = QD['fy0'], QD['fy1']; NY = FY1 - FY0 + 1; PER = NY * 4 + 1; ND = len(D['co'])
QF = np.frombuffer(base64.b64decode(QD['fin']), '<i2').reshape(ND, PER)
didx = {c[0]: i for i, c in enumerate(D['co'])}; mp = np.array([didx.get(c[0], -1) for c in CO])
NI = np.full((N, NY), np.nan); EQ = np.full((N, NY + 1), np.nan)
okm = mp >= 0; NI[okm] = dqn(QF[mp[okm], NY:2 * NY]); EQ[okm] = dqn(QF[mp[okm], 2 * NY:3 * NY + 1])
NIY = np.stack([NI[:, y - FY0] for y in FYS], 1)

# ---------------------------------------------------------------- 页首
ttm = np.nansum(CASH[:, LAST - 11:LAST + 1], 1)
okd = REF[:, LAST] & np.isfinite(DY[:, LAST])
hero = dict(ttm=r1(ttm.sum(), 0), payers=int((ttm > 0).sum()),
            dy=r1(np.nansum(DY[okd, LAST] * cap[okd, LAST]) / np.nansum(cap[okd, LAST]), 2), mdy=r1(np.nanmedian(DY[okd, LAST]), 2))
fy = dict(years=FYS, div=[], ni=[], pay=[], payp=[], n=[], nni=[], loss=[], lossPaid=[], over=[])
for i, y in enumerate(FYS):
    m = np.isfinite(FD[:, i]) & np.isfinite(NIY[:, i])
    fy['div'].append(r1(np.nansum(FD[:, i]), 0)); fy['ni'].append(r1(NIY[m, i].sum(), 0))
    fy['pay'].append(r1(FD[m, i].sum() / NIY[m, i].sum() * 100))
    pm = m & (NIY[:, i] > 0) & (FD[:, i] > 0); fy['payp'].append(r1(np.median(FD[pm, i] / NIY[pm, i]) * 100))
    fy['n'].append(int((FD[:, i] > 0).sum())); fy['nni'].append(int(m.sum()))
    lm = ONY[:, i] & (NIY[:, i] < 0); fy['loss'].append(int(lm.sum())); fy['lossPaid'].append(int((FD[lm, i] > 0).sum()))
    fy['over'].append(int((ONY[:, i] & (NIY[:, i] > 0) & (FD[:, i] > NIY[:, i])).sum()))
print('财年', {k: v[-3:] for k, v in fy.items() if k != 'years'})
hero['pay'] = fy['pay'][-1]

# ---------------------------------------------------------------- 一 · 账本：从股东那里拿的钱 vs 分给股东的钱
flow = dict(years=CY[:-1] if MON[LAST] < f'{CY[-1]}-12' else CY, nf=[], fi=[])
for y in flow['years']:
    k = y - FY0
    if k + 1 > NY: break
    ms = months_of(y); div = np.nansum(CASH[:, ms], 1); t = MON.index(f'{y}-12')
    fin = np.array([x in FINS for x in np.nan_to_num(sec[:, t], nan=-1)])
    e0, e1 = EQ[:, k], EQ[:, k + 1]
    ok = np.isfinite(e0) & np.isfinite(e1) & np.isfinite(NI[:, k]) & np.isfinite(cap[:, t])
    iss = e1 - e0 - NI[:, k] + div
    for key, mm in (('nf', ok & ~fin), ('fi', ok & fin)):
        flow[key].append([r1(iss[mm].sum(), 0), r1(div[mm].sum(), 0), r1(NI[mm, k].sum(), 0), r1(iss[mm & (iss < 0)].sum(), 0)])
print('账本（实体）', list(zip(flow['years'], flow['nf'])))

# ---------------------------------------------------------------- 二 · 集中：近12个月
o = np.argsort(-ttm); tot = ttm.sum(); cs = np.cumsum(ttm[o]) / tot
npay = int((ttm > 0).sum())
capL = np.where(np.isfinite(cap[:, LAST]) & ON[:, LAST], cap[:, LAST], 0); oc = np.argsort(-capL); csc = np.cumsum(capL[oc]) / capL.sum()
nall = int((capL > 0).sum())
QP = [1, 2, 3, 5, 10, 20, 30, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000]
lor = dict(nall=nall, npay=npay, half=r1((1 - cs[npay // 2 - 1]) * 100, 2), pts=[[n, r1(cs[n - 1] * 100, 2), r1(csc[n - 1] * 100, 2)] for n in QP if n <= nall])
top = [[int(j), r1(ttm[j], 1), int(sec[j, LAST]) if np.isfinite(sec[j, LAST]) else 255, r1(DY[j, LAST], 2)] for j in o[:40]]
secsum = {}
for j in range(N):
    if ttm[j] > 0 and np.isfinite(sec[j, LAST]): secsum[int(sec[j, LAST])] = secsum.get(int(sec[j, LAST]), 0) + ttm[j]
secs = sorted([[k, r1(v / tot * 100, 2), r1(np.nansum(capL[(np.nan_to_num(sec[:, LAST], nan=-1) == k)]) / capL.sum() * 100, 2)] for k, v in secsum.items()], key=lambda x: -x[1])
conc = dict(lor=lor, top=top, secs=secs)
print('集中', [(p[0], p[1]) for p in lor['pts'][:12]])

# ---------------------------------------------------------------- 三 · 三成线：分红率的分布
PER_ = [(2013, 2018), (2019, 2023), (2024, 2025)]
hist = []
for a, b in PER_:
    vals = []
    for i, y in enumerate(FYS):
        if not a <= y <= b: continue
        m = ONY[:, i] & (NIY[:, i] > 0.3) & np.isfinite(FD[:, i]); vals += list(FD[m, i] / NIY[m, i] * 100)
    v = np.array(vals); h, _ = np.histogram(v[v > 0], bins=np.arange(0, 101, 1))   # 不分红的不进分布
    hist.append(dict(a=a, b=b, h=h.tolist(), zero=int((v == 0).sum()), over=int((v >= 100).sum()), n=len(v)))
    print('分红率分布', a, b, '28–32%:', h[28:33].sum(), '20–24%:', h[20:25].sum(), '36–40%:', h[36:41].sum(), '不分', int((v == 0).sum()), '共', len(v))

# ---------------------------------------------------------------- 四 · 日历（heat 已在上面）

# ---------------------------------------------------------------- 五 · 底气：连续分红、减少分红
run_n, run_c = np.zeros(11, int), np.zeros(11, int)
for j in range(N):
    run = 0
    for i in range(NF):
        if not ONY[j, i]: run = 0; continue
        if i > 0 and ONY[j, i - 1] and run > 0:
            rr = min(run, 10); run_n[rr] += 1; run_c[rr] += FD[j, i] > 0
        run = run + 1 if FD[j, i] > 0 else 0
streak = [[r, int(run_n[r]), r1(run_c[r] / run_n[r] * 100)] for r in range(1, 11)]
PB = [(0, 20), (20, 30), (30, 50), (50, 70), (70, 100), (100, 1e9)]
cut = []
for lo, hi in PB:
    a = []; z = []
    for i in range(NF - 1):
        pr = FD[:, i] / NIY[:, i] * 100
        m = ONY[:, i] & ONY[:, i + 1] & (NIY[:, i] > 0) & (FD[:, i] > 0) & (pr >= lo) & (pr < hi)
        a += list(FD[m, i + 1] < 0.8 * FD[m, i]); z += list(FD[m, i + 1] == 0)
    cut.append([lo, hi if hi < 1e8 else None, len(a), r1(np.mean(a) * 100), r1(np.mean(z) * 100)])
print('连续分红', streak); print('减少分红', cut)

# ---------------------------------------------------------------- 六 · 回报：分红与此后的股价
def fwd(t, h):
    if t + h > LAST: return None
    r = ADJ[:, t + h] / ADJ[:, t] - 1; ok = REF[:, t] & np.isfinite(r); e = np.full(N, np.nan); e[ok] = r[ok] - r[ok].mean(); return e
GK = ['none', 'pay', 'hi', 'grow', 'higrow', 'cut', 'hicut']
GN = ['不分红', '分红', '高股息（前两成）', '连续三年增加', '高股息且连续增加', '减少两成以上', '高股息但刚减少']
ret = dict(keys=GK, names=GN, starts=[], h12={k: [] for k in GK}, h36={k: [] for k in GK}, n={k: [] for k in GK}, w36={k: [] for k in GK})
for y in range(2016, int(MON[LAST][:4]) + 1):
    if f'{y}-08' not in MON: break
    t = MON.index(f'{y}-08'); i = FYS.index(y - 1)
    dyy = FD[:, i] / cap[:, t] * 100
    ok = REF[:, t] & ONY[:, i] & np.isfinite(dyy); pay = ok & (FD[:, i] > 0)
    hi = pay & (dyy >= np.percentile(dyy[pay], 80))
    g3 = ok & ONY[:, i - 3] & (FD[:, i] > FD[:, i - 1]) & (FD[:, i - 1] > FD[:, i - 2]) & (FD[:, i - 2] > FD[:, i - 3]) & (FD[:, i - 3] > 0)
    ct = pay & ONY[:, i - 1] & (FD[:, i - 1] > 0) & (FD[:, i] < 0.8 * FD[:, i - 1])
    sets = dict(none=ok & (FD[:, i] == 0), pay=pay, hi=hi, grow=g3, higrow=hi & g3, cut=ct, hicut=hi & ct)
    ret['starts'].append(y); e12, e36 = fwd(t, 12), fwd(t, 36)
    for k, mm in sets.items():
        ret['n'][k].append(int(mm.sum()))
        for key, e in (('h12', e12), ('h36', e36)):
            v = None if e is None else e[mm][np.isfinite(e[mm])]
            ret[key][k].append(r1(v.mean() * 100) if v is not None and len(v) else None)
        v = None if e36 is None else e36[mm][np.isfinite(e36[mm])]
        ret['w36'][k].append(r1((v > 0).mean() * 100) if v is not None and len(v) else None)
print('回报（三年）', {k: v for k, v in ret['h36'].items()})
# 高股息一档的股息率 vs 全市场（每个月）
hidy = []
for t in range(NW):
    m = REF[:, t] & (DY[:, t] > 0)
    if m.sum() < 200: hidy.append(None); continue
    hidy.append(r1(np.median(DY[m, t][DY[m, t] >= np.percentile(DY[m, t], 80)]), 2))
mdy = [r1(np.nanmedian(DY[REF[:, t] & np.isfinite(DY[:, t]), t]), 2) if (REF[:, t] & np.isfinite(DY[:, t])).sum() > 200 else None for t in range(NW)]
wdy = []
for t in range(NW):
    m = REF[:, t] & np.isfinite(DY[:, t])
    wdy.append(r1(np.nansum(DY[m, t] * cap[m, t]) / np.nansum(cap[m, t]), 2) if m.sum() > 200 else None)

# ---------------------------------------------------------------- 七 · 两地：A+H 的股息
hs = open(os.path.join(R, 'assets', 'hk.js'), encoding='utf-8').read(); HK = json.loads(hs[hs.index('{'):].rstrip().rstrip(';'))
fx = HK['fx']
def dps_now(j):
    tot = 0.0
    for t in range(LAST - 11, LAST + 1):
        d = DM[j, t]
        if not np.isfinite(d) or d <= 0: continue
        pp = PXf[j, t - 1]                               # 停牌时用停牌前的股价
        if not np.isfinite(pp): continue
        v = d * pp
        for u in range(t + 1, LAST + 1): v /= KB[j, u]
        tot += v
    return tot
ah = []
for a, h, hp, ap, hdy, tax in HK['ah']:
    j = chk.get(a)
    if j is None or not hp or not ap: continue
    dps = dps_now(j)
    ah.append([int(j), h, ap, hp, r1((ap / (hp * fx) - 1) * 100), r1(dps, 4), r1(dps / ap * 100, 2), r1(dps / (hp * fx) * 100, 2), tax,
               int(sec[j, LAST]) if np.isfinite(sec[j, LAST]) else 255])
nah = sum(1 for r in ah if r[5] > 0)
better = sum(1 for r in ah if r[5] > 0 and r[7] * (1 - r[8] / 100) > r[6])
print('A+H', len(ah), '有分红', nah, '港股通到手仍高于A股（A股持有一年以上免税）', better)
hko = [[r[0], r[1], r[2], r[3], r[4], r[6], 28 if r[0] in ('00941', '00883') else 20] for r in HK['hk'] if r[4] is not None]
twoside = dict(date=HK['date'], fx=fx, src=HK['src'], ah=ah, cols=['j', 'h', 'pA', 'pH', 'prem', 'dps', 'yA', 'yH', 'tax', 'sec'],
               hk=hko, hkcols=['code', 'name', 'price', 'mcap', 'yield', 'type', 'tax'])

# ---------------------------------------------------------------- 八 · 一家公司的账本（财年分红、净利润、从股东那里拿的钱）
def enc(v):
    v = np.asarray(v, float); q = np.full(v.shape, -32768, np.int16); m = np.isfinite(v)
    a = np.abs(v[m]); qq = np.where(a == 0, 0, np.sign(v[m]) * (np.round((np.log10(np.maximum(a, 1e-4)) + 4) * 3200) + 1))
    q[m] = np.clip(qq, -32767, 32767).astype(np.int16); return q
ISSY = np.full((N, NF), np.nan)
for i, y in enumerate(FYS):
    k = y - FY0
    if k + 1 > NY: continue
    ms = months_of(y)
    if not ms: continue
    div = np.nansum(CASH[:, ms], 1)
    t = MON.index(f'{y}-12') if f'{y}-12' in MON else LAST
    ok = np.isfinite(EQ[:, k]) & np.isfinite(EQ[:, k + 1]) & np.isfinite(NI[:, k]) & np.isfinite(cap[:, t])
    ISSY[ok, i] = (EQ[:, k + 1] - EQ[:, k] - NI[:, k] + div)[ok]
CALY = np.stack([np.where(np.isfinite(cap[:, months_of(y)]).any(1), np.nansum(CASH[:, months_of(y)], 1), np.nan) for y in FYS], 1)
tbl = np.concatenate([enc(FD), enc(NIY), enc(ISSY), enc(CALY)], 1)        # N × (4·NF)
raw = tbl.astype('<i2').tobytes(order='F')                                 # 按列存，压缩更好
lo_ = np.frombuffer(raw, np.uint8)[0::2]; hi_ = np.frombuffer(raw, np.uint8)[1::2]
book = dict(z=base64.b64encode(zlib.compress(lo_.tobytes() + hi_.tobytes(), 9)).decode(), n=N, cols=['fd', 'ni', 'iss', 'cal'], years=FYS)

OUT = dict(
    months=MON, day=I['days'][LAST], sec=SECT,
    # co：看数的公司表 [代码, 名称, 上交所/深交所, 首月下标, 末月下标, 拼音首字母, 曾用名, 行业, 有H股]
    co=[[c[0], c[1], c[3], c[4], c[5], c[6]] for c in CO],
    hero=hero,                       # ttm 近12个月分红（亿元）、payers 分红公司数、dy 市值加权股息率、mdy 中位数、pay 最近财年分红率
    mon=mon_tot,                     # 每个月实施的现金分红（亿元）
    cal=dict(years=CY, tot=cal_tot, n=cal_n, multi=cal_multi, heat=heat),   # 日历年：合计、分红公司数、一年两次以上的公司数、逐月金额
    fy=fy,                           # 财年：div 分红、ni 净利润、pay 整体分红率、payp 分红公司的分红率中位数、n 分红公司、loss 亏损公司、lossPaid 亏损还分红、over 分红超过净利润
    flow=flow,                       # nf 实体公司 / fi 金融：[从股东那里拿的钱, 现金分红, 净利润, 其中为负（回购等）的合计]，亿元
    conc=conc,                       # lor.pts [前 n 家, 占分红 %, 占市值 %]；top [公司下标, 近12个月分红, 行业, 股息率]；secs [行业, 占分红 %, 占市值 %]
    hist=hist,                       # 分红率分布：每 1% 一档，0–100%
    streak=streak, cut=cut,          # [已连续年数, 家次, 下一年继续 %]；[分红率下限, 上限, 家次, 下一年减两成以上 %, 停发 %]
    ret=ret, hidy=hidy, mdy=mdy, wdy=wdy,
    two=twoside, book=book,
)
txt = '/* “分红”页的数据：由 tools/make_fenhong.py 从看数（assets/ks）、年报摘要（quality.js）、地图（data.js）和港股快照（hk.js）算出，勿手改 */\nwindow.AGU_FH=' + \
      json.dumps(OUT, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(R, 'assets', 'fenhong.js'), 'w', encoding='utf-8').write(txt)
print('写入 assets/fenhong.js', round(len(txt.encode()) / 1024), 'KB')
