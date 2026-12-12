/**
 * Local Atomic JSON Checkpoint Persistence (Dev / Single-Host PoC)
 * Note: Container filesystems are ephemeral; use Cloud SQL / Firestore for durable production storage.
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DEFAULT_DATA_DIR =
  process.env.VERCEL || process.env.NOW_REGION || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join(os.tmpdir(), "crew-credits-data")
    : path.resolve(process.cwd(), ".data");
const DEFAULT_CHECKPOINT_FILE = path.join(DEFAULT_DATA_DIR, "checkpoint.json");

export function saveCheckpoint(
  snapshot: Record<string, unknown>,
  targetFile = DEFAULT_CHECKPOINT_FILE
): string {
  const resolvedBase = path.resolve(DEFAULT_DATA_DIR);
  const resolvedTarget = path.resolve(targetFile);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error("Checkpoint path must remain inside .data directory");
  }
  fs.mkdirSync(resolvedBase, { recursive: true });
  const tmpFile = `${resolvedTarget}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(snapshot, null, 2), "utf-8");
  fs.renameSync(tmpFile, resolvedTarget);
  return resolvedTarget;
}

export function loadCheckpoint(
  targetFile = DEFAULT_CHECKPOINT_FILE
): Record<string, unknown> | null {
  const resolvedBase = path.resolve(DEFAULT_DATA_DIR);
  const resolvedTarget = path.resolve(targetFile);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error("Checkpoint path must remain inside .data directory");
  }
  if (!fs.existsSync(resolvedTarget)) {
    return null;
  }
  const raw = fs.readFileSync(resolvedTarget, "utf-8");
  return JSON.parse(raw) as Record<string, unknown>;
}
