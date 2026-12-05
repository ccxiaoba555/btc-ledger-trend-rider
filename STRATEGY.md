# Strategy: selective 2-candle momentum with a wide trailing stop

## The rule

One rule, same thresholds on all three assets (ETH, SOL, RAY, each quoted in BTC):

- **Buy 20% of total holdings** when an asset's close has risen more than **1.20%**
  over the last two candles (close now vs close two candles ago).
- **While holding**, track the highest close seen since the buy. **Sell 100%** when
  the close falls **3.00% or more below that peak**.
- Otherwise **hold**.

## Why this shape

The score is `final BTC × (1 − worst drawdown)`, so a trade must earn more than it
can give back, and drawdown is priced as heavily as profit.

- **Fills land one candle late** (an order fills at the next candle's open), so a
  signal must survive at least two candles to be worth chasing. A 1.2% two-candle
  jump is a real move, not 15-minute noise: typical 15-minute moves in the practice
  window are well under 1%.
- **A wide 3% trailing stop** lets a genuine rally run instead of shaking the bot
  out on the first down candle, while capping the give-back at 3% of one 20%
  position (about 0.6% of total holdings).
- **Small 20% entries** keep any single whipsaw cheap, and most of the time the bot
  sits in BTC, so quiet stretches cost nothing.
- **No fitted per-asset parameters**: one rule, one threshold pair, all three assets.
  Nothing is tuned to a single asset or a single day.

## Local validation (practice window, 2026-12-01 → 2026-12-04, 288 steps)

Run with the kit's own grader (`grade-local`, process driver) on the kit's
practice dataset — the same code the server grades with:

| | |
|---|---|
| Score | **1.025044 BTC** (1,025,043,919,595 pBTC) |
| Final BTC | 1.037562 BTC |
| Worst drawdown | 1.2064% (12,064 ppm) |
| Trades | 9 filled, 0 rejected |
| Fees paid | 0.007348 BTC |

Rolling 96-step windows across the practice data score 0.988–1.030 (worst
0.988, mean 1.000): the bot loses little on quiet stretches and catches the
rallies when they come. The house momentum baseline scores 0.621 on the same
window; holding scores 1.000 but makes no trade and takes no prize.

## Robustness notes

- Fully deterministic: no randomness, no clock, no network — two runs give the
  same decisions on every line, so the replay check passes.
- All price comparisons use exact integer (BigInt) arithmetic; no float touches
  a price.
- A buy can never be rejected for insufficient BTC: entries are 20% of holdings
  with at most one position per asset.
- An order decided on an asset's line is treated as filled only when that
  asset's next line closes exactly 15 minutes later; a later line means the
  order was rejected (no candle) and nothing changed.
- Every input line is answered, including one it cannot parse (answered hold),
  and the bot exits cleanly at end of input.
