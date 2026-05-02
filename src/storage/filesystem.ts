import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";

export const DEFAULT_DB_PATH = join(homedir(), ".openclaw", "uncagd-memory", "memory.sqlite");

export function resolveDbPath(): string {
  return process.env.UNCAGD_MEMORY_DB?.trim() || process.env.CAG_MEMORY_DB?.trim() || DEFAULT_DB_PATH;
}

export function ensureParentDir(filePath: string): void {
  mkdirSync(dirname(filePath), { recursive: true });
}
