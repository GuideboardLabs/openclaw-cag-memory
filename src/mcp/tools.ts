import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { ZodError } from "zod";
import { MemoryStore } from "../memory/store.js";
import { ensureParentDir } from "../storage/filesystem.js";
import {
  compressMemorySchema,
  captureCandidateSchema,
  checkContradictionsSchema,
  exportMemorySchema,
  importMemorySchema,
  listCandidatesSchema,
  rejectMemorySchema,
  resolveContradictionSchema,
  retrieveSchema,
  validateMemorySchema
} from "./schemas.js";

type ToolTextResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};

function textResult(payload: unknown): ToolTextResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(payload, null, 2)
      }
    ]
  };
}

function errorResult(error: unknown): ToolTextResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({ error: message }, null, 2)
      }
    ],
    isError: true
  };
}

function logToolCall(tool: string, args: Record<string, unknown>): void {
  try {
    const path = join(homedir(), ".openclaw", "uncagd-memory", "tool-calls.log");
    ensureParentDir(path);
    const safeArgs = {
      projectId: typeof args.projectId === "string" ? args.projectId : undefined,
      memoryId: typeof args.memoryId === "string" ? args.memoryId : undefined,
      format: typeof args.format === "string" ? args.format : undefined
    };
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      tool,
      args: safeArgs
    });
    appendFileSync(path, `${line}\n`, { encoding: "utf8" });
  } catch {
    // Logging must never break tool execution.
  }
}

export function registerTools(server: McpServer, store: MemoryStore): void {
  server.tool(
    "cag.capture_candidate",
    "Create a non-durable project decision memory candidate",
    captureCandidateSchema.shape,
    async (args) => {
      logToolCall("cag.capture_candidate", args as Record<string, unknown>);
      try {
        const input = captureCandidateSchema.parse(args);
        const result = store.captureCandidate(input);
        return textResult({
          memoryId: result.memory.id,
          status: result.memory.status,
          conflicts: result.conflicts
        });
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );

  server.tool(
    "cag.validate_memory",
    "Promote a candidate memory to validated durable decision memory",
    validateMemorySchema.shape,
    async (args) => {
      logToolCall("cag.validate_memory", args as Record<string, unknown>);
      try {
        const input = validateMemorySchema.parse(args);
        const result = store.validateMemory(input);
        return textResult({
          memoryId: result.memory.id,
          status: result.memory.status,
          conflictsResolved: result.conflictsResolved
        });
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );

  server.tool(
    "cag.retrieve",
    "Retrieve top validated memories relevant to the current task",
    retrieveSchema.shape,
    async (args) => {
      logToolCall("cag.retrieve", args as Record<string, unknown>);
      try {
        const input = retrieveSchema.parse(args);
        const result = store.retrieve(input);
        return textResult({
          count: result.length,
          items: result
        });
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );

  server.tool(
    "cag.list_candidates",
    "List candidate memories pending validation",
    listCandidatesSchema.shape,
    async (args) => {
      logToolCall("cag.list_candidates", args as Record<string, unknown>);
      try {
        const input = listCandidatesSchema.parse(args);
        const result = store.listCandidates(input.projectId, input.scope);
        return textResult({
          count: result.length,
          candidates: result
        });
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );

  server.tool(
    "cag.reject_memory",
    "Reject a candidate memory or deprecate an obsolete memory",
    rejectMemorySchema.shape,
    async (args) => {
      logToolCall("cag.reject_memory", args as Record<string, unknown>);
      try {
        const input = rejectMemorySchema.parse(args);
        const result = store.rejectMemory(input);
        return textResult({
          memoryId: result.id,
          status: result.status,
          updatedAt: result.updatedAt
        });
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );

  server.tool(
    "cag.check_contradictions",
    "Check whether a proposed decision conflicts with validated memories",
    checkContradictionsSchema.shape,
    async (args) => {
      logToolCall("cag.check_contradictions", args as Record<string, unknown>);
      try {
        const input = checkContradictionsSchema.parse(args);
        const result = store.checkContradictions(input);
        return textResult({
          conflictCount: result.length,
          conflicts: result
        });
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );

  server.tool(
    "cag.export_memory",
    "Export project memory as json or markdown",
    exportMemorySchema.shape,
    async (args) => {
      logToolCall("cag.export_memory", args as Record<string, unknown>);
      try {
        const input = exportMemorySchema.parse(args);
        const result = store.exportMemory(input.projectId, input.format);
        return textResult({
          format: result.format,
          content: result.content
        });
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );

  server.tool(
    "cag.import_memory",
    "Import project memory from json or memory_md",
    importMemorySchema.shape,
    async (args) => {
      logToolCall("cag.import_memory", args as Record<string, unknown>);
      try {
        const input = importMemorySchema.parse(args);
        const result =
          input.format === "json"
            ? store.importFromJson(input.projectId, input.content)
            : store.importFromMemoryMd(input.projectId, input.content);
        return textResult(result);
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );

  server.tool(
    "cag.compress_memory",
    "Compress older validated memories into a compact validated summary memory",
    compressMemorySchema.shape,
    async (args) => {
      logToolCall("cag.compress_memory", args as Record<string, unknown>);
      try {
        const input = compressMemorySchema.parse(args);
        const result = store.compressMemory(input);
        return textResult(result);
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );

  server.tool(
    "cag.resolve_contradiction",
    "Resolve contradictions using structured strategy options",
    resolveContradictionSchema.shape,
    async (args) => {
      logToolCall("cag.resolve_contradiction", args as Record<string, unknown>);
      try {
        const input = resolveContradictionSchema.parse(args);
        const result = store.resolveContradiction(input);
        return textResult(result);
      } catch (error) {
        if (error instanceof ZodError) {
          return errorResult(error.issues);
        }
        return errorResult(error);
      }
    }
  );
}
