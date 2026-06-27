import { atr, ema, isPivotHigh, isPivotLow, rsi, sma } from "./indicators.js";
import { Candle, SignalPayload } from "../types.js";

export interface EngineOptions {
  emaLen: number;
  pivotLen: number;
  volLen: number;
  volSpikeMult: number;
  reactionVolMult: number;
  maxSignalCandleAtr: number;
  minRejectionWickRatio: number;
  minSetupScore: number;
  minRewardRisk: number;
  slBufferAtr: number;
}

export const defaultEngineOptions: EngineOptions = {
  emaLen: 200,
  pivotLen: 5,
  volLen: 20,
  volSpikeMult: 1.8,
  reactionVolMult: 1.05,
  maxSignalCandleAtr: 1.6,
  minRejectionWickRatio: 0.25,
  minSetupScore: 4,
  minRewardRisk: 1.5,
  slBufferAtr: 0.15
};

export interface FeatureRow {
  candle: Candle;
  ema200: number | null;
  atr14: number | null;
  avgVol: number | null;
  rsi14: number | null;
  trendBull: boolean;
  trendBear: boolean;
  bullBos: boolean;
  bearBos: boolean;
  volSpike: boolean;
  reactionVolume: boolean;
  bullishRejection: boolean;
  bearishRejection: boolean;
  longScore: number;
  shortScore: number;
  lastSwingHigh: number | null;
  lastSwingLow: number | null;
}

export function buildFeatures(candles: Candle[], options = defaultEngineOptions): FeatureRow[] {
  const closes = candles.map((candle) => candle.close);
  const volumes = candles.map((candle) => candle.volume);
  const ema200 = ema(closes, options.emaLen);
  const atr14 = atr(candles, 14);
  const avgVol = sma(volumes, options.volLen);
  const rsi14 = rsi(closes, 14);
  const rows: FeatureRow[] = [];
  let lastSwingHigh: number | null = null;
  let lastSwingLow: number | null = null;

  for (let i = 0; i < candles.length; i += 1) {
    const candle = candles[i];
    const currentAtr = atr14[i];
    const currentAvgVol = avgVol[i];
    const range = Math.max(candle.high - candle.low, Number.EPSILON);
    const lowerWick = Math.min(candle.open, candle.close) - candle.low;
    const upperWick = candle.high - Math.max(candle.open, candle.close);
    const signalCandleOk = currentAtr !== null && range <= currentAtr * options.maxSignalCandleAtr;
    const bullishRejection =
      signalCandleOk &&
      (candle.close > candle.open || candle.close > (candle.high + candle.low) / 2) &&
      (lowerWick / range >= options.minRejectionWickRatio || candle.close >= candle.high - range * 0.25);
    const bearishRejection =
      signalCandleOk &&
      (candle.close < candle.open || candle.close < (candle.high + candle.low) / 2) &&
      (upperWick / range >= options.minRejectionWickRatio || candle.close <= candle.low + range * 0.25);

    const pivotIndex = i - options.pivotLen;
    if (pivotIndex >= 0 && isPivotHigh(candles, pivotIndex, options.pivotLen)) {
      lastSwingHigh = candles[pivotIndex].high;
    }
    if (pivotIndex >= 0 && isPivotLow(candles, pivotIndex, options.pivotLen)) {
      lastSwingLow = candles[pivotIndex].low;
    }

    const previous = candles[i - 1];
    const bullBos = Boolean(lastSwingHigh && previous && candle.close > lastSwingHigh && previous.close <= lastSwingHigh);
    const bearBos = Boolean(lastSwingLow && previous && candle.close < lastSwingLow && previous.close >= lastSwingLow);
    const trendBull = ema200[i] !== null && candle.close > ema200[i]!;
    const trendBear = ema200[i] !== null && candle.close < ema200[i]!;
    const volSpike = currentAvgVol !== null && candle.volume > currentAvgVol * options.volSpikeMult;
    const reactionVolume = currentAvgVol !== null && candle.volume > currentAvgVol * options.reactionVolMult;

    let longScore = 0;
    longScore += trendBull ? 1 : 0;
    longScore += bullBos ? 1 : 0;
    longScore += bullishRejection ? 1 : 0;
    longScore += reactionVolume ? 1 : 0;
    longScore += volSpike ? 1 : 0;
    longScore += lastSwingLow && candle.low <= lastSwingLow && candle.close > lastSwingLow ? 1 : 0;

    let shortScore = 0;
    shortScore += trendBear ? 1 : 0;
    shortScore += bearBos ? 1 : 0;
    shortScore += bearishRejection ? 1 : 0;
    shortScore += reactionVolume ? 1 : 0;
    shortScore += volSpike ? 1 : 0;
    shortScore += lastSwingHigh && candle.high >= lastSwingHigh && candle.close < lastSwingHigh ? 1 : 0;

    rows.push({
      candle,
      ema200: ema200[i],
      atr14: currentAtr,
      avgVol: currentAvgVol,
      rsi14: rsi14[i],
      trendBull,
      trendBear,
      bullBos,
      bearBos,
      volSpike,
      reactionVolume,
      bullishRejection,
      bearishRejection,
      longScore,
      shortScore,
      lastSwingHigh,
      lastSwingLow
    });
  }

  return rows;
}

export function signalFromFeature(row: FeatureRow, symbol: string, timeframe: string, options = defaultEngineOptions): SignalPayload | null {
  if (!row.atr14) {
    return null;
  }

  if (row.longScore >= options.minSetupScore && row.bullishRejection && row.reactionVolume) {
    const entry = row.candle.close;
    const slBase = row.lastSwingLow && row.lastSwingLow < entry ? row.lastSwingLow : row.candle.low;
    const sl = slBase - row.atr14 * options.slBufferAtr;
    const risk = entry - sl;
    const tp2 = row.lastSwingHigh && row.lastSwingHigh > entry ? row.lastSwingHigh : entry + risk * 2;
    const tp1 = entry + (tp2 - entry) * 0.5;
    if ((tp2 - entry) / risk >= options.minRewardRisk) {
      return {
        source: "engine",
        symbol,
        timeframe,
        side: "long",
        entry,
        sl,
        tp1,
        tp2,
        score: row.longScore,
        signals: ["TREND_OR_STRUCTURE", "REACTION_VOLUME", "BULLISH_REJECTION"],
        timestamp: row.candle.timestamp
      };
    }
  }

  if (row.shortScore >= options.minSetupScore && row.bearishRejection && row.reactionVolume) {
    const entry = row.candle.close;
    const slBase = row.lastSwingHigh && row.lastSwingHigh > entry ? row.lastSwingHigh : row.candle.high;
    const sl = slBase + row.atr14 * options.slBufferAtr;
    const risk = sl - entry;
    const tp2 = row.lastSwingLow && row.lastSwingLow < entry ? row.lastSwingLow : entry - risk * 2;
    const tp1 = entry - (entry - tp2) * 0.5;
    if ((entry - tp2) / risk >= options.minRewardRisk) {
      return {
        source: "engine",
        symbol,
        timeframe,
        side: "short",
        entry,
        sl,
        tp1,
        tp2,
        score: row.shortScore,
        signals: ["TREND_OR_STRUCTURE", "REACTION_VOLUME", "BEARISH_REJECTION"],
        timestamp: row.candle.timestamp
      };
    }
  }

  return null;
}
