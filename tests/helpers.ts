import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { SqliteStorage } from "../src/storage/sqlite.js";
import { MemoryStore } from "../src/memory/store.js";

export function createTestStore(): { store: MemoryStore; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "openclaw-cag-memory-test-"));
  const dbPath = join(dir, "memory.sqlite");
  const storage = new SqliteStorage(dbPath);
  const store = new MemoryStore(storage);

  return {
    store,
    cleanup: () => {
      try {
        store.close();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  };
}

export function createTempRepo(files: Record<string, string>): { path: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "openclaw-cag-memory-repo-"));
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content, "utf8");
  }
  return {
    path: dir,
    cleanup: () => rmSync(dir, { recursive: true, force: true })
  };
}
