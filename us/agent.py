#!/usr/bin/env python3
"""Play the U.S. Equity Atlas blind benchmark using Python's standard library."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import urlopen

HOME = 'https://wanglu2016.github.io/agu-jiangyu/us/'
ISSUES = 'https://github.com/wanglu2016/agu-jiangyu/issues/new?'
EDITION = 'us-atlas-v1'
HORIZONS = (1, 3, 12)


def read(name):
    path = Path(__file__).resolve().parent / 'data' / (name + '.json')
    if path.is_file():
        return json.loads(path.read_text())
    with urlopen(HOME + 'data/' + name + '.json', timeout=30) as response:
        return json.load(response)


def select_deck(seed):
    if seed is None:
        return read('challenge')
    def order(card):
        return hashlib.sha256((str(seed) + '/' + card['id']).encode()).digest()
    return sorted(read('practice'), key=order)[:12]


def encode_url(horizon, picks):
    return HOME + '?replay=v1.' + str(horizon) + '.' + picks + '#game'


def grade(deck, picks, horizon):
    answers = read('outcomes')
    h = HORIZONS.index(horizon)
    rows = []
    for card, pick in zip(deck, picks):
        out = answers[card['id']]
        stock = out['stocks'][pick]
        ret = stock['returns_bp'][h]
        basket = sum(v['returns_bp'][h] for v in out['stocks'].values()) / 5
        def edge(letter):
            return out['stocks'][letter]['returns_bp'][h] - basket
        momentum = max(card['candidates'], key=lambda k:card['candidates'][k]['last_12m_bp'])
        low_vol = min(card['candidates'], key=lambda k:card['candidates'][k]['volatility_bp'])
        rows.append(dict(id=card['id'], pick=pick, ticker=stock['ticker'], entry=out['month'], exit=out['exits'][h],
            return_bp=ret, spy_bp=out['spy_bp'][h], basket_bp=basket, edge_bp=edge(pick),
            vs_spy_bp=ret-out['spy_bp'][h], momentum_edge_bp=edge(momentum), low_vol_edge_bp=edge(low_vol)))
    fields = ['return_bp','edge_bp','vs_spy_bp','momentum_edge_bp','low_vol_edge_bp']
    return dict(means={k:round(sum(r[k] for r in rows)/len(rows), 4) for k in fields}, rounds=rows)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('command', choices=['deal','grade'])
    cli.add_argument('--horizon', type=int, choices=HORIZONS, required=True)
    cli.add_argument('--seed', type=int, help='Select 12 reproducible practice rounds instead of the public challenge')
    cli.add_argument('--picks', help='One A–E letter per round, in deal order')
    args = cli.parse_args()
    if args.command == 'grade' and not re.fullmatch('[A-E]{12}', args.picks or ''):
        cli.error('grade requires --picks with exactly 12 uppercase A–E letters')
    if args.command == 'deal' and args.picks is not None:
        cli.error('--picks is used with grade')
    try:
        deck = select_deck(args.seed)
        result = dict(edition=EDITION, horizon_months=args.horizon, deck='challenge' if args.seed is None else 'practice', seed=args.seed)
        if args.command == 'deal':
            result['hands'] = deck
        else:
            result.update(grade(deck,args.picks,args.horizon))
            if args.seed is None:
                url = encode_url(args.horizon,args.picks)
                result['replay_url'] = url
                result['share_url'] = ISSUES + urlencode(dict(title=f'US Atlas challenge · v1.{args.horizon}.{args.picks}',
                    body=f'Picks: {args.picks}\n\nReplay: {url}\n\nStrategy (one sentence): '))
    except (OSError, ValueError, URLError) as exc:
        cli.exit(1, f'Unable to read the edition: {exc}\n')
    print(json.dumps(result,ensure_ascii=False,indent=2))


if __name__ == '__main__':
    main()
