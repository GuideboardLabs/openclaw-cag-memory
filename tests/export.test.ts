import { afterEach, describe, expect, test } from "vitest";
import { createTestStore } from "./helpers.js";

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()?.();
  }
});

describe("export", () => {
  test("export returns valid JSON", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const captured = store.captureCandidate({
      projectId: "proj-f",
      statement: "Use deterministic scoring in retrieval",
      kind: "behavior"
    });
    store.validateMemory({
      memoryId: captured.memory.id,
      validationSource: { type: "manual", ref: "reviewed" }
    });

    const exported = store.exportMemory("proj-f", "json");
    const parsed = JSON.parse(exported.content) as Array<{ id: string }>;

    expect(exported.format).toBe("json");
    expect(parsed.length).toBe(1);
    expect(parsed[0]?.id).toBe(captured.memory.id);
  });

  test("markdown export includes provenance", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const captured = store.captureCandidate({
      projectId: "proj-g",
      statement: "Use TypeScript for MCP server code",
      kind: "architecture"
    });
    store.validateMemory({
      memoryId: captured.memory.id,
      validationSource: { type: "manual", ref: "abc123" }
    });

    const exported = store.exportMemory("proj-g", "markdown");

    expect(exported.format).toBe("markdown");
    expect(exported.content).toContain("manual (abc123)");
    expect(exported.content).toContain(captured.memory.id);
  });

  test("json import loads records into target project", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const payload = JSON.stringify([
      {
        kind: "workflow",
        statement: "Use review checklist before merges",
        status: "validated",
        source: { type: "manual", ref: "import", capturedAt: "2026-05-02T00:00:00.000Z" }
      }
    ]);

    const result = store.importFromJson("proj-import", payload);
    expect(result.imported).toBe(1);

    const exported = store.exportMemory("proj-import", "json");
    const parsed = JSON.parse(exported.content) as Array<{ statement: string }>;
    expect(parsed[0]?.statement).toContain("review checklist");
  });
});
