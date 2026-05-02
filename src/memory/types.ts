export type MemoryStatus = "candidate" | "validated" | "rejected" | "deprecated";

export type MemoryKind =
  | "architecture"
  | "naming"
  | "behavior"
  | "constraint"
  | "dependency"
  | "workflow"
  | "security"
  | "testing"
  | "deployment"
  | "other";

export type MemorySourceType =
  | "user"
  | "test"
  | "commit"
  | "pr"
  | "doc"
  | "manual"
  | "assistant_candidate";

export type MemoryScope = {
  workspace?: string;
  repo?: string;
  branch?: string;
  agent?: string;
  channel?: string;
};

export type MemorySource = {
  type: MemorySourceType;
  ref?: string;
  capturedAt: string;
};

export type MemoryRecord = {
  id: string;
  projectId: string;
  repoPath?: string;
  sessionId?: string;
  scope: MemoryScope;
  kind: MemoryKind;
  statement: string;
  rationale?: string;
  source: MemorySource;
  status: MemoryStatus;
  confidence: number;
  embedding?: number[];
  compressedFrom: string[];
  supersedes: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

export type ValidationSource = {
  type: Exclude<MemorySourceType, "assistant_candidate">;
  ref?: string;
};

export type CaptureCandidateInput = {
  projectId: string;
  statement: string;
  kind: MemoryKind;
  rationale?: string;
  scope?: MemoryScope;
  tags?: string[];
  sourceRef?: string;
  repoPath?: string;
  sessionId?: string;
};

export type ValidateMemoryInput = {
  memoryId: string;
  validationSource: ValidationSource;
  supersedes?: string[];
};

export type RetrieveInput = {
  projectId: string;
  query: string;
  scope?: MemoryScope;
  k?: number;
  useEmbeddings?: boolean;
};

export type RejectInput = {
  memoryId: string;
  reason: string;
};

export type CheckContradictionsInput = {
  projectId: string;
  statement: string;
  scope?: MemoryScope;
};

export type CompressionInput = {
  projectId: string;
  olderThanDays?: number;
  maxItems?: number;
  scope?: MemoryScope;
};

export type ResolveContradictionInput = {
  projectId: string;
  proposedStatement: string;
  kind: MemoryKind;
  strategy: "supersede_existing" | "keep_existing" | "create_candidate";
  conflictIds?: string[];
  scope?: MemoryScope;
  rationale?: string;
  tags?: string[];
};

export type RetrieveResultItem = {
  id: string;
  statement: string;
  kind: MemoryKind;
  tags: string[];
  sourceRef?: string;
  sourceType: MemorySourceType;
  updatedAt: string;
  score: number;
  contradictionNotes: string[];
};

export type Contradiction = {
  memoryId: string;
  reason: string;
  conflictingStatement: string;
};
