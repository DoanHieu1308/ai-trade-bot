import { Telegraf } from "telegraf";
import { config } from "../config.js";
import { SignalPayload } from "../types.js";

const bot = config.TELEGRAM_BOT_TOKEN ? new Telegraf(config.TELEGRAM_BOT_TOKEN) : null;

export async function notifyTelegram(text: string): Promise<void> {
  if (!bot || !config.TELEGRAM_CHAT_ID) {
    return;
  }
  await bot.telegram.sendMessage(config.TELEGRAM_CHAT_ID, text, { parse_mode: "HTML" });
}

export function formatSignalMessage(signal: SignalPayload, confidence: number, mode: string): string {
  const signals = signal.signals?.length ? signal.signals.join(", ") : signal.reason ?? "-";
  return [
    `<b>${signal.symbol} ${signal.timeframe} ${signal.side.toUpperCase()}</b>`,
    `Mode: <code>${mode}</code>`,
    `Entry: <code>${signal.entry}</code>`,
    `SL: <code>${signal.sl}</code>`,
    `TP1: <code>${signal.tp1}</code>`,
    `TP2: <code>${signal.tp2}</code>`,
    `Score: <code>${signal.score ?? "-"}</code>`,
    `AI confidence: <code>${Math.round(confidence * 100)}%</code>`,
    `Reason: <code>${signals}</code>`
  ].join("\n");
}
