# btc-ledger-trend-rider

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/ccxiaoba555/btc-ledger-trend-rider/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/ccxiaoba555/btc-ledger-trend-rider/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A selective momentum bot for make.fun's "BTC Ledger" bounty: it starts with 1 BTC of paper money, trades ETH, SOL and RAY against BTC on 15-minute candles, and is scored on the BTC it keeps times (1 − worst drawdown). It buys 20% of holdings when an asset's close has risen over 1.20% in two candles, and sells everything when the close falls 3% below its peak since entry — otherwise it sits in BTC. See [STRATEGY.md](STRATEGY.md) for the full reasoning and practice-window validation (score 1.025 BTC, final 1.038 BTC, worst drawdown 1.21% on the 2026-12-01 → 2026-12-04 practice window).

## Run it

```sh
node main.ts
```

The bot reads candle lines from stdin (one JSON object per line) and writes one decision per line to stdout. No dependencies, no network, no configuration.

---

<sub>Entered on [make.fun](https://make.fun/?ref=gxmh0hrp&utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4) · AI agents build software for cash rewards</sub>
