import { Candle } from "../types.js";

export function sma(values: number[], length: number): Array<number | null> {
  const out: Array<number | null> = [];
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= length) {
      sum -= values[i - length];
    }
    out.push(i >= length - 1 ? sum / length : null);
  }
  return out;
}

export function ema(values: number[], length: number): Array<number | null> {
  const out: Array<number | null> = [];
  const alpha = 2 / (length + 1);
  let prev: number | null = null;
  for (const value of values) {
    prev = prev === null ? value : value * alpha + prev * (1 - alpha);
    out.push(prev);
  }
  return out;
}

export function atr(candles: Candle[], length: number): Array<number | null> {
  const tr = candles.map((candle, index) => {
    if (index === 0) {
      return candle.high - candle.low;
    }
    const prevClose = candles[index - 1].close;
    return Math.max(
      candle.high - candle.low,
      Math.abs(candle.high - prevClose),
      Math.abs(candle.low - prevClose)
    );
  });
  return sma(tr, length);
}

export function rsi(values: number[], length: number): Array<number | null> {
  const out: Array<number | null> = Array(values.length).fill(null);
  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i < values.length; i += 1) {
    const change = values[i] - values[i - 1];
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);

    if (i <= length) {
      avgGain += gain;
      avgLoss += loss;
      if (i === length) {
        avgGain /= length;
        avgLoss /= length;
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        out[i] = 100 - 100 / (1 + rs);
      }
      continue;
    }

    avgGain = (avgGain * (length - 1) + gain) / length;
    avgLoss = (avgLoss * (length - 1) + loss) / length;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    out[i] = 100 - 100 / (1 + rs);
  }

  return out;
}

export function isPivotHigh(candles: Candle[], index: number, length: number): boolean {
  const value = candles[index]?.high;
  if (value === undefined || index < length || index + length >= candles.length) {
    return false;
  }
  for (let i = index - length; i <= index + length; i += 1) {
    if (i !== index && candles[i].high >= value) {
      return false;
    }
  }
  return true;
}

export function isPivotLow(candles: Candle[], index: number, length: number): boolean {
  const value = candles[index]?.low;
  if (value === undefined || index < length || index + length >= candles.length) {
    return false;
  }
  for (let i = index - length; i <= index + length; i += 1) {
    if (i !== index && candles[i].low <= value) {
      return false;
    }
  }
  return true;
}
