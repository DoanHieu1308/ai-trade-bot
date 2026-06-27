import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createOkxClient } from "../src/services/okx.js";
import { config } from "../src/config.js";
import { Candle } from "../src/types.js";

async function main(): Promise<void> {
  const symbol = process.argv[2] ?? config.DEFAULT_SYMBOL;
  const timeframe = process.argv[3] ?? config.DEFAULT_TIMEFRAME;
  const limit = Number(process.argv[4] ?? 1000);
  const client = createOkxClient();
  const rows = (await client.fetchOHLCV(symbol, timeframe, undefined, limit)) as number[][];
  const candles: Candle[] = rows.map(([timestamp, open, high, low, close, volume]) => ({
    timestamp: timestamp ?? 0,
    open: open ?? 0,
    high: high ?? 0,
    low: low ?? 0,
    close: close ?? 0,
    volume: volume ?? 0
  }));

  const dir = path.resolve("data", "candles");
  await mkdir(dir, { recursive: true });
  const fileSafeSymbol = symbol.replace(/[/:]/g, "-");
  const file = path.join(dir, `${fileSafeSymbol}-${timeframe}.json`);
  await writeFile(file, JSON.stringify(candles, null, 2), "utf8");
  console.log(`Saved ${candles.length} candles to ${file}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
