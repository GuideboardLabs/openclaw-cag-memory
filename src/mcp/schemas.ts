import { z } from "zod";

export const scopeSchema = z
  .object({
    workspace: z.string().min(1).optional(),
    repo: z.string().min(1).optional(),
    branch: z.string().min(1).optional(),
    agent: z.string().min(1).optional(),
    channel: z.string().min(1).optional()
  })
  .optional();

export const memoryKindSchema = z.enum([
  "architecture",
  "naming",
  "behavior",
  "constraint",
  "dependency",
  "workflow",
  "security",
  "testing",
  "deployment",
  "other"
]);

export const captureCandidateSchema = z.object({
  projectId: z.string().min(1),
  statement: z.string().min(1),
  kind: memoryKindSchema,
  rationale: z.string().optional(),
  scope: scopeSchema,
  tags: z.array(z.string()).default([]),
  sourceRef: z.string().optional(),
  repoPath: z.string().optional(),
  sessionId: z.string().optional()
});

export const validateMemorySchema = z.object({
  memoryId: z.string().min(1),
  validationSource: z.object({
    type: z.enum(["user", "test", "commit", "pr", "doc", "manual"]),
    ref: z.string().optional()
  }),
  supersedes: z.array(z.string()).optional()
});

export const retrieveSchema = z.object({
  projectId: z.string().min(1),
  query: z.string().min(1),
  scope: scopeSchema,
  k: z.number().int().min(1).max(8).default(5),
  useEmbeddings: z.boolean().optional()
});

export const listCandidatesSchema = z.object({
  projectId: z.string().min(1),
  scope: scopeSchema
});

export const rejectMemorySchema = z.object({
  memoryId: z.string().min(1),
  reason: z.string().min(1)
});

export const checkContradictionsSchema = z.object({
  projectId: z.string().min(1),
  statement: z.string().min(1),
  scope: scopeSchema
});

export const exportMemorySchema = z.object({
  projectId: z.string().min(1),
  format: z.enum(["json", "markdown", "memory_md"])
});

export const importMemorySchema = z.object({
  projectId: z.string().min(1),
  format: z.enum(["json", "memory_md"]),
  content: z.string().min(1)
});

export const compressMemorySchema = z.object({
  projectId: z.string().min(1),
  olderThanDays: z.number().int().min(0).optional(),
  maxItems: z.number().int().min(2).max(30).optional(),
  scope: scopeSchema
});

export const resolveContradictionSchema = z.object({
  projectId: z.string().min(1),
  proposedStatement: z.string().min(1),
  kind: memoryKindSchema,
  strategy: z.enum(["supersede_existing", "keep_existing", "create_candidate"]),
  conflictIds: z.array(z.string()).optional(),
  scope: scopeSchema,
  rationale: z.string().optional(),
  tags: z.array(z.string()).optional()
});
