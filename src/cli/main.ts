#!/usr/bin/env node

import { Command } from "commander";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { startMcpServer } from "../mcp/server.js";
import { MemoryStore } from "../memory/store.js";
import type { MemoryKind } from "../memory/types.js";

const program = new Command();

program
  .name("uncagd")
  .description("unCAGd: validated decision memory for OpenClaw tools and skills")
  .version("1.0.0");

program
  .command("start")
  .description("Start MCP server over stdio")
  .action(async () => {
    await startMcpServer();
  });

const mcp = program.command("mcp").description("MCP server commands");

mcp
  .command("serve")
  .description("Start MCP server over stdio (alias of `start`)")
  .action(async () => {
    await startMcpServer();
  });

program
  .command("export")
  .description("Export project memory")
  .requiredOption("--project <projectId>", "Project ID")
  .requiredOption("--format <format>", "json | markdown | memory_md")
  .action((opts: { project: string; format: string }) => {
    const store = new MemoryStore();
    try {
      const format = toExportFormat(opts.format);
      const result = store.exportMemory(opts.project, format);
      process.stdout.write(`${result.content}\n`);
    } finally {
      store.close();
    }
  });

program
  .command("list")
  .description("List memories for a project")
  .requiredOption("--project <projectId>", "Project ID")
  .action((opts: { project: string }) => {
    const store = new MemoryStore();
    try {
      const memories = store.listProjectMemories(opts.project);
      process.stdout.write(`${JSON.stringify(memories, null, 2)}\n`);
    } finally {
      store.close();
    }
  });

program
  .command("import")
  .description("Import memories from a JSON or MEMORY.md file into a project")
  .requiredOption("--project <projectId>", "Project ID")
  .requiredOption("--file <path>", "Input file path")
  .option("--format <format>", "json | memory_md", "json")
  .action((opts: { project: string; file: string; format: string }) => {
    const store = new MemoryStore();
    try {
      const content = readFileSync(opts.file, "utf8");
      const result =
        opts.format === "memory_md"
          ? store.importFromMemoryMd(opts.project, content)
          : store.importFromJson(opts.project, content);
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } finally {
      store.close();
    }
  });

program
  .command("validate <memoryId>")
  .description("Validate a candidate memory")
  .requiredOption("--source <type>", "user|test|commit|pr|doc|manual")
  .option("--ref <reference>", "Validation reference")
  .option("--supersede <memoryId>", "Memory ID to supersede", collect, [] as string[])
  .action((memoryId: string, opts: { source: string; ref?: string; supersede: string[] }) => {
    const store = new MemoryStore();
    try {
      const result = store.validateMemory({
        memoryId,
        validationSource: {
          type: opts.source as "user" | "test" | "commit" | "pr" | "doc" | "manual",
          ref: opts.ref
        },
        supersedes: opts.supersede
      });
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } finally {
      store.close();
    }
  });

program
  .command("reject <memoryId>")
  .description("Reject candidate memory or deprecate existing memory")
  .requiredOption("--reason <reason>", "Reason for rejection/deprecation")
  .action((memoryId: string, opts: { reason: string }) => {
    const store = new MemoryStore();
    try {
      const result = store.rejectMemory({
        memoryId,
        reason: opts.reason
      });
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } finally {
      store.close();
    }
  });

program
  .command("compress")
  .description("Compress old validated memories into one compact validated memory")
  .requiredOption("--project <projectId>", "Project ID")
  .option("--older-than-days <days>", "Only compress memories older than this", "14")
  .option("--max-items <count>", "Maximum number of memories to compress", "10")
  .action((opts: { project: string; olderThanDays: string; maxItems: string }) => {
    const store = new MemoryStore();
    try {
      const result = store.compressMemory({
        projectId: opts.project,
        olderThanDays: Number(opts.olderThanDays),
        maxItems: Number(opts.maxItems)
      });
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } finally {
      store.close();
    }
  });

program
  .command("resolve")
  .description("Resolve contradictions through a chosen strategy")
  .requiredOption("--project <projectId>", "Project ID")
  .requiredOption("--statement <statement>", "Proposed decision statement")
  .requiredOption("--kind <kind>", "Memory kind")
  .requiredOption("--strategy <strategy>", "supersede_existing | keep_existing | create_candidate")
  .option("--tag <tag>", "Add tag", collect, [] as string[])
  .option("--rationale <rationale>", "Optional rationale")
  .action(
    (opts: {
      project: string;
      statement: string;
      kind: string;
      strategy: string;
      tag: string[];
      rationale?: string;
    }) => {
      const store = new MemoryStore();
      try {
        const result = store.resolveContradiction({
          projectId: opts.project,
          proposedStatement: opts.statement,
          kind: opts.kind as MemoryKind,
          strategy: opts.strategy as "supersede_existing" | "keep_existing" | "create_candidate",
          tags: opts.tag,
          rationale: opts.rationale
        });
        process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      } finally {
        store.close();
      }
    }
  );

program
  .command("review")
  .description("Interactive TUI review for pending candidate memories")
  .requiredOption("--project <projectId>", "Project ID")
  .action(async (opts: { project: string }) => {
    const store = new MemoryStore();
    const rl = createInterface({ input, output });
    try {
      const candidates = store.listCandidates(opts.project);
      if (candidates.length === 0) {
        output.write("No candidates to review.\n");
        return;
      }

      for (const memory of candidates) {
        output.write(`\n[${memory.id}] ${memory.statement}\n`);
        output.write(`Kind: ${memory.kind} | Tags: ${memory.tags.join(", ") || "none"}\n`);
        const answer = (await rl.question("Action? (v=validate, r=reject, s=skip): ")).trim().toLowerCase();
        if (answer === "v") {
          const source = (await rl.question("Validation source (user/test/commit/pr/doc/manual): ")).trim();
          const ref = (await rl.question("Validation ref (optional): ")).trim();
          const result = store.validateMemory({
            memoryId: memory.id,
            validationSource: {
              type: (source || "manual") as "user" | "test" | "commit" | "pr" | "doc" | "manual",
              ref: ref || undefined
            }
          });
          output.write(`Validated: ${result.memory.id}\n`);
          continue;
        }
        if (answer === "r") {
          const reason = (await rl.question("Rejection reason: ")).trim() || "Rejected in review";
          const result = store.rejectMemory({ memoryId: memory.id, reason });
          output.write(`Updated status: ${result.status}\n`);
        }
      }
    } finally {
      rl.close();
      store.close();
    }
  });

program.parseAsync(process.argv).catch((error) => {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  console.error(message);
  process.exit(1);
});

function collect(value: string, previous: string[]): string[] {
  previous.push(value);
  return previous;
}

function toExportFormat(inputFormat: string): "json" | "markdown" | "memory_md" {
  if (inputFormat === "markdown") {
    return "markdown";
  }
  if (inputFormat === "memory_md") {
    return "memory_md";
  }
  return "json";
}
