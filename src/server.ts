import express from "express";
import { z } from "zod";
import { config } from "./config.js";
import { logger } from "./logger.js";
import { evaluateModel } from "./ml/predictor.js";
import { placeOkxDemoOrder } from "./services/okx.js";
import { writeJournal } from "./services/journal.js";
import { evaluateRisk } from "./services/risk.js";
import { formatSignalMessage, notifyTelegram } from "./services/telegram.js";
import { SignalPayload } from "./types.js";

const signalSchema = z.object({
  secret: z.string().optional(),
  source: z.enum(["tradingview", "engine", "manual"]).default("tradingview"),
  symbol: z.string().min(1),
  timeframe: z.string().min(1),
  side: z.enum(["long", "short"]),
  entry: z.coerce.number().positive(),
  sl: z.coerce.number().positive(),
  tp1: z.coerce.number().positive(),
  tp2: z.coerce.number().positive(),
  score: z.coerce.number().optional(),
  confidence: z.coerce.number().min(0).max(1).optional(),
  reason: z.string().optional(),
  signals: z.array(z.string()).optional(),
  timestamp: z.coerce.number().optional()
});

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, mode: config.TRADE_MODE, at: new Date().toISOString() });
});

app.post("/webhook/tradingview", async (req, res) => {
  try {
    const signal: SignalPayload = signalSchema.parse(req.body);
    if (signal.secret !== config.WEBHOOK_SECRET) {
      res.status(401).json({ ok: false, error: "Invalid secret" });
      return;
    }

    await writeJournal({ type: "signal", payload: signal });
    const model = evaluateModel(signal);
    const risk = evaluateRisk(signal);
    const accepted = model.accept && risk.accept;

    await writeJournal({ type: "decision", payload: { accepted, model, risk, signal } });
    await notifyTelegram(formatSignalMessage(signal, model.confidence, config.TRADE_MODE));

    if (!accepted) {
      logger.info("Signal rejected", { model, risk, signal });
      res.json({ ok: true, accepted: false, model, risk });
      return;
    }

    if (config.TRADE_MODE === "observe") {
      logger.info("Signal accepted in observe mode", { model, risk, signal });
      res.json({ ok: true, accepted: true, traded: false, model, risk });
      return;
    }

    const order = await placeOkxDemoOrder(signal, risk.quantity ?? 0);
    await writeJournal({ type: "order", payload: { signal, risk, order } });
    await notifyTelegram(`Order sent: <code>${signal.symbol}</code> <code>${signal.side}</code> qty <code>${risk.quantity}</code>`);
    res.json({ ok: true, accepted: true, traded: true, order });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error("Webhook error", { message });
    await writeJournal({ type: "error", payload: { message, body: req.body } }).catch(() => undefined);
    res.status(400).json({ ok: false, error: message });
  }
});

app.listen(config.PORT, () => {
  logger.info(`AI trade bot listening on http://localhost:${config.PORT}`, {
    mode: config.TRADE_MODE,
    okxDemo: config.OKX_DEMO
  });
});
