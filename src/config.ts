import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(8787),
  WEBHOOK_SECRET: z.string().min(12),
  TRADE_MODE: z.enum(["observe", "paper", "auto"]).default("observe"),
  DEFAULT_SYMBOL: z.string().default("BTC/USDT:USDT"),
  DEFAULT_TIMEFRAME: z.string().default("15m"),
  OKX_API_KEY: z.string().optional(),
  OKX_SECRET: z.string().optional(),
  OKX_PASSWORD: z.string().optional(),
  OKX_DEMO: z.coerce.boolean().default(true),
  ACCOUNT_EQUITY_USDT: z.coerce.number().positive().default(100),
  RISK_PER_TRADE_USDT: z.coerce.number().positive().default(2),
  MAX_POSITION_NOTIONAL_USDT: z.coerce.number().positive().default(50),
  MIN_AI_CONFIDENCE: z.coerce.number().min(0).max(1).default(0.62),
  MIN_REWARD_RISK: z.coerce.number().positive().default(1.5),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_CHAT_ID: z.string().optional()
});

export const config = envSchema.parse(process.env);

export function okxKeysConfigured(): boolean {
  return Boolean(config.OKX_API_KEY && config.OKX_SECRET && config.OKX_PASSWORD);
}
