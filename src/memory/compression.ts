import type { MemoryRecord } from "./types.js";

export function compressMemoryStatements(memories: MemoryRecord[]): {
  statement: string;
  rationale: string;
  tags: string[];
} {
  const byKind = new Map<string, MemoryRecord[]>();
  for (const m of memories) {
    const list = byKind.get(m.kind) ?? [];
    list.push(m);
    byKind.set(m.kind, list);
  }

  const lines: string[] = [];
  const rationaleBits: string[] = [];
  const tags = new Set<string>();

  for (const [kind, items] of byKind) {
    const uniqueStatements = [...new Set(items.map((x) => x.statement.trim()))].slice(0, 4);
    lines.push(`${kind}: ${uniqueStatements.join("; ")}`);
    rationaleBits.push(`${kind} grouped from ${items.length} validated memories`);
    for (const item of items) {
      for (const tag of item.tags) {
        tags.add(tag);
      }
    }
  }

  return {
    statement: lines.join(" | "),
    rationale: rationaleBits.join("; "),
    tags: [...tags].slice(0, 20)
  };
}
