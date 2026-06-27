import ccxt from "ccxt";
import { config, okxKeysConfigured } from "../config.js";
import { SignalPayload } from "../types.js";

export function createOkxClient() {
  const client = new ccxt.okx({
    apiKey: config.OKX_API_KEY,
    secret: config.OKX_SECRET,
    password: config.OKX_PASSWORD,
    enableRateLimit: true,
    options: {
      defaultType: "swap"
    }
  });

  if (config.OKX_DEMO) {
    client.setSandboxMode(true);
    client.headers = {
      ...client.headers,
      "x-simulated-trading": "1"
    };
  }

  return client;
}

export async function placeOkxDemoOrder(signal: SignalPayload, quantity: number): Promise<unknown> {
  if (!okxKeysConfigured()) {
    throw new Error("OKX API keys are not configured");
  }

  const client = createOkxClient();
  await client.loadMarkets();
  const side = signal.side === "long" ? "buy" : "sell";

  return client.createOrder(signal.symbol, "market", side, quantity, undefined, {
    tdMode: "cross",
    reduceOnly: false
  });
}
