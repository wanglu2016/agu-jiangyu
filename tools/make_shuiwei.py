"""生成水位与回报的静态数据。运行 python3 tools/make_shuiwei.py，依赖 numpy。
输入的金额单位均为亿元。页面只读 shuiwei-data.js，不必装载所有公司。
两种频率独立建仓。年度同时计算起点原组合不调仓的收益，退出后余额留现金。
"""
import base64
import json
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / 'assets'
INPUT = json.loads((HERE / 'shuiwei-input.json').read_text(encoding='utf8'))


def read_js(name):
    text = (ASSETS / name).read_text(encoding='utf8').split('window.AGU_LAYOUT')[0]
    return json.loads(text[text.index('{'):].strip().rstrip(';'))


def decode(data, dtype='<u2'):
    return np.frombuffer(base64.b64decode(data), dtype=dtype)


D, Q, K = map(read_js, ['data.js', 'quality.js', 'ks/index.js'])
months, co = D['months'], D['co']
size = len(co)
start, end = (np.array([c[i] for c in co]) for i in (4, 5))
caps = np.zeros((size, len(months)))
decoded = 10.0 ** (decode(D['caps']).astype(float) / 9000 - 2)
offset = 0
for j, (left, right) in enumerate(zip(start, end)):
    width = right - left + 1
    caps[j, left:right + 1] = decoded[offset:offset + width]
    offset += width
assert offset == len(decoded)
assert np.allclose(caps.sum(axis=0), D['tot'], rtol=.001)

# 与观潮相同，只比较连续两个截面都在图上的公司。仅作对照。
land = [100.]
for t in range(1, len(months)):
    stay = (start < t) & (end >= t)
    land.append(land[-1] * caps[stay, t].sum() / caps[stay, t-1].sum())

# 利润按财年末名单，保留亏损，缺报不补零。统计有报表的市值占比以揭示覆盖不足。
ny = Q['fy1'] - Q['fy0'] + 1
signed = decode(Q['fin'], '<i2').reshape(size, ny*4 + 1)[:, ny:2*ny].astype(float)
earn = np.sign(signed) * 10**((abs(signed)-1)/3200-4)
earn[signed == -32768] = np.nan
profits = {year: dict(net=pair[0], source=pair[1]) for year, pair in INPUT['earlyProfit'].items()}
for j in range(ny):
    year = str(Q['fy0'] + j)
    t = months.index(year + '-12')
    listed = caps[:, t] > 0
    have = listed & np.isfinite(earn[:, j])
    profits[year] = dict(net=round(float(earn[have, j].sum()), 2), n=int(have.sum()),
                         total=int(listed.sum()), losses=int((earn[have, j] < 0).sum()),
                         coverage=round(float(caps[have, t].sum() / caps[:, t].sum() * 100), 2))

gdp = INPUT['gdp']
for year, qs in gdp['quarters'].items():
    if len(qs) == 4:
        assert abs(sum(qs) - gdp['series'][year]) < 0.01
for y in (2019, 2026):
    for m, (sh, sz) in enumerate(zip(INPUT['sh'+str(y)[2:]], INPUT['sz'+str(y)[2:]]), 1):
        cap = INPUT['market'][f'{y}-{m:02d}'][0]
        assert cap == (None if sh is None else round(sh*10000 + sz/100))


def point(date, annual):
    y, m = map(int, date.split('-'))
    t = months.index(date)
    market, source, *apx = INPUT['market'][date]
    if annual:
        denominator, period, fy = gdp['series'][str(y)], str(y), y
    else:
        # 1/4/7/10月末才取上一季度，使用现存修订值，非实时数据库。
        last = y*4 + (m-1)//3 - 1
        denominator = sum(gdp['quarters'][str(i//4)][i % 4] for i in range(last-3, last+1))
        period, fy = f'{last//4}Q{last%4+1}', y - (2 if m <= 4 else 1)
    return dict(date=date, cap=market, source=source, approx=bool(apx), gdp=round(denominator, 1),
                through=period, fy=fy, mapCap=round(D['tot'][t], 2), land=round(land[t], 6),
                firms=int((caps[:, t] > 0).sum()))


# 年末复权价，最后一列为退出或数据截止时的复权价。使用价比而非市值比。
tr = decode(Q['tr']).reshape(size, Q['nt']).astype(float)
annual_dates = [m for m in months if m.endswith('-12')]
assert len(annual_dates) + 2 == Q['nt'] and annual_dates[0] == '2000-12'
dec = [months.index(m) for m in annual_dates]


def fixed(i, j):
    a, b = dec[i], dec[j]
    w = caps[:, a]
    initial = (w > 0) & (tr[:, i] > 0)
    gone = end < b
    close = np.where(gone, tr[:, -1], tr[:, j])
    usable = initial & (close > 0)
    # 若个别终值缺失，维持该笔原值。与看数的市场基准一致。
    ratio = np.ones(size)
    ratio[usable] = 10**((close[usable] - tr[usable, i]) / 9000)
    total = w[initial].sum()
    return dict(gross=round(float(np.dot(w[initial], ratio[initial])/total), 9),
                exited=int((initial & gone).sum()), count=int(initial.sum()),
                covered=round(float(w[usable].sum() / w.sum() * 100), 4))


annual = []
wealth = 100.
for i, date in enumerate(annual_dates):
    row = point(date, True)
    if i:
        wealth *= annual[-1]['fixed'][1]['gross']
    row['tr'] = round(wealth, 6)
    row['fixed'] = {h: fixed(i, i+h) for h in (1, 3, 5) if i+h < len(dec)}
    annual.append(row)

# 看数中的 mkt 首列为从本月末至下月末的全市场市值加权复权收益（百分数，精确至 0.01）。
# 后两列分别对应 3 个月和 12 个月，不能当作 3 年和 5 年使用。
monthly = []
wealth = 100.
assert K['months'] == months[months.index(K['months'][0]):]
for i, date in enumerate(K['months']):
    row = point(date, False)
    row['tr'] = round(wealth, 6)
    row['day'] = K['days'][i]
    row['count'] = sum(c[3] <= i <= c[4] for c in K['co'])
    if i < len(K['months']) - 1:
        r = K['mkt'][i][0]
        assert r is not None and r > -100
        row['nextPct'] = r
        row['exited'] = sum(c[4] == i for c in K['co'])
        wealth *= 1 + r / 100
    monthly.append(row)

for series in (annual, monthly):
    for row in series:
        assert row['gdp'] > 0 and row['tr'] > 0 and profits[str(row['fy'])]['net'] > 0
        if row['cap'] is not None:
            assert 0.55 < row['cap']/row['mapCap'] < 1.35, row
        if row['date'].endswith('-12') and series is monthly:
            assert row['cap'] == annual[int(row['date'][:4])-2000]['cap']

output = dict(annual=annual, monthly=monthly, profits=profits, gdpUrls=gdp['source'])
dest = ASSETS / 'shuiwei-data.js'
dest.write_text('// 由 tools/make_shuiwei.py 生成，详见 tools/shuiwei-input.json\nwindow.SHUIWEI=' +
                json.dumps(output, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + ';\n',
                encoding='utf8')
print(dest.name, len(annual), '年末', len(monthly), '月末', dest.stat().st_size, 'bytes')
