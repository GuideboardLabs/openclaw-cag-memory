import type { MemoryRecord } from "./types.js";

function esc(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/\n/g, " ").trim();
}

export function renderMemoryMd(projectId: string, memories: MemoryRecord[]): string {
  const lines: string[] = [];
  lines.push(`# unCAGd MEMORY.md - ${projectId}`);
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push("");
  lines.push("## Decisions");
  lines.push("");
  lines.push("| ID | Status | Kind | Statement | Source | Tags |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const m of memories) {
    const source = `${m.source.type}${m.source.ref ? ` (${m.source.ref})` : ""}`;
    lines.push(`| ${m.id} | ${m.status} | ${m.kind} | ${esc(m.statement)} | ${esc(source)} | ${esc(m.tags.join(", "))} |`);
  }
  lines.push("");
  lines.push("## JSON");
  lines.push("");
  lines.push("```json");
  lines.push(JSON.stringify(memories, null, 2));
  lines.push("```");
  lines.push("");
  return lines.join("\n");
}

export function parseMemoryMd(content: string): MemoryRecord[] {
  const start = content.indexOf("```json");
  if (start === -1) {
    return [];
  }
  const end = content.indexOf("```", start + 7);
  if (end === -1) {
    return [];
  }
  const json = content.slice(start + 7, end).trim();
  if (!json) {
    return [];
  }
  const parsed = JSON.parse(json);
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed as MemoryRecord[];
}
