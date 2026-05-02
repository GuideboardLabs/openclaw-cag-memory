import { afterEach, describe, expect, test } from "vitest";
import { createTestStore } from "./helpers.js";

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()?.();
  }
});

describe("contradictions", () => {
  test("checker detects simple conflicts", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const base = store.captureCandidate({
      projectId: "proj-e",
      statement: "Use TypeScript and SQLite for the MCP server",
      kind: "architecture"
    });
    store.validateMemory({
      memoryId: base.memory.id,
      validationSource: { type: "user" }
    });

    const conflicts = store.checkContradictions({
      projectId: "proj-e",
      statement: "Do not use SQLite for the MCP server"
    });

    expect(conflicts.length).toBeGreaterThan(0);
    expect(conflicts[0]?.memoryId).toBe(base.memory.id);
  });
});
