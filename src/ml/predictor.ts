import { config } from "../config.js";
import { ModelDecision, SignalPayload } from "../types.js";

export function evaluateModel(signal: SignalPayload): ModelDecision {
  const score = signal.score ?? 0;
  const suppliedConfidence = signal.confidence;

  // Baseline filter: deterministic and explainable until a trained model is added.
  const scoreConfidence = Math.max(0.35, Math.min(0.82, 0.38 + score * 0.07));
  const confidence = suppliedConfidence ?? scoreConfidence;

  if (confidence < config.MIN_AI_CONFIDENCE) {
    return {
      accept: false,
      confidence,
      reason: `Confidence ${confidence.toFixed(2)} is below minimum ${config.MIN_AI_CONFIDENCE}`
    };
  }

  return {
    accept: true,
    confidence,
    reason: "Baseline ML filter accepted the setup"
  };
}
