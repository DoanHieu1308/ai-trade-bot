import { readFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
import { Candle, SignalPayload } from "../types.js";
import { buildFeatures, signalFromFeature } from "./features.js";

interface BacktestTrade {
  signal: SignalPayload;
  outcome: "tp2" | "sl" | "open";
  r: number;
}

function simulate(candles: Candle[], signals: SignalPayload[], maxHoldBars = 120): BacktestTrade[] {
  const trades: BacktestTrade[] = [];
  const candleByTime = new Map(candles.map((candle, index) => [candle.timestamp, index]));

  for (const signal of signals) {
    const start = candleByTime.get(signal.timestamp ?? 0);
    if (start === undefined) {
      continue;
    }

    const risk = signal.side === "long" ? signal.entry - signal.sl : signal.sl - signal.entry;
    let outcome: BacktestTrade["outcome"] = "open";
    let r = 0;

    for (let i = start + 1; i < Math.min(candles.length, start + 1 + maxHoldBars); i += 1) {
      const candle = candles[i];
      if (signal.side === "long") {
        if (candle.low <= signal.sl) {
          outcome = "sl";
          r = -1;
          break;
        }
        if (candle.high >= signal.tp2) {
          outcome = "tp2";
          r = (signal.tp2 - signal.entry) / risk;
          break;
        }
      } else {
        if (candle.high >= signal.sl) {
          outcome = "sl";
          r = -1;
          break;
        }
        if (candle.low <= signal.tp2) {
          outcome = "tp2";
          r = (signal.entry - signal.tp2) / risk;
          break;
        }
      }
    }

    trades.push({ signal, outcome, r });
  }

  return trades;
}

async function main(): Promise<void> {
  const symbol = process.argv[2] ?? config.DEFAULT_SYMBOL;
  const timeframe = process.argv[3] ?? config.DEFAULT_TIMEFRAME;
  const fileSafeSymbol = symbol.replace(/[/:]/g, "-");
  const file = path.resolve("data", "candles", `${fileSafeSymbol}-${timeframe}.json`);
  const candles = JSON.parse(await readFile(file, "utf8")) as Candle[];
  const rows = buildFeatures(candles);
  const signals = rows
    .map((row) => signalFromFeature(row, symbol, timeframe))
    .filter((signal): signal is SignalPayload => signal !== null);
  const trades = simulate(candles, signals);
  const closed = trades.filter((trade) => trade.outcome !== "open");
  const wins = closed.filter((trade) => trade.r > 0).length;
  const losses = closed.filter((trade) => trade.r < 0).length;
  const netR = closed.reduce((sum, trade) => sum + trade.r, 0);

  console.log(JSON.stringify({
    symbol,
    timeframe,
    candles: candles.length,
    signals: signals.length,
    closed: closed.length,
    wins,
    losses,
    winRate: closed.length ? wins / closed.length : null,
    netR
  }, null, 2));
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}`) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
