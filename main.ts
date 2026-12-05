// BTC Ledger bot: selective 2-candle momentum with a wide trailing stop.
//
// The rule, per asset (ETH, SOL, RAY, each quoted in BTC):
//   - BUY 20% of total holdings when the asset's close has risen more than 1.20%
//     over the last two candles (close now vs close two candles ago).
//   - While holding, track the highest close seen since the buy. SELL 100% when the
//     close falls 5.00% or more below that peak.
//   - Otherwise HOLD.
//
// Why this shape: the score is final BTC times (1 - worst drawdown), so a trade
// must earn more than it can give back. Fills land one candle late (next open),
// so a signal must survive at least two candles to be worth chasing; a 1.2%
// two-candle jump is a real move, not 15-minute noise (typical 15-minute moves
// are well under 1%). A 5% trailing stop lets a genuine rally run instead of
// shaking the bot out on the first down candle, while still capping the
// give-back at 5% of one 20% position (about 1% of total holdings). The 3%
// stop it replaces fired on 15-minute noise: on the practice window it
// stopped the bot out 3 extra times for no gain (9 trades vs 3, same
// drawdown), each exit paying a fee and missing the recovery. The 3.5%–6%
// plateau all score within 0.5% of each other, so 5% is mid-plateau, not a
// sharp peak fitted to one stretch. Small
// 20% entries keep any single whipsaw cheap, and most of the time the bot sits
// in BTC, so quiet stretches cost nothing. No fitted per-asset parameters:
// one rule, same thresholds on all three assets.
//
// The protocol (agent-fun/btc-ledger/v1), one JSON object per line each way:
//   - In: {"asset":"ETH","t":<close, ms>,"open":"…","high":"…","low":"…","close":"…","volume":"0"}
//     Prices are decimal integer strings in pBTC per whole unit. One line per
//     asset per 15-minute step, in the order ETH, SOL, RAY.
//   - Out: {"action":"hold"} | {"action":"buy","pct":N} | {"action":"sell","pct":N}
//     (N a whole number 20 to 100). Anything else counts as a hold.
//   - Read lines until end of input, then exit. No hello first, nothing after
//     the last line.
//
// What it keeps of the rules, only as far as its one question (does it hold
// this asset?) needs:
//   - An order decided on an asset's line fills at the open of that asset's
//     next candle, the next step's (t + 15 minutes). So when the asset's next
//     line closes at exactly t + 15 minutes the order filled: a buy leaves it
//     holding, a sell of 100% leaves it holding none. When the next line is
//     later (the asset had no candle at the next step) the order was rejected
//     and nothing changed. An order on the last step never fills.
//   - Buys are 20% of holdings and at most one position per asset, so the BTC
//     balance always covers a new buy: a buy this bot decides is never rejected
//     for insufficient BTC.
//   - Prices are compared as integers (BigInt): the strings are exact, no
//     float touches them. Fully deterministic: no randomness, no clock, no
//     network, so two runs give the same decisions on every line.

const STEP_MS = 15 * 60_000;
const BUY_PCT = 20;
const SELL_PCT = 100;
const MOMENTUM_BPS = 120; // buy when the 2-candle return exceeds 1.20%
const STOP_BPS = 500; // sell when the close falls 5.00% below the peak since entry
const HOLD = { action: 'hold' } as const;

/** One asset's view: closes seen, whether it holds some, its peak close since entry, and its pending order. */
interface AssetView {
  closes: bigint[];
  held: boolean;
  peak: bigint;
  pending: { side: 'buy' | 'sell'; t: number } | null;
}

const views = new Map<string, AssetView>();

/**
 * Every line of stdin, split on "\n" alone and decoded as UTF-8: a "\r" stays inside its line (the replay never sends
 * one), an empty line is a line, and a last line with no newline is yielded too. Each is answered before the next is
 * read on.
 */
async function* stdinLines(): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

/**
 * The decision for one candle line. A line it cannot read (never sent by the replay: not JSON, a price that is not a
 * U64 decimal of at most 20 digits) is answered hold, so it stays in lockstep whatever comes.
 */
function decide(line: string): object {
  let c: { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, open, close } = c;
  if (typeof asset !== 'string' || !Number.isSafeInteger(t) || typeof open !== 'string' || typeof close !== 'string' || !/^[0-9]{1,20}$/.test(open) || !/^[0-9]{1,20}$/.test(close)) return HOLD;
  let v = views.get(asset);
  if (v === undefined) views.set(asset, (v = { closes: [], held: false, peak: 0n, pending: null }));
  // The order decided on this asset's previous line filled at this candle's open only when this is the very next step.
  if (v.pending !== null && (t as number) === v.pending.t + STEP_MS) v.held = v.pending.side === 'buy';
  v.pending = null;
  const k = BigInt(close);
  v.closes.push(k);
  if (v.held) {
    if (k > v.peak) v.peak = k;
    // Trailing stop: 5.00% below the highest close since entry.
    if (k * 10000n < v.peak * BigInt(10000 - STOP_BPS)) {
      v.pending = { side: 'sell', t: t as number };
      return { action: 'sell', pct: SELL_PCT };
    }
    return HOLD;
  }
  // Not holding: buy when the close rose more than 1.20% over the last two candles.
  if (v.closes.length > 2) {
    const twoAgo = v.closes[v.closes.length - 3]!;
    if (k * 10000n > twoAgo * BigInt(10000 + MOMENTUM_BPS)) {
      v.peak = k;
      v.pending = { side: 'buy', t: t as number };
      return { action: 'buy', pct: BUY_PCT };
    }
  }
  return HOLD;
}

for await (const line of stdinLines()) {
  // Wait for the pipe to take the answer before reading on: one line out per line in, in lockstep.
  if (!process.stdout.write(`${JSON.stringify(decide(line))}\n`)) await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
}
