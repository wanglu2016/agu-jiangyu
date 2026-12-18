"""Rebuild the 52-week snapshot: python3 tools/make_weekly.py [cache-directory].
Only the Python standard library is needed. When rolling the snapshot forward,
check the exchange calendar, GDP releases, and the dated case studies together.
All published amounts in RMB 100 million. No price interpolation.
"""
import datetime as dt
import json
import statistics
import sys
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'tools/input/weekly'
CACHE.mkdir(parents=True, exist_ok=True)
END = dt.date(2026, 12, 18)
# Friday -> final trading day. A full closure leaves a gap.
SHORT = {'2026-01-02': '2025-12-31', '2026-02-20': None, '2026-05-01': '2026-04-30',
         '2026-06-19': '2026-06-18', '2026-09-25': '2026-09-24', '2026-10-02': '2026-09-30'}
RELEASES = {'2025-10-20': '2025Q3', '2026-01-19': '2025Q4', '2026-04-16': '2026Q1',
            '2026-07-16': '2026Q2', '2026-10-20': '2026Q3'}
annual = json.loads((ROOT / 'assets/extra.js').read_text().split('window.AGU_EXTRA=')[1].split(';')[0])['gdp']
inputs = json.loads((ROOT / 'tools/shuiwei-input.json').read_text())
quarters = [('%sQ%d' % (y, i+1), q) for y, qs in sorted(inputs['gdp']['quarters'].items())
            for i, q in enumerate(qs)]
monthly = json.loads((ROOT / 'assets/shuiwei-data.js').read_text().split('window.SHUIWEI=')[1].strip().rstrip(';'))['monthly']
month_ends = {r['date']: r['day'] for r in monthly}
month_ends.update({'2026-11': '2026-11-30', '2026-12': '2026-12-31'})


def source(filename, url, ref):
    file = CACHE / filename
    if file.exists():
        return json.loads(file.read_bytes())
    for attempt in range(3):
        try:
            req = Request(url, headers={'Referer': ref, 'User-Agent': 'Mozilla/5.0'})
            with urlopen(req, timeout=40) as response:
                content = response.read()
            obj = json.loads(content)
            if not obj or (isinstance(obj, dict) and not obj.get('result')):
                raise ValueError(f'Empty response: {filename}')
            file.write_bytes(content)
            return obj
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(2**attempt)


def market(day):
    query = urlencode(dict(reportName='RPT_VALUEANALYSIS_DET',
                           columns='SECURITY_CODE,TRADE_DATE,TOTAL_MARKET_CAP',
                           filter=f"(TRADE_DATE='{day}')", pageSize=6000))
    r = source(day+'.json', 'https://datacenter-web.eastmoney.com/api/data/v1/get?'+query,
               'https://data.eastmoney.com/gzfx/list.html')['result']
    assert r['pages'] == 1 and r['count'] == len(r['data'])
    caps = {}
    for row in r['data']:
        code = row['SECURITY_CODE']
        assert row['TRADE_DATE'][:10] == day
        if code.startswith(('00', '30', '60', '68')):
            assert code not in caps and row['TOTAL_MARKET_CAP'] > 0
            caps[code] = row['TOTAL_MARKET_CAP'] / 1e8
    assert 5100 < len(caps) < 5500, day
    return caps


def exchanges(day):
    # Mirror the 2026 monthly scope: Shanghai main A + STAR, Shenzhen all stocks.
    rows = source('sh'+day+'.txt', 'https://query.sse.com.cn/commonQuery.do?sqlId=COMMON_SSE_SJ_GPSJ_CJGK_MRGK_C&PRODUCT_CODE=01%2C02%2C03%2C11%2C17&type=inParams&SEARCH_DATE='+day, 'https://www.sse.com.cn/')['result']
    assert all(r['TRADE_DATE'] == day.replace('-', '') for r in rows)
    sh = {r['PRODUCT_CODE']: float(r['TOTAL_VALUE']) for r in rows}
    tab = source('sz'+day+'.txt', 'https://www.szse.cn/api/report/ShowReport/data?SHOWTYPE=JSON&CATALOGID=1803&txtQueryDate='+day, 'https://www.szse.cn/')[0]
    assert tab['metadata']['subname'] == day
    sz = next(r['brsz'] for r in tab['data'] if r['zbmc'] == '股票总市值（亿元）')
    return round(sh['01'] + sh['03'], 2), float(sz.replace(',', ''))


def denominators(day):
    # Interpolate the map's monthly denominator only, between trading month-ends.
    date = dt.date.fromisoformat(day)
    y, m = date.year, date.month
    previous = (date.replace(day=1) - dt.timedelta(days=1)).isoformat()[:7]
    a, b = [dt.date.fromisoformat(month_ends[k]) for k in (previous, day[:7])]
    portion = (m - 1 + (date - a) / (b - a)) / 12
    g = annual[str(y-1)] + (annual[str(y)] - annual[str(y-1)]) * portion
    through = RELEASES[max(k for k in RELEASES if k <= day)]
    q = [key for key, _ in quarters].index(through)
    return round(g, 3), round(sum(v for _, v in quarters[q-3:q+1]), 1), through


def compare(old, new):
    both = old.keys() & new.keys()
    added, gone = new.keys() - both, old.keys() - both
    largest = max(added, key=new.get, default=None)
    return dict(common=len(both), up=sum(new[k] > old[k] for k in both),
                down=sum(new[k] < old[k] for k in both),
                median=round(statistics.median((new[k]/old[k]-1)*100 for k in both), 5),
                stay=round(sum(new[k]-old[k] for k in both), 3),
                added=round(sum(new[k] for k in added), 3), removed=round(sum(old[k] for k in gone), 3),
                newCount=len(added), goneCount=len(gone), largest=largest,
                largestCap=round(new.get(largest, 0), 3))


def build():
    rows, snapshots = [], {}
    old = None
    for i in range(52, -1, -1):
        friday = (END - dt.timedelta(weeks=i)).isoformat()
        day = SHORT.get(friday, friday)
        if day is None:
            rows.append(dict(friday=friday, day=None))
            continue
        c = snapshots[day] = market(day)
        sh, sz = exchanges(day)
        g, ttm, through = denominators(day)
        cap = round(sum(c.values()), 3)
        assert 1.04 < cap/(sh+sz) < 1.25
        row = dict(friday=friday, day=day, cap=cap, n=len(c), sh=sh, sz=sz,
                   gdp=g, ttm=ttm, through=through)
        if old:
            row.update(compare(old, c))
            assert abs(row['stay']+row['added']-row['removed']-(cap-sum(old.values()))) < .01
        rows.append(row)
        old = c
    # Cross-check coincident closes. Shanghai monthly bulletins round to 0.01 trillion.
    checks = []
    for r in monthly:
        if r['day'] not in snapshots or r['date'] < '2026-01':
            continue
        w = next(w for w in rows if w['day']==r['day'])
        assert abs(w['sh']+w['sz']-r['cap']) < 55 and w['ttm'] == r['gdp']
        assert abs(w['cap']/r['mapCap']-1) < .02
        checks.append(dict(day=w['day'], monthlyMap=r['mapCap'], monthlyExchange=r['cap']))
    begin, end = snapshots[rows[0]['day']], snapshots[rows[-1]['day']]
    nov = '2026-11-30'
    out = dict(base=rows[0], weeks=rows[1:], year=compare(begin, end), checks=checks,
               november=dict(day=nov, cap=round(sum(market(nov).values()), 3), gdp=denominators(nov)[0]),
               sinceOctober=compare(snapshots['2026-10-30'], end))
    oct_caps = snapshots['2026-10-30']
    moves = [end[k]-oct_caps[k] for k in end.keys() & oct_caps.keys()]
    out['sinceOctober'].update(gains=round(sum(max(0, d) for d in moves), 3),
                               losses=round(sum(max(0, -d) for d in moves), 3))
    assert len(checks) >= 6 and len(rows) == 53
    target = ROOT / 'assets/weekly-data.js'
    target.write_text('// Generated by tools/make_weekly.py · 亿元\nwindow.WEEKLY=' +
                      json.dumps(out, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + ';\n')
    print(len(rows)-1, 'weeks,', len(checks), 'checks,', target.stat().st_size, 'bytes')


if __name__ == '__main__':
    build()
