import { afterEach, describe, expect, test } from "vitest";
import { createTestStore } from "./helpers.js";

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()?.();
  }
});

describe("validation gating", () => {
  test("contradicting memory requires supersedes during validation", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const first = store.captureCandidate({
      projectId: "proj-d",
      statement: "Use SQLite for persistence",
      kind: "architecture"
    });
    store.validateMemory({
      memoryId: first.memory.id,
      validationSource: { type: "user", ref: "yes" }
    });

    const second = store.captureCandidate({
      projectId: "proj-d",
      statement: "Do not use SQLite for persistence",
      kind: "architecture"
    });

    expect(() =>
      store.validateMemory({
        memoryId: second.memory.id,
        validationSource: { type: "manual", ref: "decision update" }
      })
    ).toThrow(/Contradictions found/i);

    const success = store.validateMemory({
      memoryId: second.memory.id,
      validationSource: { type: "manual", ref: "decision update" },
      supersedes: [first.memory.id]
    });

    expect(success.memory.status).toBe("validated");

    const all = store.listProjectMemories("proj-d");
    const deprecated = all.find((m) => m.id === first.memory.id);
    expect(deprecated?.status).toBe("deprecated");
  });
});
