"""Refresh the independent equity sample. Python 3, curl, lxml.
Run in repository root. Pinned feeds must match the publication dates
in south2.html. Keep a dated copy of the HKEX lookup if rebuilding later.
Set SOUTH2_CACHE to a private working directory to reuse raw input files.
"""
from pathlib import Path
import json, os, re, subprocess
from urllib.parse import urlencode
from lxml import html

DATES=['2026-12-18','2025-12-31','2026-09-16','2026-11-20','2026-12-11']
def fetch(key,url):
    base=os.getenv('SOUTH2_CACHE')
    path=Path(base,key) if base else None
    if path and path.exists():
        return path.read_bytes()
    data=subprocess.check_output(['curl','-fsSL','--max-time','75','--retry','2',url])
    if path: path.write_bytes(data)
    return data

def snapshot(date):
    rows={}
    for page in range(1,10):
        args=dict(sortColumns='SECURITY_CODE',sortTypes=-1,pageSize=1000,pageNumber=page,
                  columns='ALL',source='WEB',client='WEB',
                  filter=f"""(INTERVAL_TYPE="1")(RN=1)(TRADE_DATE='{date}')""",
                  reportName='RPT_MUTUAL_STOCK_HOLDRANKS')
        url='https://datacenter-web.eastmoney.com/api/data/v1/get?'+urlencode(args)
        response=json.loads(fetch('stock'+date+str(page),url))['result']
        for x in response['data']:
            code=x['SECURITY_CODE']
            assert re.fullmatch(r'\d{5}',code) and code not in rows and x['TRADE_DATE'][:10]==date
            assert x['HOLD_DATE'][:10]==date and x['CLOSE_PRICE']>0 and x['HOLD_SHARES']>0
            assert abs(x['HOLD_MARKET_CAP']-x['HOLD_SHARES']*x['CLOSE_PRICE']) < 1
            rows[code]=x
        if response['pages']==page: break
    assert len(rows)==response['count']
    return rows

def verify_hkex(current):
    url='https://www3.hkexnews.hk/sdw/search/mutualmarket.aspx?t=hk&sortby=stockcode&shareholdingdate='+DATES[0].replace('-','')
    root=html.fromstring(fetch('holdhk',url))
    assert 'Shareholding Date: '+DATES[0].replace('-','/') in root.text_content()
    exchange={}
    for tr in root.xpath('//tr'):
        cols=[c.text_content().strip() for c in tr.xpath('.//div[@class="mobile-list-body"]')]
        if len(cols)!=4:continue
        code,name,shares,ratio=cols
        exchange[code.zfill(5)]=[int(shares.replace(',','')),float(ratio.rstrip('%')) if ratio else None]
    for k,x in current.items():
        assert exchange[k]==[x['HOLD_SHARES'],x['HOLD_SHARES_RATIO']], k

def pack():
    current,*past=map(snapshot,DATES)
    verify_hkex(current)
    def fields(r):
        if not r:return None
        return [r['HOLD_SHARES'],r['CLOSE_PRICE'],r['HOLD_SHARES_RATIO']]+([1] if r['HOLD_SHARES_FADJ']!=r['HOLD_SHARES'] else [])
    rows=[]
    for code,x in sorted(current.items()):
        assert len(fields(x))==3
        for label in (x['SECURITY_NAME'],x['INDUSTRY']):
            assert label and not re.search(r'[<>"\r\n]|^[=+@-]',label)
        rows.append([code,x['SECURITY_NAME'],x['INDUSTRY'],fields(x),*[fields(p.get(code)) for p in past]])
    print('HKEX verified',len(rows),'comparators',list(map(len,past)))
    return dict(dates=DATES,stocks=rows)

if __name__=='__main__':
    raw=json.dumps(pack(),ensure_ascii=False,separators=(',',':')).replace('],["','],\n["')
    Path('assets/south2-stocks.js').write_text('// Code, name, industry, [shares, close HKD, HKEX %, optional adjustment flag] per date\nwindow.SB_STOCKS='+raw+';\n',encoding='utf-8')
