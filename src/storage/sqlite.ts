import Database from "better-sqlite3";
import { ensureParentDir, resolveDbPath } from "./filesystem.js";
import type { MemoryRecord, MemoryStatus } from "../memory/types.js";

type MemoryRow = {
  id: string;
  project_id: string;
  repo_path: string | null;
  session_id: string | null;
  scope_json: string;
  kind: string;
  statement: string;
  rationale: string | null;
  source_json: string;
  status: string;
  confidence: number;
  embedding_json: string | null;
  compressed_from_json: string;
  supersedes_json: string;
  tags_json: string;
  created_at: string;
  updated_at: string;
};

export class SqliteStorage {
  private readonly db: Database.Database;

  constructor(dbPath?: string) {
    const finalPath = dbPath ?? resolveDbPath();
    ensureParentDir(finalPath);
    this.db = new Database(finalPath);
    this.db.pragma("journal_mode = WAL");
    this.migrate();
  }

  migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        repo_path TEXT,
        session_id TEXT,
        scope_json TEXT NOT NULL,
        kind TEXT NOT NULL,
        statement TEXT NOT NULL,
        rationale TEXT,
        source_json TEXT NOT NULL,
        status TEXT NOT NULL,
        confidence REAL NOT NULL,
        embedding_json TEXT,
        compressed_from_json TEXT NOT NULL DEFAULT '[]',
        supersedes_json TEXT NOT NULL,
        tags_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_memories_project_status ON memories(project_id, status);
      CREATE INDEX IF NOT EXISTS idx_memories_project_kind ON memories(project_id, kind);
    `);

    this.ensureColumn("embedding_json", "ALTER TABLE memories ADD COLUMN embedding_json TEXT");
    this.ensureColumn(
      "compressed_from_json",
      "ALTER TABLE memories ADD COLUMN compressed_from_json TEXT NOT NULL DEFAULT '[]'"
    );
  }

  insert(memory: MemoryRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO memories (
        id, project_id, repo_path, session_id, scope_json, kind, statement, rationale,
        source_json, status, confidence, embedding_json, compressed_from_json, supersedes_json, tags_json, created_at, updated_at
      ) VALUES (
        @id, @project_id, @repo_path, @session_id, @scope_json, @kind, @statement, @rationale,
        @source_json, @status, @confidence, @embedding_json, @compressed_from_json, @supersedes_json, @tags_json, @created_at, @updated_at
      )
    `);

    stmt.run(this.toRow(memory));
  }

  update(memory: MemoryRecord): void {
    const stmt = this.db.prepare(`
      UPDATE memories
      SET
        project_id = @project_id,
        repo_path = @repo_path,
        session_id = @session_id,
        scope_json = @scope_json,
        kind = @kind,
        statement = @statement,
        rationale = @rationale,
        source_json = @source_json,
        status = @status,
        confidence = @confidence,
        embedding_json = @embedding_json,
        compressed_from_json = @compressed_from_json,
        supersedes_json = @supersedes_json,
        tags_json = @tags_json,
        created_at = @created_at,
        updated_at = @updated_at
      WHERE id = @id
    `);

    stmt.run(this.toRow(memory));
  }

  getById(id: string): MemoryRecord | null {
    const stmt = this.db.prepare("SELECT * FROM memories WHERE id = ?");
    const row = stmt.get(id) as MemoryRow | undefined;
    if (!row) {
      return null;
    }
    return this.fromRow(row);
  }

  listByProject(projectId: string): MemoryRecord[] {
    const stmt = this.db.prepare("SELECT * FROM memories WHERE project_id = ? ORDER BY updated_at DESC");
    const rows = stmt.all(projectId) as MemoryRow[];
    return rows.map((row) => this.fromRow(row));
  }

  listByProjectAndStatus(projectId: string, status: MemoryStatus): MemoryRecord[] {
    const stmt = this.db.prepare(
      "SELECT * FROM memories WHERE project_id = ? AND status = ? ORDER BY updated_at DESC"
    );
    const rows = stmt.all(projectId, status) as MemoryRow[];
    return rows.map((row) => this.fromRow(row));
  }

  close(): void {
    this.db.close();
  }

  private ensureColumn(name: string, alterSql: string): void {
    const info = this.db.prepare("PRAGMA table_info(memories)").all() as Array<{ name: string }>;
    if (info.some((col) => col.name === name)) {
      return;
    }
    this.db.exec(alterSql);
  }

  private toRow(memory: MemoryRecord): Record<string, unknown> {
    return {
      id: memory.id,
      project_id: memory.projectId,
      repo_path: memory.repoPath ?? null,
      session_id: memory.sessionId ?? null,
      scope_json: JSON.stringify(memory.scope ?? {}),
      kind: memory.kind,
      statement: memory.statement,
      rationale: memory.rationale ?? null,
      source_json: JSON.stringify(memory.source),
      status: memory.status,
      confidence: memory.confidence,
      embedding_json: memory.embedding ? JSON.stringify(memory.embedding) : null,
      compressed_from_json: JSON.stringify(memory.compressedFrom ?? []),
      supersedes_json: JSON.stringify(memory.supersedes ?? []),
      tags_json: JSON.stringify(memory.tags ?? []),
      created_at: memory.createdAt,
      updated_at: memory.updatedAt
    };
  }

  private fromRow(row: MemoryRow): MemoryRecord {
    return {
      id: row.id,
      projectId: row.project_id,
      repoPath: row.repo_path ?? undefined,
      sessionId: row.session_id ?? undefined,
      scope: JSON.parse(row.scope_json),
      kind: row.kind as MemoryRecord["kind"],
      statement: row.statement,
      rationale: row.rationale ?? undefined,
      source: JSON.parse(row.source_json),
      status: row.status as MemoryStatus,
      confidence: row.confidence,
      embedding: row.embedding_json ? JSON.parse(row.embedding_json) : undefined,
      compressedFrom: JSON.parse(row.compressed_from_json),
      supersedes: JSON.parse(row.supersedes_json),
      tags: JSON.parse(row.tags_json),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
