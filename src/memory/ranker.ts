import type { MemoryKind, MemoryRecord, MemoryScope } from "./types.js";
import { computeSparseEmbedding, cosineSimilarity } from "./embeddings.js";

const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "the",
  "to",
  "of",
  "for",
  "in",
  "on",
  "with",
  "is",
  "are",
  "be",
  "by",
  "that",
  "this",
  "we",
  "it",
  "as",
  "or",
  "from"
]);

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s_-]/g, " ").replace(/\s+/g, " ").trim();
}

function tokenize(text: string): Set<string> {
  return new Set(
    normalize(text)
      .split(" ")
      .filter((token) => token.length > 2 && !STOPWORDS.has(token))
  );
}

function overlapCount(a: Set<string>, b: Set<string>): number {
  let count = 0;
  for (const token of a) {
    if (b.has(token)) {
      count += 1;
    }
  }
  return count;
}

function computeScopeMatch(scope: MemoryScope | undefined, memoryScope: MemoryScope): number {
  if (!scope) {
    return 0;
  }

  const keys: (keyof MemoryScope)[] = ["workspace", "repo", "branch", "agent", "channel"];
  let compared = 0;
  let matched = 0;

  for (const key of keys) {
    const queryVal = scope[key];
    if (!queryVal) {
      continue;
    }
    compared += 1;
    if (memoryScope[key] && normalize(String(memoryScope[key])) === normalize(String(queryVal))) {
      matched += 1;
    }
  }

  if (compared === 0) {
    return 0;
  }

  return matched / compared;
}

function computeKindMatch(queryTokens: Set<string>, kind: MemoryKind): number {
  if (queryTokens.has(kind)) {
    return 1;
  }
  const kindAliases: Record<MemoryKind, string[]> = {
    architecture: ["design", "architecture", "structure"],
    naming: ["naming", "name", "convention"],
    behavior: ["behavior", "runtime", "logic"],
    constraint: ["constraint", "limit", "rule"],
    dependency: ["dependency", "package", "library"],
    workflow: ["workflow", "process", "steps"],
    security: ["security", "secret", "auth"],
    testing: ["test", "testing", "coverage"],
    deployment: ["deploy", "deployment", "release"],
    other: []
  };

  for (const alias of kindAliases[kind]) {
    if (queryTokens.has(alias)) {
      return 1;
    }
  }

  return 0;
}

function computeRecencyBoost(updatedAt: string): number {
  const updated = new Date(updatedAt).getTime();
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const ageDays = Math.max(0, (now - updated) / dayMs);
  return Math.max(0, 1 - ageDays / 180);
}

export function scoreMemory(memory: MemoryRecord, query: string, scope?: MemoryScope): number {
  const queryTokens = tokenize(query);
  const tagTokens = new Set(memory.tags.map((tag) => normalize(tag)));
  const memoryTokens = tokenize(`${memory.statement} ${memory.rationale ?? ""}`);

  const exactTagMatches = overlapCount(queryTokens, tagTokens);
  const scopeMatch = computeScopeMatch(scope, memory.scope);
  const kindMatch = computeKindMatch(queryTokens, memory.kind);
  const keywordOverlap = overlapCount(queryTokens, memoryTokens);
  const recencyBoost = computeRecencyBoost(memory.updatedAt);
  const deprecatedPenalty = memory.status === "deprecated" ? 1 : 0;

  return (
    4.0 * exactTagMatches +
    3.0 * scopeMatch +
    2.0 * kindMatch +
    1.5 * keywordOverlap +
    1.0 * recencyBoost -
    5.0 * deprecatedPenalty
  );
}

export function scoreMemoryWithEmbedding(
  memory: MemoryRecord,
  query: string,
  scope: MemoryScope | undefined,
  useEmbeddings: boolean
): number {
  const base = scoreMemory(memory, query, scope);
  if (!useEmbeddings || !memory.embedding || memory.embedding.length === 0) {
    return base;
  }
  const queryEmbedding = computeSparseEmbedding(query, memory.embedding.length);
  const similarity = cosineSimilarity(queryEmbedding, memory.embedding);
  return base + 2.0 * Math.max(0, similarity);
}
