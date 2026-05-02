import { afterEach, describe, expect, test } from "vitest";
import { createTempRepo, createTestStore } from "./helpers.js";

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()?.();
  }
});

describe("roadmap v1", () => {
  test("manifest auto-detection appends tags on capture", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const repo = createTempRepo({
      "package.json": JSON.stringify({ name: "demo", version: "1.0.0" }, null, 2)
    });
    cleanups.push(repo.cleanup);

    const captured = store.captureCandidate({
      projectId: "proj-manifest",
      statement: "Use npm scripts for automation",
      kind: "workflow",
      repoPath: repo.path,
      tags: ["automation"]
    });

    expect(captured.memory.tags).toContain("automation");
    expect(captured.memory.tags).toContain("node");
    expect(captured.memory.tags).toContain("npm");
  });

  test("memory_md export/import round-trip works", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const captured = store.captureCandidate({
      projectId: "proj-md",
      statement: "Prefer deterministic memory scoring",
      kind: "behavior"
    });
    store.validateMemory({ memoryId: captured.memory.id, validationSource: { type: "manual" } });

    const exported = store.exportMemory("proj-md", "memory_md");
    const imported = store.importFromMemoryMd("proj-md-copy", exported.content);

    expect(imported.imported).toBeGreaterThan(0);
    expect(store.listProjectMemories("proj-md-copy").length).toBeGreaterThan(0);
  });

  test("compression creates summary and deprecates old memories", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const a = store.captureCandidate({
      projectId: "proj-compress",
      statement: "Use TypeScript",
      kind: "architecture"
    });
    const b = store.captureCandidate({
      projectId: "proj-compress",
      statement: "Use SQLite",
      kind: "architecture"
    });

    store.validateMemory({ memoryId: a.memory.id, validationSource: { type: "manual" } });
    store.validateMemory({ memoryId: b.memory.id, validationSource: { type: "manual" } });

    const result = store.compressMemory({
      projectId: "proj-compress",
      olderThanDays: 0,
      maxItems: 10
    });

    expect(result.sourceIds.length).toBeGreaterThanOrEqual(2);
    const all = store.listProjectMemories("proj-compress");
    const summary = all.find((m) => m.id === result.compressedMemoryId);
    expect(summary?.status).toBe("validated");
    expect(summary?.compressedFrom.length).toBeGreaterThanOrEqual(2);
  });

  test("resolve contradiction can create candidate", () => {
    const { store, cleanup } = createTestStore();
    cleanups.push(cleanup);

    const base = store.captureCandidate({
      projectId: "proj-resolve",
      statement: "Use SQLite for persistence",
      kind: "architecture"
    });
    store.validateMemory({ memoryId: base.memory.id, validationSource: { type: "manual" } });

    const resolved = store.resolveContradiction({
      projectId: "proj-resolve",
      proposedStatement: "Do not use SQLite for persistence",
      kind: "architecture",
      strategy: "create_candidate"
    });

    expect(resolved.candidateId).toBeTruthy();
    const candidates = store.listCandidates("proj-resolve");
    expect(candidates.some((m) => m.id === resolved.candidateId)).toBe(true);
  });
});
