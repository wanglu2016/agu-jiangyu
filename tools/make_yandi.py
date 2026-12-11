"""生成“烟蒂股”页（../yandi.html）的数据 ../assets/yandi.js。

只读本项目已经生成的数据，不需要原始行情和报表：
  ../assets/ks/        看数：每只股票每个月末的指标（市净率、净资产收益率、疑点……）和复权价（含分红）
  ../assets/data.js    地图：每家公司在图上的起止月份（数退市家数）
  ../assets/hk.js      港股快照：A+H 公司的两地股价

口径
  烟蒂（破净）：市净率 < 1，市净率 = 月末总市值 ÷ 最近一期已披露年报的归母净资产（1–4月用前年年报，5–12月用上一年年报，和看数相同）。
  参照公司：看数里的“合格公司”（上市满一年、当天有交易）。所有统计只在参照公司里做。
  超额：一只股票此后 h 个月的含分红回报 − 同一个月全部参照公司此后 h 个月回报的等权平均（每家一样多钱）。
  “一筐”的平均：先在每个月里把这一筐的超额取平均，再对所有月份取平均（相当于每个月都买一筐，各持有 h 个月）。
  退市：看数的复权价在公司离开地图后沿用最后一个交易日的价格。退市的公司大多没有年报，算不出市净率，所以不在“破净”里，
        这让破净组的结果偏乐观；页面把这些“缺年报”的公司单列，并给出把它们全部算进烟蒂的悲观口径。

输出 window.AGU_YD（格式见文末 OUT 的注释）。随机抽样的种子固定，同样的输入得到同样的输出。
"""
import os, re, json, base64, zlib
import numpy as np

H = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(H, '..')
KS = os.path.join(R, 'assets', 'ks')
rng = np.random.default_rng(20261211)

# ---------------------------------------------------------------- 读看数
s = open(os.path.join(KS, 'index.js'), encoding='utf-8').read()
I = json.loads(s[s.index('{'):].rstrip().rstrip(';'))
MON = I['months']; NW = len(MON); CO = I['co']; N = len(CO); VF = I['vf']; PF = I['pf']; NY = I['ny']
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
    off += len(PF) * n + 2 * NY
    ADJ[j, a:b + 1] = np.frombuffer(raw[off:off + 4 * n], '<f4'); ON[j, a:b + 1] = True
    if b < LAST: ADJ[j, b + 1:] = ADJ[j, b]          # 离开地图后沿用最后的价格（与看数、题库相同）
REF = np.zeros((N, NW), bool)
for wi, mo in enumerate(MON):
    m = re.fullmatch(r"AGU_KS\.m\('([^']*)','([^']*)'\);\n?", open(os.path.join(KS, 'm', mo + '.js'), encoding='utf-8').read())
    raw = zlib.decompress(base64.b64decode(m.group(2))); n = int(ON[:, wi].sum())
    ii = unplanes(raw[:2 * n], n).view(np.uint16).astype(int)
    REF[ii, wi] = np.frombuffer(raw[2 * n:3 * n], np.uint8) == 1
pb, roe, roe5, cap, sec, flag, lev, cash, nig, m12 = (P[k] for k in ('pb', 'roe', 'roe5', 'cap', 'sec', 'flag', 'lev', 'cash', 'nig', 'm12'))
SK = [x[0] for x in SECT]
FIN = np.isin(sec, [SK.index('bank'), SK.index('broker'), SK.index('insur')]); EST = sec == SK.index('estate')
BANK = sec == SK.index('bank')
MISS = REF & np.isnan(pb) & np.isnan(lev)           # 缺年报（多为日后退市的公司）
NEG = REF & np.isnan(pb) & (lev >= 100)              # 资不抵债
BUTT = REF & (pb < 1)
print('公司', N, '月份', MON[0], MON[-1], '破净（参照公司×月）', int(BUTT.sum()))

def fwd(h):
    """此后 h 个月的含分红回报 R 和超额 E（相对同月全部参照公司的等权平均）"""
    Rr = np.full((N, NW), np.nan); E = np.full((N, NW), np.nan)
    for t in range(NW - h):
        r = ADJ[:, t + h] / ADJ[:, t] - 1; ok = REF[:, t] & np.isfinite(r)
        Rr[ok, t] = r[ok]; E[ok, t] = r[ok] - r[ok].mean()
    return Rr, E
R12, E12 = fwd(12); R36, E36 = fwd(36)
r1 = lambda x, d=1: None if x is None or not np.isfinite(x) else round(float(x), d)

# ---------------------------------------------------------------- 页首：每个月有多少烟蒂
hero = dict(n=[], tot=[], capsh=[], miss=[], neg=[])
for t in range(NW):
    rf = REF[:, t]; b = BUTT[:, t]
    hero['n'].append(int(b.sum())); hero['tot'].append(int(rf.sum()))
    hero['capsh'].append(r1(np.nansum(cap[b, t]) / np.nansum(cap[rf, t]) * 100))
    hero['miss'].append(int(MISS[:, t].sum())); hero['neg'].append(int(NEG[:, t].sum()))
print('页首：最后一个月破净', hero['n'][-1], '/', hero['tot'][-1], '市值占比', hero['capsh'][-1])

# ---------------------------------------------------------------- 壳：亏损公司的市净率、退市家数
ke = dict(lossPB=[], allPB=[], loss1=[], nloss=[])
for t in range(NW):
    rf = REF[:, t] & np.isfinite(pb[:, t]); lo = rf & (roe[:, t] < 0)
    ke['lossPB'].append(r1(np.median(pb[lo, t]), 2)); ke['allPB'].append(r1(np.median(pb[rf, t]), 2))
    ke['loss1'].append(r1((pb[lo, t] < 1).mean() * 100)); ke['nloss'].append(int(lo.sum()))
src = open(os.path.join(R, 'assets', 'data.js'), encoding='utf-8').read()
D = json.loads(src[src.index('{'):src.index('window.AGU_LAYOUT')].rstrip().rstrip(';'))
DM = D['months']; NM = len(DM)
from collections import Counter
dl = Counter(int(DM[c[5]][:4]) for c in D['co'] if c[5] < NM - 1)
ke['delist'] = [[y, dl.get(y, 0)] for y in range(2001, int(DM[-1][:4]) + 1)]
ke['delistEnd'] = DM[-1]
print('壳：亏损公司市净率中位数', ke['lossPB'][0], '→', ke['lossPB'][-1], '；全部', ke['allPB'][-1], '；退市', ke['delist'][-6:])

# ---------------------------------------------------------------- 两种：今天的烟蒂
t = LAST
now_rows = []
for j in np.where(BUTT[:, t])[0]:
    now_rows.append([int(j), r1(pb[j, t], 3), r1(roe[j, t]), r1(roe5[j, t]), r1(cap[j, t], 1), int(sec[j, t]),
                     None if np.isnan(flag[j, t]) else int(flag[j, t]), r1(lev[j, t], 0), r1(nig[j, t]), r1(cash[j, t], 2)])
sectab = []
for si in range(len(SECT)):
    rf = REF[:, t] & (sec[:, t] == si); b = rf & (pb[:, t] < 1)
    sectab.append([si, int(b.sum()), int(rf.sum()), r1(np.nansum(cap[b, t]), 0), r1(np.nansum(cap[rf, t]), 0)])
print('今天：', len(now_rows), '家')

# ---------------------------------------------------------------- 命运：同一个起点，不同的结局
fate = {}
for mo in [m for m in MON if m.endswith('-05') and m <= MON[LAST - 12]]:
    t0 = MON.index(mo); rows = []
    for j in np.where(BUTT[:, t0])[0]:
        tr = ADJ[j, LAST] / ADJ[j, t0]
        rows.append([int(j), r1(pb[j, t0], 2), r1(roe[j, t0]), r1(cap[j, t0], 1), int(sec[j, t0]), r1(tr, 3),
                     r1(pb[j, LAST], 2) if ON[j, LAST] else None, r1(roe[j, LAST]) if ON[j, LAST] else None, 0 if ON[j, LAST] else 1])
    allr = ADJ[REF[:, t0], LAST] / ADJ[REF[:, t0], t0]
    fate[mo] = dict(rows=rows, all=r1(np.nanmean(allr), 3))
# 汇总：起点之后净资产收益率升还是降，决定了结局
agg = {'up': [], 'flat': [], 'down': [], 'gone': []}
for mo, F in fate.items():
    if mo > '2021-05': continue
    for r in F['rows']:
        if r[8]: agg['gone'].append(r[5]); continue
        if r[2] is None or r[7] is None: continue
        d = r[7] - r[2]
        agg['up' if d >= 3 else 'down' if d <= -3 else 'flat'].append(r[5])
fateSum = {k: [len(v), r1(np.median(v), 2) if v else None, r1(np.mean(np.array(v) < 1) * 100) if v else None] for k, v in agg.items()}
print('命运（2014–2021年5月的破净公司，到今天）：', fateSum)

# ---------------------------------------------------------------- 一筐：每年5月末买一筐，持有一年
T0 = MON.index('2018-05')
starts = [i for i, m in enumerate(MON) if m.endswith('-05') and i >= T0]
GROUPS = [('all', '全部A股（等权）', lambda t: REF[:, t]),
          ('pb1', '破净', lambda t: BUTT[:, t]),
          ('pb1x', '破净·去掉地产', lambda t: BUTT[:, t] & ~EST[:, t]),
          ('est', '破净·地产', lambda t: BUTT[:, t] & EST[:, t]),
          ('smoke', '破净·还在冒烟（回报≥8%、无疑点）', lambda t: BUTT[:, t] & (roe[:, t] >= 8) & (flag[:, t] == 0)),
          ('small', '破净·市值50亿以下', lambda t: BUTT[:, t] & (cap[:, t] < 50)),
          ('miss', '缺年报（多为日后退市）', lambda t: MISS[:, t]),
          ('pess', '破净＋缺年报（悲观口径）', lambda t: BUTT[:, t] | MISS[:, t])]
bk = dict(m0=MON[T0], keys=[g[0] for g in GROUPS], names=[g[1] for g in GROUPS], path={}, ex={}, n={}, yrs=[MON[t] for t in starts])
for key, name, sel in GROUPS:
    v = 1.0; path = [1.0]; ex = []; ns = []
    for k, t0 in enumerate(starts):
        t1 = starts[k + 1] if k + 1 < len(starts) else LAST
        mem = sel(t0) & REF[:, t0]
        if mem.sum() == 0:                       # 这一年没有符合条件的公司：拿着现金不动
            path += [v] * (t1 - t0); ex.append(None); ns.append(0); continue
        rel = ADJ[mem][:, t0:t1 + 1] / ADJ[mem, t0][:, None]
        mean_path = np.nanmean(rel, 0)
        for x in mean_path[1:]: path.append(v * x)
        v *= mean_path[-1]
        ra = ADJ[REF[:, t0], t1] / ADJ[REF[:, t0], t0]
        ex.append(r1((mean_path[-1] - np.nanmean(ra)) * 100)); ns.append(int(mem.sum()))
    bk['path'][key] = [round(float(x), 4) for x in path]; bk['ex'][key] = ex; bk['n'][key] = ns
    print(f'一筐 {name:24s} ×{path[-1]:.2f}  逐年超额 {ex}  家数 {ns}')

# 看不见的烟蒂：缺年报的公司（全部是日后离开地图的）按权重 w 算进破净一筐
sens = []
for w in (0.0, 0.1, 0.3, 0.5, 1.0):
    v = 1.0
    for k, t0 in enumerate(starts):
        t1 = starts[k + 1] if k + 1 < len(starts) else LAST
        b = BUTT[:, t0]; ms = MISS[:, t0]
        rb = ADJ[b, t1] / ADJ[b, t0]; rm = ADJ[ms, t1] / ADJ[ms, t0]
        rb = rb[np.isfinite(rb)]; rm = rm[np.isfinite(rm)]
        v *= (rb.sum() + w * rm.sum()) / (len(rb) + w * len(rm))
    sens.append([w, round(float(v), 3)])
bk['sens'] = sens
bk['missGone'] = [int(MISS[:, t0].sum()) for t0 in starts]
print('看不见的烟蒂（权重 → 2018年5月以来破净一筐的累计）：', sens)

# ---------------------------------------------------------------- 一支与一筐：超额的分布
def dist(E, Rr, hmax):
    """只用破净至少 30 家的月份；每个月抽 100 支单只、100 个 30 支的一筐，所以两者的平均几乎相同，差别只在分散程度"""
    single = []; basket = []; port = []; months = 0
    for t in range(NW - hmax):
        m = BUTT[:, t] & np.isfinite(E[:, t]); e = E[m, t]
        if len(e) < 30: continue
        months += 1; port.append(e.mean())
        single += list(rng.choice(e, 100, replace=True))
        for _ in range(100): basket.append(rng.choice(e, 30, replace=False).mean())
    single = np.array(single); basket = np.array(basket)
    bins = np.arange(-100, 310, 10)
    hs = np.histogram(np.clip(single * 100, -99.9, 299.9), bins)[0]; hb = np.histogram(np.clip(basket * 100, -99.9, 299.9), bins)[0]
    st = lambda x: dict(n=int(len(x)), mean=r1(x.mean() * 100), med=r1(np.median(x) * 100), win=r1((x > 0).mean() * 100),
                        p10=r1(np.percentile(x, 10) * 100), p90=r1(np.percentile(x, 90) * 100))
    return dict(bins=bins.tolist(), single=hs.tolist(), basket=hb.tolist(), s=st(single), b=st(basket), port=r1(np.mean(port) * 100),
                months=months, m0=MON[[t for t in range(NW - hmax) if (BUTT[:, t] & np.isfinite(E[:, t])).sum() >= 30][0]])
dst = {'12': dist(E12, R12, 12), '36': dist(E36, R36, 36)}
print('一支与一筐（一年）：', dst['12']['s'], dst['12']['b'], '每月一筐平均', dst['12']['port'])
print('一支与一筐（三年）：', dst['36']['s'], dst['36']['b'], '每月一筐平均', dst['36']['port'])

# ---------------------------------------------------------------- 时间：三年回报拆成净资产、市净率、其他
EQ = cap / pb
def decomp(label, sel, h=36):
    E_ = []; Pp = []; T_ = []
    for t0 in [i for i, m in enumerate(MON) if m.endswith('-05') and i + h <= LAST]:
        m = REF[:, t0] & sel(t0) & ON[:, t0 + h] & np.isfinite(pb[:, t0 + h])
        e = EQ[m, t0 + h] / EQ[m, t0]; p = pb[m, t0 + h] / pb[m, t0]; tr = ADJ[m, t0 + h] / ADJ[m, t0]
        ok = np.isfinite(e) & np.isfinite(p) & np.isfinite(tr) & (e > 0) & (tr > 0)
        E_ += list(e[ok]); Pp += list(p[ok]); T_ += list(tr[ok])
    E_, Pp, T_ = map(np.array, (E_, Pp, T_))
    g = lambda x: float(np.exp(np.mean(np.log(x))))
    eq, pp, tt = g(E_), g(Pp), g(T_)
    return [label, int(len(T_)), round(eq, 3), round(pp, 3), round(tt / eq / pp, 3), round(tt, 3)]
DEC = [decomp('全部A股', lambda t: np.ones(N, bool)),
       decomp('破净·亏损', lambda t: BUTT[:, t] & (roe[:, t] < 0)),
       decomp('破净·回报0–8%', lambda t: BUTT[:, t] & (roe[:, t] >= 0) & (roe[:, t] < 8)),
       decomp('破净·回报8%以上', lambda t: BUTT[:, t] & (roe[:, t] >= 8)),
       decomp('破净·地产', lambda t: BUTT[:, t] & EST[:, t]),
       decomp('好公司·买得贵', lambda t: (roe5[:, t] >= 15) & (pb[:, t] >= 5)),
       decomp('好公司·买得不贵', lambda t: (roe5[:, t] >= 15) & (pb[:, t] < 2))]
for d in DEC: print('拆解', d)
# 回到净资产要多久
gap = {}
for key, lo, hi in (('07', 0, 0.7), ('10', 0.7, 1.0)):
    recs = []
    for t0 in [i for i, m in enumerate(MON) if m.endswith('-05')]:
        for j in np.where(REF[:, t0] & (pb[:, t0] >= lo) & (pb[:, t0] < hi))[0]:
            hit = None
            for t2 in range(t0 + 1, NW):
                if not ON[j, t2]: break
                if pb[j, t2] >= 1: hit = t2; break
            recs.append((t0, hit, ADJ[j, hit] / ADJ[j, t0] if hit is not None else np.nan))
    out = []
    for hh in (12, 24, 36, 60):
        S = [r for r in recs if r[0] + hh <= LAST]
        h_ = [r for r in S if r[1] is not None and r[1] - r[0] <= hh]
        down = [r for r in h_ if r[2] < 1]
        out.append([hh, len(S), r1(len(h_) / len(S) * 100), r1(len(down) / len(S) * 100)])
    gap[key] = out
    print('回到净资产', key, out)

# ---------------------------------------------------------------- 有毒：哪些烟蒂更容易烧到手
def tstat(label, sel):
    out = [label]
    for E, Rr, h in ((E12, R12, 12), (E36, R36, 36)):
        port = []; e_all = []; r_all = []
        for t0 in range(NW - h):
            m = BUTT[:, t0] & sel(t0) & np.isfinite(E[:, t0])
            if m.sum() == 0: continue
            port.append(E[m, t0].mean()); e_all += list(E[m, t0]); r_all += list(Rr[m, t0])
        e_all = np.array(e_all); r_all = np.array(r_all)
        out += [int(len(e_all)), r1(np.mean(port) * 100), r1((e_all > 0).mean() * 100), r1((r_all <= -0.5).mean() * 100), r1((r_all >= 1).mean() * 100)]
    return out
NONFIN = lambda t: ~FIN[:, t] & ~EST[:, t]
TRAPS = [tstat('全部破净', lambda t: np.ones(N, bool)),
         tstat('地产', lambda t: EST[:, t]),
         tstat('银行、证券、保险', lambda t: FIN[:, t]),
         tstat('财报疑点：没有', lambda t: flag[:, t] == 0),
         tstat('财报疑点：两个以上', lambda t: flag[:, t] >= 2),
         tstat('资产负债率70%以上（非金融、非地产）', lambda t: NONFIN(t) & (lev[:, t] >= 70)),
         tstat('资产负债率50%以下（非金融、非地产）', lambda t: NONFIN(t) & (lev[:, t] < 50)),
         tstat('最近一年亏损', lambda t: roe[:, t] < 0),
         tstat('回报率8%以上', lambda t: roe[:, t] >= 8),
         tstat('利润含金量不到一半', lambda t: cash[:, t] < 0.5),
         tstat('市值50亿以下', lambda t: cap[:, t] < 50),
         tstat('市值1000亿以上', lambda t: cap[:, t] >= 1000)]
for x in TRAPS: print('有毒', x)

# ---------------------------------------------------------------- 对岸：A+H 公司的H股市净率
HK = json.loads((lambda s: s[s.index('{'):].rstrip().rstrip(';'))(open(os.path.join(R, 'assets', 'hk.js'), encoding='utf-8').read()))
px = P['px']; code2j = {c[0]: j for j, c in enumerate(CO)}
ah = []
for a, h, hp, ap, dy, tax in HK['ah']:
    j = code2j.get(a)
    if j is None or not (np.isfinite(pb[j, LAST]) and np.isfinite(px[j, LAST])): continue
    bps = px[j, LAST] / pb[j, LAST]            # 每股净资产（元），用 A 股 10 月末的股价和市净率反推
    ah.append([int(j), h, r1(ap / bps, 3), r1(hp * HK['fx'] / bps, 3), r1(roe[j, LAST]), int(sec[j, LAST]), r1(cap[j, LAST], 0), round((ap / (hp * HK['fx']) - 1) * 100, 1), tax])
A_ = np.array([x[2] for x in ah]); H_ = np.array([x[3] for x in ah])
print('对岸：', len(ah), '对；A股破净', int((A_ < 1).sum()), '；H股破净', int((H_ < 1).sum()), '；只有H股破净', int(((H_ < 1) & (A_ >= 1)).sum()),
      '；H股市净率中位数', r1(np.median(H_), 2), '；A股', r1(np.median(A_), 2))

# ---------------------------------------------------------------- 催化：银行
bank = dict(pb=[], idx=[], all=[], n=[])
vb = va = 1.0
for t in range(NW):
    m = REF[:, t] & BANK[:, t]
    bank['pb'].append(r1(np.nanmedian(pb[m, t]), 3)); bank['n'].append(int(m.sum()))
    if t > 0:
        mb = REF[:, t - 1] & BANK[:, t - 1]; ma = REF[:, t - 1]
        vb *= np.nanmean(ADJ[mb, t] / ADJ[mb, t - 1]); va *= np.nanmean(ADJ[ma, t] / ADJ[ma, t - 1])
    bank['idx'].append(round(float(vb), 4)); bank['all'].append(round(float(va), 4))
print('银行：市净率中位数', bank['pb'][0], '→', bank['pb'][-1], '；含分红 ×', bank['idx'][-1], '；全部A股 ×', bank['all'][-1])

# ---------------------------------------------------------------- 练眼：题库
quiz = []
for y in range(2013, int(MON[LAST - 12][:4]) + 1):
    ts = [t for t, m in enumerate(MON) if m.startswith(str(y)) and t + 12 <= LAST]
    cand = [(j, t) for t in ts for j in np.where(BUTT[:, t] & np.isfinite(E12[:, t]))[0]]
    if not cand: continue
    k = min(60, len(cand))
    for i in rng.choice(len(cand), k, replace=False):
        j, t0 = cand[i]
        quiz.append([int(j), int(t0), int(sec[j, t0]), r1(cap[j, t0], 1), r1(pb[j, t0], 2), r1(roe[j, t0]), r1(roe5[j, t0]), r1(nig[j, t0]),
                     r1(cash[j, t0], 2), r1(lev[j, t0], 0), None if np.isnan(flag[j, t0]) else int(flag[j, t0]), r1(m12[j, t0]),
                     r1(R12[j, t0] * 100), r1((R12[j, t0] - E12[j, t0]) * 100), r1(pb[j, t0 + 12], 2) if ON[j, t0 + 12] else None,
                     0 if ON[j, t0 + 12] else 1])
rng.shuffle(quiz)
qw = np.array([q[12] > q[13] for q in quiz])
print('练眼：', len(quiz), '道题；跑赢的比例', r1(qw.mean() * 100))

# ---------------------------------------------------------------- 筛选：全部“参照公司×月”的破净行（zlib + base64）
rows = np.argwhere(BUTT)                       # (j, t)
def q16(v, sc, lo=-32767, hi=32767):
    out = np.full(len(v), -32768, np.int64); m = np.isfinite(v); out[m] = np.clip(np.round(v[m] * sc), lo, hi); return out.astype('<i2')
J, T = rows[:, 0], rows[:, 1]
cols = [
    ('j', J.astype('<u2')), ('t', T.astype('u1')),
    ('pb', np.clip(np.round(pb[J, T] * 250), 0, 250).astype('u1')),
    ('roe', q16(roe[J, T], 10)), ('roe5', q16(roe5[J, T], 10)),
    ('flag', np.where(np.isnan(flag[J, T]), 255, flag[J, T]).astype('u1')),
    ('lev', np.where(np.isnan(lev[J, T]), 255, np.clip(np.round(lev[J, T]), 0, 254)).astype('u1')),
    ('cash', q16(cash[J, T], 100)),
    ('cap', np.clip(np.round(np.log10(np.maximum(cap[J, T], 0.01)) * 5000) + 10000, 0, 65535).astype('<u2')),
    ('sec', np.where(np.isnan(sec[J, T]), 255, sec[J, T]).astype('u1')),
    ('e12', q16(E12[J, T] * 100, 10)), ('e36', q16(E36[J, T] * 100, 10)),
    ('r12', q16(R12[J, T] * 100, 10)), ('r36', q16(R36[J, T] * 100, 10)),
]
blob = b''
for name, a in cols:
    if a.dtype.itemsize == 2:
        b = a.view(np.uint8).reshape(-1, 2); blob += b[:, 0].tobytes() + b[:, 1].tobytes()
    else:
        blob += a.tobytes()
panel = base64.b64encode(zlib.compress(blob, 9)).decode()
print('筛选：', len(J), '行，', len(panel) // 1024, 'KB')

# ---------------------------------------------------------------- 写文件
OUT = dict(
    v=1, months=MON, day=I['days'][LAST], sec=SECT, co=[[c[0], c[1]] for c in CO],
    hero=hero,             # 每月：破净家数 n、参照公司数 tot、破净市值占比 capsh（%）、缺年报 miss、资不抵债 neg
    ke=ke,                 # 每月：亏损公司市净率中位数 lossPB、全部 allPB、亏损公司里破净的比例 loss1（%）、亏损公司数 nloss；每年退市家数 delist
    now=dict(rows=now_rows, cols=['j', 'pb', 'roe', 'roe5', 'cap', 'sec', 'flag', 'lev', 'nig', 'cash'], sec=sectab),   # sec：[国, 破净家数, 参照家数, 破净市值, 全部市值]
    fate=fate, fateCols=['j', 'pb0', 'roe0', 'cap0', 'sec', 'tr', 'pbNow', 'roeNow', 'gone'], fateSum=fateSum,
    basket=bk, dist=dst, decomp=DEC, gap=gap,
    traps=TRAPS, trapCols=['label', 'n12', 'port12', 'win12', 'crash12', 'boom12', 'n36', 'port36', 'win36', 'crash36', 'boom36'],
    ah=dict(date=HK['date'], fx=HK['fx'], rows=ah, cols=['j', 'h', 'pbA', 'pbH', 'roe', 'sec', 'cap', 'prem', 'tax']),
    bank=bank,
    quiz=dict(rows=quiz, cols=['j', 't', 'sec', 'cap', 'pb', 'roe', 'roe5', 'nig', 'cash', 'lev', 'flag', 'm12', 'r12', 'mk12', 'pb12', 'gone']),
    panel=dict(n=int(len(J)), cols=[[c[0], str(c[1].dtype)] for c in cols], z=panel),
)
txt = '/* “烟蒂股”页的数据：由 tools/make_yandi.py 从看数（assets/ks）、地图（data.js）和港股快照（hk.js）算出，勿手改 */\nwindow.AGU_YD=' + \
      json.dumps(OUT, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + ';\n'
open(os.path.join(R, 'assets', 'yandi.js'), 'w', encoding='utf-8').write(txt)
print('写入 assets/yandi.js', len(txt.encode()) // 1024, 'KB')
