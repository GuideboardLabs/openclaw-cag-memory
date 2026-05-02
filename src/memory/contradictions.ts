import type { Contradiction, MemoryRecord } from "./types.js";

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
  "or"
]);

const NEGATION_PATTERNS = [
  /\bdo not\b/i,
  /\bdon't\b/i,
  /\bnever\b/i,
  /\bavoid\b/i,
  /\bno\b/i,
  /\bmust not\b/i,
  /\bshould not\b/i
];

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function tokens(text: string): Set<string> {
  return new Set(
    normalize(text)
      .split(" ")
      .filter((t) => t.length > 2 && !STOPWORDS.has(t))
  );
}

function hasNegation(text: string): boolean {
  return NEGATION_PATTERNS.some((p) => p.test(text));
}

function useObjectPhrase(text: string): string | null {
  const m = text.match(/\b(?:use|prefer|adopt|choose)\s+([a-z0-9_\-\s]{2,40})/i);
  if (!m) {
    return null;
  }
  return normalize(m[1]);
}

function isConflict(a: string, b: string): boolean {
  const aNeg = hasNegation(a);
  const bNeg = hasNegation(b);

  const aObj = useObjectPhrase(a);
  const bObj = useObjectPhrase(b);
  if (aObj && bObj && aObj === bObj && aNeg !== bNeg) {
    return true;
  }

  const aTokens = tokens(a);
  const bTokens = tokens(b);
  let overlap = 0;
  for (const token of aTokens) {
    if (bTokens.has(token)) {
      overlap += 1;
    }
  }

  if (overlap >= 2 && aNeg !== bNeg) {
    return true;
  }

  return false;
}

export function detectContradictions(statement: string, validatedMemories: MemoryRecord[]): Contradiction[] {
  const conflicts: Contradiction[] = [];
  for (const memory of validatedMemories) {
    if (memory.status !== "validated") {
      continue;
    }
    if (isConflict(statement, memory.statement) || isConflict(memory.statement, statement)) {
      conflicts.push({
        memoryId: memory.id,
        reason: "Proposed statement appears to conflict with an existing validated decision",
        conflictingStatement: memory.statement
      });
    }
  }
  return conflicts;
}
