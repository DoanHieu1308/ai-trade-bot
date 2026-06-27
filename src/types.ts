export type TradeSide = "long" | "short";
export type TradeMode = "observe" | "paper" | "auto";

export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SignalPayload {
  secret?: string;
  source: "tradingview" | "engine" | "manual";
  symbol: string;
  timeframe: string;
  side: TradeSide;
  entry: number;
  sl: number;
  tp1: number;
  tp2: number;
  score?: number;
  confidence?: number;
  reason?: string;
  signals?: string[];
  timestamp?: number;
}

export interface ModelDecision {
  accept: boolean;
  confidence: number;
  reason: string;
}

export interface RiskDecision {
  accept: boolean;
  reason: string;
  quantity?: number;
  notional?: number;
  rewardRisk?: number;
}

export interface TradeJournalEvent {
  id: string;
  createdAt: string;
  type: "signal" | "decision" | "order" | "error";
  payload: unknown;
}
