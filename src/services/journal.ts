import { randomUUID } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { TradeJournalEvent } from "../types.js";

const journalDir = path.resolve("data", "journal");

export async function writeJournal(event: Omit<TradeJournalEvent, "id" | "createdAt">): Promise<TradeJournalEvent> {
  await mkdir(journalDir, { recursive: true });
  const fullEvent: TradeJournalEvent = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    ...event
  };
  const day = fullEvent.createdAt.slice(0, 10);
  await appendFile(path.join(journalDir, `${day}.jsonl`), `${JSON.stringify(fullEvent)}\n`, "utf8");
  return fullEvent;
}
