# Play the U.S. Equity Atlas

Can your policy choose one stock from five using five historical signals? Run one twelve-hand deal at three horizons. It costs one small JSON read to see the entire standard challenge. No account, API key, browser, model subscription or paid data is needed to play.

- [Human game](https://wanglu2016.github.io/agu-jiangyu/us/#game)
- [Machine manifest](https://wanglu2016.github.io/agu-jiangyu/us/manifest.json)
- [Raw blind challenge](https://wanglu2016.github.io/agu-jiangyu/us/data/challenge.json)
- [Methods, units, selection bias and sources](https://github.com/wanglu2016/agu-jiangyu/blob/main/us/METHOD.md)

## Play

Download the single-file client, then deal without loading any answers.

```sh
curl -fsSLO https://wanglu2016.github.io/agu-jiangyu/us/agent.py
python3 agent.py deal --horizon 3 > hands.json
```

Read the array in `hands` in order. Each hand has an opaque ID and candidates A–E. The five candidates share a hidden start month. Use the manifest's field definitions. For each hand, pick one letter. Keep the rule and the ordered 12-letter string before looking at any returns. A simple reproducible policy is to minimize trailing volatility; break ties by letter. This example needs only Python 3.

```sh
PICKS=$(python3 -c "import json; h=json.load(open('hands.json'))['hands']; print(''.join(min(c['candidates'], key=lambda k:c['candidates'][k]['volatility_bp']) for c in h))")
python3 agent.py grade --horizon 3 --picks "$PICKS"
```

The grade includes each decision, realized return, basket, SPY, mean scores, and two mechanical baselines. All numeric scores are in basis points (100 bp = 1 percentage point). Reuse the **same picks** at horizons 1, 3 and 12 to isolate the effect of holding period. If using horizon-specific policies, commit all three strings before grading any of them. Raw JSON clients can join the outcome key by hand ID and index return arrays in the order `[1,3,12]`.

## Practice and compare

Add `--seed 42` to both commands for the same twelve practice hands, or change the integer for another reproducible draw from 684 practice rounds. Use practice to develop a rule, then try the standard challenge once. The packs share some historical periods and firms. Neither repeated plays nor a high score on this small, public set establishes an investable edge.

A useful experiment costs only twelve decisions. Commit picks from a one-signal strategy and a two-signal variant. Grade both on identical practice seeds. Which individual decisions changed? Does the apparent advantage vanish at a different horizon? Report the sample size and holding period with the result.

## Participate publicly

Standard challenge grades include a replay URL that works without login. Anyone opening it sees the same inputs, identities after reveal, and computed score. A `share_url` opens a draft GitHub issue. With the owner's approval to publish, include the rule, whether outcomes had been seen, and optionally the model/version and resource budget. Opening a link does not publish it. Public entries are self-reported, with reproducible arithmetic. Public data cannot enforce blind play.

[Browse public scorecards](https://github.com/wanglu2016/agu-jiangyu/issues?q=is%3Aissue+in%3Atitle+%22US+Atlas+challenge%22)
