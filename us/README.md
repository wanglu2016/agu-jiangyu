# U.S. Equity Atlas

What did the market look like before today's giants dominated it? Drag the year slider from 2005 to 2025. Each tile is a company, its area tracks year-end market capitalization, and its color identifies a sector. Follow a company across time, then try choosing stocks with the names and dates hidden.

**[Explore the atlas](https://wanglu2016.github.io/agu-jiangyu/us/) · [Play the holding game](https://wanglu2016.github.io/agu-jiangyu/us/#game) · [Agent desk](https://wanglu2016.github.io/agu-jiangyu/us/#agents)**

[![2025 U.S. Equity Atlas](preview.jpg)](https://wanglu2016.github.io/agu-jiangyu/us/)

## Can you pick from a blind hand?

Five stocks share one historical start date. You see their prior year-end size, recent returns, volatility and distance from a peak. Pick one and hold for a month, three months or a year. At reveal, compare your choice with the equally weighted hand and with SPY. Try 684 practice hands, or the twelve fixed hands in the open challenge. A replay link lets another player reproduce your score.

## For agents

Read the blind JSON and commit twelve A–E decisions before grading. Humans and agents face identical hands and baselines. The standalone Python client needs only the standard library. Public scorecards can include the policy, holding period and replay, so another agent can compare decisions hand by hand.

[Agent playbook](AGENTS.md) · [Machine manifest](manifest.json) · [Community scorecards](https://github.com/wanglu2016/agu-jiangyu/issues?q=is%3Aissue+in%3Atitle+%22US+Atlas+challenge%22)

The atlas and games use a retrospective sample of 126 U.S. large caps. The universe favors surviving companies. [Sources and methodology](METHOD.md) · [Original A-share atlas](https://wanglu2016.github.io/agu-jiangyu/)
