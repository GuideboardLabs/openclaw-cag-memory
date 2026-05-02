import { afterEach, describe, expect, test } from "vitest";
import { createTestStore } from "./helpers.js";

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length) {
    const cleanup = cleanups.pop();
    cleanup?.();
  }
});

describe("memory store", () => {
  test("candidate capture does not make memory retrievable", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    store.captureCandidate({
      projectId: "proj-a",
      statement: "Use TypeScript and SQLite for the MCP server",
      kind: "architecture",
      tags: ["typescript", "sqlite"]
    });

    const results = store.retrieve({
      projectId: "proj-a",
      query: "retrieval tool for sqlite",
      k: 5
    });

    expect(results).toHaveLength(0);
  });

  test("validated memory is retrievable", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const captured = store.captureCandidate({
      projectId: "proj-a",
      statement: "Use TypeScript and SQLite for the MCP server",
      kind: "architecture",
      tags: ["typescript", "sqlite"]
    });

    store.validateMemory({
      memoryId: captured.memory.id,
      validationSource: { type: "user", ref: "explicit approval" }
    });

    const results = store.retrieve({
      projectId: "proj-a",
      query: "sqlite mcp server architecture",
      k: 5
    });

    expect(results).toHaveLength(1);
    expect(results[0]?.id).toBe(captured.memory.id);
  });

  test("assistant_candidate cannot validate memory", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const captured = store.captureCandidate({
      projectId: "proj-a",
      statement: "Prefer strict linting for this repo",
      kind: "workflow"
    });

    expect(() =>
      store.validateMemory({
        memoryId: captured.memory.id,
        validationSource: { type: "assistant_candidate" as never }
      })
    ).toThrow(/assistant_candidate cannot validate memory/i);
  });

  test("deprecated memory is excluded", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const captured = store.captureCandidate({
      projectId: "proj-a",
      statement: "Use Jest for tests",
      kind: "testing",
      tags: ["jest"]
    });

    store.validateMemory({
      memoryId: captured.memory.id,
      validationSource: { type: "manual", ref: "approved" }
    });

    store.rejectMemory({
      memoryId: captured.memory.id,
      reason: "Obsolete test runner"
    });

    const results = store.retrieve({
      projectId: "proj-a",
      query: "test runner",
      k: 5
    });

    expect(results).toHaveLength(0);
  });

  test("secret-like strings are rejected", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    expect(() =>
      store.captureCandidate({
        projectId: "proj-a",
        statement: "Store token=sk-123456789012345678901234567890",
        kind: "security"
      })
    ).toThrow(/secret-like content/i);
  });
});
