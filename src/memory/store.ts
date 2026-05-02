import { randomUUID } from "node:crypto";
import type {
  CaptureCandidateInput,
  CheckContradictionsInput,
  CompressionInput,
  Contradiction,
  MemoryRecord,
  MemoryScope,
  RejectInput,
  ResolveContradictionInput,
  RetrieveInput,
  RetrieveResultItem,
  ValidateMemoryInput
} from "./types.js";
import { scoreMemoryWithEmbedding } from "./ranker.js";
import { detectContradictions } from "./contradictions.js";
import { canPromote, validateMemoryStatement } from "./validation.js";
import { SqliteStorage } from "../storage/sqlite.js";
import { renderMemoryMarkdown } from "./markdown.js";
import { computeSparseEmbedding } from "./embeddings.js";
import { detectProjectManifest } from "./manifest.js";
import { verifyValidationSource } from "./validationAdapters.js";
import { parseMemoryMd, renderMemoryMd } from "./memoryMd.js";
import { compressMemoryStatements } from "./compression.js";

export class MemoryStore {
  constructor(private readonly storage: SqliteStorage = new SqliteStorage()) {}

  close(): void {
    this.storage.close();
  }

  captureCandidate(input: CaptureCandidateInput): { memory: MemoryRecord; conflicts: Contradiction[] } {
    const validated = validateMemoryStatement(input.statement);
    if (!validated.valid) {
      throw new Error(validated.reason);
    }

    const manifest = detectProjectManifest(input.repoPath);
    const now = new Date().toISOString();
    const tags = dedupe([...(input.tags ?? []), ...(manifest?.tags ?? [])]);

    const memory: MemoryRecord = {
      id: randomUUID(),
      projectId: input.projectId,
      repoPath: input.repoPath,
      sessionId: input.sessionId,
      scope: input.scope ?? {},
      kind: input.kind ?? manifest?.defaultKind ?? "other",
      statement: validated.statement,
      rationale: withManifestRationale(input.rationale, manifest),
      source: {
        type: "assistant_candidate",
        ref: input.sourceRef,
        capturedAt: now
      },
      status: "candidate",
      confidence: 0.5,
      embedding: computeSparseEmbedding(validated.statement),
      compressedFrom: [],
      supersedes: [],
      tags,
      createdAt: now,
      updatedAt: now
    };

    const conflicts = this.checkContradictions({
      projectId: input.projectId,
      statement: memory.statement,
      scope: input.scope
    });

    this.storage.insert(memory);

    return { memory, conflicts };
  }

  validateMemory(input: ValidateMemoryInput): { memory: MemoryRecord; conflictsResolved: string[] } {
    const memory = this.storage.getById(input.memoryId);
    if (!memory) {
      throw new Error(`Memory not found: ${input.memoryId}`);
    }

    if (memory.status !== "candidate") {
      throw new Error(`Only candidate memories can be validated. Current status: ${memory.status}`);
    }

    if (!canPromote(input.validationSource.type)) {
      throw new Error("assistant_candidate cannot validate memory");
    }

    const adapterResult = verifyValidationSource({
      type: input.validationSource.type,
      ref: input.validationSource.ref,
      repoPath: memory.repoPath
    });
    if (!adapterResult.ok) {
      throw new Error(adapterResult.reason ?? "Validation source failed checks");
    }

    const validatedMemories = this.storage
      .listByProjectAndStatus(memory.projectId, "validated")
      .filter((candidate) => candidate.id !== memory.id);

    const conflicts = detectContradictions(memory.statement, validatedMemories);
    const supersedes = dedupe(input.supersedes ?? []);

    if (conflicts.length > 0) {
      const missing = conflicts.filter((conflict) => !supersedes.includes(conflict.memoryId));
      if (missing.length > 0) {
        const ids = missing.map((m) => m.memoryId).join(", ");
        throw new Error(
          `Contradictions found (${ids}). Provide supersedes for conflicting memory IDs or reject conflicting memories first.`
        );
      }

      for (const supersededId of supersedes) {
        const previous = this.storage.getById(supersededId);
        if (!previous || previous.projectId !== memory.projectId) {
          continue;
        }
        previous.status = "deprecated";
        previous.updatedAt = new Date().toISOString();
        this.storage.update(previous);
      }
    }

    const now = new Date().toISOString();
    memory.status = "validated";
    memory.source = {
      type: input.validationSource.type,
      ref: adapterResult.evidence ?? input.validationSource.ref,
      capturedAt: now
    };
    memory.supersedes = supersedes;
    memory.confidence = Math.max(memory.confidence, 0.9);
    if (!memory.embedding) {
      memory.embedding = computeSparseEmbedding(memory.statement);
    }
    memory.updatedAt = now;

    this.storage.update(memory);

    return {
      memory,
      conflictsResolved: supersedes
    };
  }

  retrieve(input: RetrieveInput): RetrieveResultItem[] {
    const k = Math.max(1, Math.min(input.k ?? 5, 8));
    const useEmbeddings = Boolean(input.useEmbeddings);
    const validated = this.storage
      .listByProjectAndStatus(input.projectId, "validated")
      .filter((memory) => scopeCompatible(input.scope, memory.scope));

    const scored = validated.map((memory) => {
      const score = scoreMemoryWithEmbedding(memory, input.query, input.scope, useEmbeddings);
      return { memory, score };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return b.memory.updatedAt.localeCompare(a.memory.updatedAt);
    });

    const top = scored.slice(0, k);
    return top.map(({ memory, score }) => {
      const contradictionNotes = detectContradictions(
        memory.statement,
        validated.filter((candidate) => candidate.id !== memory.id)
      ).map((item) => `Potential conflict with ${item.memoryId}`);

      return {
        id: memory.id,
        statement: memory.statement,
        kind: memory.kind,
        tags: memory.tags,
        sourceRef: memory.source.ref,
        sourceType: memory.source.type,
        updatedAt: memory.updatedAt,
        score,
        contradictionNotes
      };
    });
  }

  listCandidates(projectId: string, scope?: MemoryScope): MemoryRecord[] {
    return this.storage
      .listByProjectAndStatus(projectId, "candidate")
      .filter((memory) => scopeCompatible(scope, memory.scope));
  }

  listProjectMemories(projectId: string): MemoryRecord[] {
    return this.storage.listByProject(projectId);
  }

  rejectMemory(input: RejectInput): MemoryRecord {
    const memory = this.storage.getById(input.memoryId);
    if (!memory) {
      throw new Error(`Memory not found: ${input.memoryId}`);
    }

    memory.status = memory.status === "candidate" ? "rejected" : "deprecated";
    memory.rationale = appendReason(memory.rationale, input.reason);
    memory.updatedAt = new Date().toISOString();
    this.storage.update(memory);
    return memory;
  }

  checkContradictions(input: CheckContradictionsInput): Contradiction[] {
    const validated = this.storage
      .listByProjectAndStatus(input.projectId, "validated")
      .filter((memory) => scopeCompatible(input.scope, memory.scope));
    return detectContradictions(input.statement, validated);
  }

  resolveContradiction(input: ResolveContradictionInput): { strategy: string; affectedIds: string[]; candidateId?: string } {
    const conflicts = this.checkContradictions({
      projectId: input.projectId,
      statement: input.proposedStatement,
      scope: input.scope
    });

    const targetIds = dedupe(input.conflictIds ?? conflicts.map((c) => c.memoryId));

    if (input.strategy === "keep_existing") {
      return { strategy: input.strategy, affectedIds: targetIds };
    }

    if (input.strategy === "supersede_existing") {
      const out: string[] = [];
      for (const id of targetIds) {
        const existing = this.storage.getById(id);
        if (!existing || existing.projectId !== input.projectId) {
          continue;
        }
        existing.status = "deprecated";
        existing.updatedAt = new Date().toISOString();
        existing.rationale = appendReason(existing.rationale, "Superseded via contradiction resolution workflow");
        this.storage.update(existing);
        out.push(id);
      }

      const captured = this.captureCandidate({
        projectId: input.projectId,
        statement: input.proposedStatement,
        kind: input.kind,
        rationale: input.rationale,
        tags: input.tags,
        scope: input.scope
      });

      return {
        strategy: input.strategy,
        affectedIds: out,
        candidateId: captured.memory.id
      };
    }

    const captured = this.captureCandidate({
      projectId: input.projectId,
      statement: input.proposedStatement,
      kind: input.kind,
      rationale: input.rationale,
      tags: input.tags,
      scope: input.scope
    });

    return {
      strategy: input.strategy,
      affectedIds: targetIds,
      candidateId: captured.memory.id
    };
  }

  compressMemory(input: CompressionInput): { compressedMemoryId: string; sourceIds: string[] } {
    const olderThanDays = Math.max(0, input.olderThanDays ?? 14);
    const maxItems = Math.max(2, Math.min(input.maxItems ?? 10, 30));
    const cutoff = Date.now() - olderThanDays * 24 * 60 * 60 * 1000;

    const candidates = this.storage
      .listByProjectAndStatus(input.projectId, "validated")
      .filter((memory) => scopeCompatible(input.scope, memory.scope))
      .filter((memory) => new Date(memory.updatedAt).getTime() <= cutoff)
      .slice(0, maxItems);

    if (candidates.length < 2) {
      throw new Error("Not enough old validated memories to compress");
    }

    const compressed = compressMemoryStatements(candidates);

    const now = new Date().toISOString();
    const record: MemoryRecord = {
      id: randomUUID(),
      projectId: input.projectId,
      repoPath: candidates[0].repoPath,
      sessionId: undefined,
      scope: input.scope ?? {},
      kind: "workflow",
      statement: compressed.statement,
      rationale: compressed.rationale,
      source: {
        type: "manual",
        ref: "compression",
        capturedAt: now
      },
      status: "validated",
      confidence: 0.8,
      embedding: computeSparseEmbedding(compressed.statement),
      compressedFrom: candidates.map((m) => m.id),
      supersedes: [],
      tags: compressed.tags,
      createdAt: now,
      updatedAt: now
    };
    this.storage.insert(record);

    for (const memory of candidates) {
      memory.status = "deprecated";
      memory.updatedAt = now;
      memory.rationale = appendReason(memory.rationale, `Compressed into ${record.id}`);
      this.storage.update(memory);
    }

    return {
      compressedMemoryId: record.id,
      sourceIds: record.compressedFrom
    };
  }

  exportMemory(projectId: string, format: "json" | "markdown" | "memory_md"): {
    format: "json" | "markdown" | "memory_md";
    content: string;
  } {
    const memories = this.storage.listByProject(projectId);
    if (format === "json") {
      return {
        format,
        content: JSON.stringify(memories, null, 2)
      };
    }
    if (format === "memory_md") {
      return {
        format,
        content: renderMemoryMd(projectId, memories)
      };
    }
    return {
      format,
      content: renderMemoryMarkdown(projectId, memories)
    };
  }

  importFromJson(projectId: string, json: string): { imported: number } {
    return this.importRecords(projectId, JSON.parse(json));
  }

  importFromMemoryMd(projectId: string, markdown: string): { imported: number } {
    return this.importRecords(projectId, parseMemoryMd(markdown));
  }

  private importRecords(projectId: string, payload: unknown): { imported: number } {
    if (!Array.isArray(payload)) {
      throw new Error("Import payload must be an array");
    }

    let imported = 0;
    for (const item of payload) {
      const record = item as Partial<MemoryRecord>;
      if (!record.statement || !record.kind) {
        continue;
      }
      const validated = validateMemoryStatement(record.statement);
      if (!validated.valid) {
        continue;
      }
      const now = new Date().toISOString();
      const memory: MemoryRecord = {
        id: record.id ?? randomUUID(),
        projectId,
        repoPath: record.repoPath,
        sessionId: record.sessionId,
        scope: record.scope ?? {},
        kind: record.kind,
        statement: validated.statement,
        rationale: record.rationale,
        source: record.source ?? {
          type: "manual",
          ref: "import",
          capturedAt: now
        },
        status: record.status ?? "candidate",
        confidence: typeof record.confidence === "number" ? record.confidence : 0.5,
        embedding: Array.isArray(record.embedding)
          ? record.embedding
          : computeSparseEmbedding(validated.statement),
        compressedFrom: Array.isArray(record.compressedFrom) ? record.compressedFrom : [],
        supersedes: Array.isArray(record.supersedes) ? record.supersedes : [],
        tags: Array.isArray(record.tags) ? dedupe(record.tags) : [],
        createdAt: record.createdAt ?? now,
        updatedAt: record.updatedAt ?? now
      };

      const existing = this.storage.getById(memory.id);
      if (existing) {
        this.storage.update(memory);
      } else {
        this.storage.insert(memory);
      }
      imported += 1;
    }

    return { imported };
  }
}

function dedupe(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function scopeCompatible(queryScope: MemoryScope | undefined, memoryScope: MemoryScope): boolean {
  if (!queryScope) {
    return true;
  }

  const keys: (keyof MemoryScope)[] = ["workspace", "repo", "branch", "agent", "channel"];
  for (const key of keys) {
    if (!queryScope[key]) {
      continue;
    }
    if (!memoryScope[key]) {
      return false;
    }
    if (String(queryScope[key]).toLowerCase() !== String(memoryScope[key]).toLowerCase()) {
      return false;
    }
  }

  return true;
}

function appendReason(existing: string | undefined, reason: string): string {
  const cleaned = reason.trim();
  if (!cleaned) {
    return existing ?? "";
  }

  if (!existing || !existing.trim()) {
    return `Status update reason: ${cleaned}`;
  }

  return `${existing}\nStatus update reason: ${cleaned}`;
}

function withManifestRationale(base: string | undefined, manifest: ReturnType<typeof detectProjectManifest>): string | undefined {
  const baseClean = base?.trim();
  if (!manifest) {
    return baseClean || undefined;
  }
  const manifestNote = `Manifest context: ${manifest.evidence.join(", ")}${manifest.manager ? `; manager=${manifest.manager}` : ""}${manifest.language ? `; language=${manifest.language}` : ""}`;
  return baseClean ? `${baseClean}\n${manifestNote}` : manifestNote;
}
