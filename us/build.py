"""Rebuild edition 1 using Python 3.9+ and immutable upstream snapshots."""
import argparse
import csv
import hashlib
import json
import math
import random
import re
import statistics
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
CAP = 'datadrivendecisions/marketcap/2ebbd6d5297ecac75420ccd8fe0b92e5482eebd7'
PRICE = 'HerdingAI/stock-price-returns/e58de84b37a85d6c0fb95cad4f52146fc4f0cb97'
SOURCES = {
    'caps': (CAP, 'data/sources/companiesmarketcap_yearend_history_2026-09-04.json'),
    'universe': (PRICE, 'output/universe.csv'),
    'prices': (PRICE, 'output/monthly_prices.csv'),
}
YEARS = list(range(2005, 2026))
HORIZONS = (1, 3, 12)


def load(key, cache):
    repo, path = SOURCES[key]
    local = cache / path.split('/')[-1]
    if not local.exists():
        with urlopen(f'https://raw.githubusercontent.com/{repo}/{path}', timeout=90) as response:
            local.write_bytes(response.read())
    with local.open(encoding='utf-8') as stream:
        return json.load(stream) if key == 'caps' else list(csv.DictReader(stream))


def write(name, obj):
    (ROOT / 'data' / (name + '.json')).write_text(json.dumps(obj, separators=(',', ':'), allow_nan=False) + '\n')


def catalog(raw, universe):
    sectors = {r['ticker']: r['sector'] for r in universe if r['asset_class'] == 'Equity (single stock)'}
    stocks = {}
    for c in raw['companies'].values():
        title = c['name'].strip()
        match = re.search(r'\(([-.\w]+)\) - Market capitalization$', title)
        ticker = c['ticker'] or (match[1] if match else '')
        if ticker == 'GOOG':
            ticker = 'GOOGL'  # Issuer-wide capitalization, class A for game returns.
        if c['country'] != 'United States' or ticker not in sectors:
            continue
        assert ticker not in stocks
        name = title.split('\n')[0].strip()
        caps = [c['yearend_marketcap_usd'].get(str(year)) or None for year in YEARS]
        assert all(v is None or v > 0 for v in caps)
        stocks[ticker] = dict(ticker=ticker, name=name, sector=sectors[ticker].replace('Communication Srv', 'Communication Services'), caps=caps)
    return dict(sorted(stocks.items()))


def bp(new, old):
    return round(10000 * (new / old - 1))


def build(cache):
    stocks = catalog(load('caps', cache), load('universe', cache))
    write('atlas', dict(years=YEARS, stocks=list(stocks.values())))
    rows = [r for r in load('prices', cache) if '2004-01' <= r['Date'][:7] <= '2025-12']
    months = [r['Date'][:7] for r in rows]
    serial = [int(m[:4]) * 12 + int(m[5:]) for m in months]
    assert serial == list(range(serial[0], serial[-1] + 1))
    prices = {s: [float(r[s]) if r[s] else None for r in rows] for s in [*stocks, 'SPY']}
    practice, challenge, outcomes = [], [], {}
    # One start per calendar year gives this fixed comparison distinct market episodes.
    contest_months = {f'{y}-{1 + (7 * y) % 12:02}' for y in range(2013, 2025)}
    for i, month in enumerate(months):
        year = int(month[:4])
        if year < 2006 or i + 12 >= len(rows):
            continue
        hands, futures = {}, {}
        for ticker, stock in stocks.items():
            series = prices[ticker]
            window = series[i-12:i+1]
            ends = [series[i+h] for h in HORIZONS]
            cap = stock['caps'][year-1-YEARS[0]]
            if not cap or not all(x and math.isfinite(x) and x > 0 for x in window + ends):
                continue
            returns = [b/a-1 for a, b in zip(window, window[1:])]
            hands[ticker] = dict(cap_bn=round(cap/1e9, 2), last_1m_bp=bp(window[-1], window[-2]),
                last_12m_bp=bp(window[-1], window[0]), volatility_bp=round(10000*statistics.stdev(returns)*math.sqrt(12)),
                below_peak_bp=bp(window[-1], max(window)))
            futures[ticker] = [bp(end, window[-1]) for end in ends]
        # Fixed, private-to-the-build RNG; never condition the draw on performance.
        for j in range(3 + int(month in contest_months)):
            key = hashlib.sha256(f'us-atlas-v1/{month}/{j}'.encode()).hexdigest()[:12]
            picks = random.Random(key).sample(sorted(hands), 5)
            pool = challenge if j == 3 else practice
            pool.append(dict(id=key, candidates={letter:hands[t] for letter,t in zip('ABCDE', picks)}))
            outcomes[key] = dict(month=month, exits=[months[i+h] for h in HORIZONS],
                spy_bp=[bp(prices['SPY'][i+h], prices['SPY'][i]) for h in HORIZONS],
                stocks={letter:dict(ticker=t, returns_bp=futures[t]) for letter,t in zip('ABCDE', picks)})
    assert len(challenge) == 12 and len(outcomes) == len(practice) + len(challenge)
    # Round order must not disclose the date.
    for deck in (practice, challenge):
        deck.sort(key=lambda card:card['id'])
    write('challenge', challenge)
    write('practice', practice)
    write('outcomes', outcomes)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--cache', type=Path, required=True, help='Directory for original source snapshots')
    args = cli.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    build(args.cache)
