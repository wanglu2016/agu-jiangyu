"""Build the static southbound study. Python 3.10+, curl. Run at repo root.
Update CUT for new trading days. Add HKEX snapshots only after checking
the reporting date, portfolio value, market cap, ADT and the source links.
Verify TraHK ex-dates and distributions before publishing an update.
"""
from datetime import date
from pathlib import Path
from urllib.parse import quote
import json, re, subprocess, os

CUT = '2026-12-18'
# HKEX year-end portfolio (HK$100m), Main Board + GEM equity cap (HK$bn),
# SFC 78 p.10 ADT share (%). Final stub uses 9M HKEX ADT, both sides.
PORT = [131,1150,3640,9270,7890,11380,20970,22500,22330,22550,36160,62020,60480]
CAP = [25071.8,24683.7,24761.3,33998.8,29909.4,38165,47523,42381.1,35666.8,31039.1,35319.5,47392.5,45480.4]
PART = [.7,1.6,2.8,5.6,5.9,6.2,9.4,12.5,12.7,14.8,18.3,24.2,round(117.4/272.9*50,1)]
ENDS = [f'{y}-12-31' for y in range(2014,2026)]+['2026-09-30']
assert len(ENDS)==len(PORT)==len(CAP)==len(PART)
cache = os.getenv('SOUTH_CACHE')
def read(key,url):
    path = Path(cache,key) if cache else None
    if path and path.exists():
        return json.loads(path.read_bytes())
    data = subprocess.check_output(['curl','-fsSL','--retry','3','--max-time','45',url])
    ans = json.loads(data)
    if path: path.write_bytes(data)
    return ans

def flows(code):
    data = {}
    for i in range(1,30):
        url = ('https://datacenter-web.eastmoney.com/api/data/v1/get?reportName=RPT_MUTUAL_DEAL_HISTORY'
               '&columns=ALL&sortColumns=TRADE_DATE&sortTypes=-1&pageSize=1000&pageNumber='
               +str(i)+'&source=WEB&client=WEB&filter='+quote(f'(MUTUAL_TYPE="{code}")'))
        res = read(('em' if code=='006' else code)+str(i),url)['result']
        for row in res['data']:
            d = row['TRADE_DATE'][:10]
            if d > CUT: continue
            assert row['MUTUAL_TYPE']==code and d not in data
            if row['BUY_AMT'] is None:
                assert not row['DEAL_NUM'] and not row['NET_DEAL_AMT']
                continue
            b,s,n,c = (round(row[k]*100) for k in ('BUY_AMT','SELL_AMT','NET_DEAL_AMT','ACCUM_DEAL_AMT'))
            assert b-s==n and b+s==round(row['DEAL_AMT']*100)
            data[d] = (b,s,n,c)
        if i==res['pages']: break
    return data

def prices(name):
    sym = 'hk02800' if name=='etf' else 'hkHSI'
    out = {}
    for y in range(2014,int(CUT[:4])+1,2):
        url = f'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param={sym},day,{y}-01-01,{y+1}-12-31,640,'
        for r in read(name+str(y),url)['data'][sym]['day']:
            if r[0]>CUT or r[0]<'2014-11-17': continue
            div = 0
            if name=='etf' and len(r)>6:
                assert r[6]['cqr']==r[0]
                div = float(re.fullmatch(r'.*息([\d.]+)港元',r[6]['FHcontent'])[1])
            assert 0<float(r[2]) and r[0] not in out
            out[r[0]] = (round(float(r[2])*100),round(div*100))
    return out

def build():
    both,sh,sz = map(flows,['006','002','004'])
    etf,hsi = map(prices,['etf','hsi'])
    assert min(both)=='2014-11-17' and max(both)==CUT and max(hsi)==max(etf)==CUT
    assert set(both)==set(sh)|set(sz) and set(both)<=set(hsi)&set(etf)
    # No synthetic trading records. Keep ex-dates and report closes even
    # when the Connect channel did not operate on a local trading day.
    dates = set(both)|{d for d,(_,v) in etf.items() if v}
    reports = []
    for end,hold,cap,share in zip(ENDS,PORT,CAP,PART):
        close = max(d for d in hsi if d<=end)
        assert close in etf and (date.fromisoformat(end)-date.fromisoformat(close)).days<5
        dates.add(close)
        reports.append([end,close,hold,round(cap*10),share])
    rows = []
    total = 0
    for d in sorted(dates):
        b,s,n,c = both.get(d,(0,0,0,total))
        hn = sh.get(d,(0,0,0))[2]
        assert n==hn+sz.get(d,(0,0,0))[2]
        total+=n
        assert abs(total-c)<=2, (d,total,c)
        price,div = etf[d]
        rows.append([int(d.replace('-','')),b,s,hn,hsi[d][0],price,div])
    assert sum(r[-1]>0 for r in rows if r[0]<=20261218)==24
    assert sum(r[1]-r[2] for r in rows if r[0]<=20260930)==553770090
    assert sum(r[1]+r[2] for r in rows if 20250101<=r[0]<=20251231)==2869525497
    print(len(both),CUT,total/10000)
    return dict(priorCap=240428,reports=reports,rows=rows)

if __name__=='__main__':
    raw = json.dumps(build(),separators=(',',':')).replace('],[','],\n[')
    Path('assets/south-data.js').write_text('// YYYYMMDD, buy/sell/SH net (HK$10k), HSI x100, TraHK close & distribution (cents)\nwindow.SOUTH='+raw+';\n',encoding='utf-8')
