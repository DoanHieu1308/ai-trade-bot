import { config } from "../config.js";
import { RiskDecision, SignalPayload } from "../types.js";

export function evaluateRisk(signal: SignalPayload): RiskDecision {
  const riskPerUnit = signal.side === "long" ? signal.entry - signal.sl : signal.sl - signal.entry;
  const rewardPerUnit = signal.side === "long" ? signal.tp2 - signal.entry : signal.entry - signal.tp2;

  if (!Number.isFinite(riskPerUnit) || riskPerUnit <= 0) {
    return { accept: false, reason: "SL is invalid for the signal side" };
  }

  if (!Number.isFinite(rewardPerUnit) || rewardPerUnit <= 0) {
    return { accept: false, reason: "TP2 is invalid for the signal side" };
  }

  const rewardRisk = rewardPerUnit / riskPerUnit;
  if (rewardRisk < config.MIN_REWARD_RISK) {
    return { accept: false, reason: `RR ${rewardRisk.toFixed(2)} is below minimum ${config.MIN_REWARD_RISK}`, rewardRisk };
  }

  const quantityByRisk = config.RISK_PER_TRADE_USDT / riskPerUnit;
  const quantityByNotional = config.MAX_POSITION_NOTIONAL_USDT / signal.entry;
  const quantity = Math.min(quantityByRisk, quantityByNotional);
  const notional = quantity * signal.entry;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { accept: false, reason: "Calculated quantity is invalid", rewardRisk };
  }

  return {
    accept: true,
    reason: "Risk accepted",
    quantity,
    notional,
    rewardRisk
  };
}
