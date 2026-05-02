import { afterEach, describe, expect, test } from "vitest";
import { createTestStore } from "./helpers.js";

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()?.();
  }
});

describe("retrieval ranking", () => {
  test("scope match outranks unrelated memory", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const scoped = store.captureCandidate({
      projectId: "proj-b",
      statement: "Use SQLite for local decision storage",
      kind: "architecture",
      scope: { repo: "repo-a", branch: "main" },
      tags: ["sqlite", "storage"]
    });
    store.validateMemory({ memoryId: scoped.memory.id, validationSource: { type: "user" } });

    const unscoped = store.captureCandidate({
      projectId: "proj-b",
      statement: "Use in-memory cache for ephemeral analytics",
      kind: "behavior",
      scope: { repo: "repo-z", branch: "dev" },
      tags: ["cache"]
    });
    store.validateMemory({ memoryId: unscoped.memory.id, validationSource: { type: "user" } });

    const results = store.retrieve({
      projectId: "proj-b",
      query: "sqlite storage",
      scope: { repo: "repo-a", branch: "main" },
      k: 5
    });

    expect(results[0]?.id).toBe(scoped.memory.id);
  });

  test("tag match improves ranking", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const tagged = store.captureCandidate({
      projectId: "proj-c",
      statement: "Prefer Vitest for this package",
      kind: "testing",
      tags: ["vitest", "testing"]
    });
    store.validateMemory({ memoryId: tagged.memory.id, validationSource: { type: "manual" } });

    const untagged = store.captureCandidate({
      projectId: "proj-c",
      statement: "Prefer a test framework for this package",
      kind: "testing",
      tags: ["framework"]
    });
    store.validateMemory({ memoryId: untagged.memory.id, validationSource: { type: "manual" } });

    const results = store.retrieve({
      projectId: "proj-c",
      query: "vitest testing",
      k: 5
    });

    expect(results[0]?.id).toBe(tagged.memory.id);
    expect((results[0]?.score ?? 0)).toBeGreaterThan(results[1]?.score ?? 0);
  });
});
