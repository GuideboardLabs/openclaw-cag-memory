import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { MemoryKind } from "./types.js";

export type ProjectManifestInfo = {
  manager?: "npm" | "pnpm" | "yarn" | "pip" | "poetry" | "uv" | "go" | "cargo";
  language?: "typescript" | "javascript" | "python" | "go" | "rust" | "unknown";
  defaultKind?: MemoryKind;
  tags: string[];
  evidence: string[];
};

function has(path: string): boolean {
  return existsSync(path);
}

export function detectProjectManifest(repoPath?: string): ProjectManifestInfo | null {
  if (!repoPath) {
    return null;
  }

  const info: ProjectManifestInfo = {
    tags: [],
    evidence: []
  };

  const packageJson = join(repoPath, "package.json");
  const pyprojectToml = join(repoPath, "pyproject.toml");
  const requirements = join(repoPath, "requirements.txt");
  const goMod = join(repoPath, "go.mod");
  const cargoToml = join(repoPath, "Cargo.toml");

  if (has(packageJson)) {
    info.evidence.push("package.json");
    info.manager = has(join(repoPath, "pnpm-lock.yaml"))
      ? "pnpm"
      : has(join(repoPath, "yarn.lock"))
        ? "yarn"
        : "npm";
    info.language = "typescript";
    info.tags.push("node", info.manager);
    try {
      const pkg = JSON.parse(readFileSync(packageJson, "utf8")) as { devDependencies?: Record<string, string> };
      if (!pkg.devDependencies?.typescript) {
        info.language = "javascript";
      }
    } catch {
      // ignore malformed package file
    }
  }

  if (has(pyprojectToml)) {
    info.evidence.push("pyproject.toml");
    info.manager = has(join(repoPath, "uv.lock")) ? "uv" : "poetry";
    info.language = "python";
    info.tags.push("python", info.manager);
  } else if (has(requirements)) {
    info.evidence.push("requirements.txt");
    info.manager = "pip";
    info.language = "python";
    info.tags.push("python", "pip");
  }

  if (has(goMod)) {
    info.evidence.push("go.mod");
    info.manager = "go";
    info.language = "go";
    info.tags.push("go");
  }

  if (has(cargoToml)) {
    info.evidence.push("Cargo.toml");
    info.manager = "cargo";
    info.language = "rust";
    info.tags.push("rust", "cargo");
  }

  info.defaultKind = "workflow";

  if (info.evidence.length === 0) {
    return null;
  }

  info.tags = [...new Set(info.tags)];
  return info;
}
