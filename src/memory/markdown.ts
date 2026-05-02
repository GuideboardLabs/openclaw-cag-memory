import type { MemoryRecord } from "./types.js";

function escapeMd(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ").trim();
}

export function renderMemoryMarkdown(projectId: string, memories: MemoryRecord[]): string {
  const header = `# unCAGd Memory Export: ${projectId}\n\n`;
  const summary = `Generated: ${new Date().toISOString()}\n\nTotal records: ${memories.length}\n\n`;
  const tableHeader =
    "| ID | Status | Kind | Statement | Source | Updated | Tags |\n| --- | --- | --- | --- | --- | --- | --- |\n";

  const rows = memories
    .map((memory) => {
      const source = `${memory.source.type}${memory.source.ref ? ` (${memory.source.ref})` : ""}`;
      return `| ${escapeMd(memory.id)} | ${memory.status} | ${memory.kind} | ${escapeMd(memory.statement)} | ${escapeMd(source)} | ${memory.updatedAt} | ${escapeMd(memory.tags.join(", "))} |`;
    })
    .join("\n");

  const details = memories
    .map((memory) => {
      const supersedes = memory.supersedes.length ? memory.supersedes.join(", ") : "none";
      return [
        `## ${memory.id}`,
        `- Statement: ${memory.statement}`,
        `- Rationale: ${memory.rationale ?? "(none)"}`,
        `- Status: ${memory.status}`,
        `- Kind: ${memory.kind}`,
        `- Source: ${memory.source.type}${memory.source.ref ? ` (${memory.source.ref})` : ""}`,
        `- Scope: ${JSON.stringify(memory.scope)}`,
        `- Supersedes: ${supersedes}`,
        `- Compressed From: ${memory.compressedFrom.length ? memory.compressedFrom.join(", ") : "none"}`,
        `- Confidence: ${memory.confidence}`,
        `- Created: ${memory.createdAt}`,
        `- Updated: ${memory.updatedAt}`
      ].join("\n");
    })
    .join("\n\n");

  return `${header}${summary}${tableHeader}${rows}\n\n${details}\n`;
}
