import { execSync } from "node:child_process";

export type ValidationAdapterInput = {
  type: "user" | "test" | "commit" | "pr" | "doc" | "manual";
  ref?: string;
  repoPath?: string;
};

function run(cmd: string, cwd?: string): string {
  return execSync(cmd, {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8"
  }).trim();
}

export function verifyValidationSource(input: ValidationAdapterInput): {
  ok: boolean;
  reason?: string;
  evidence?: string;
} {
  switch (input.type) {
    case "user":
    case "manual":
      return { ok: true, evidence: input.ref ?? "interactive approval" };
    case "doc":
      return input.ref ? { ok: true, evidence: input.ref } : { ok: false, reason: "doc validation requires a ref" };
    case "pr": {
      if (!input.ref) {
        return { ok: false, reason: "pr validation requires a ref" };
      }
      const m = input.ref.match(/#?(\d+)/);
      if (!m) {
        return { ok: false, reason: "pr ref must include numeric id" };
      }
      return { ok: true, evidence: `pr:${m[1]}` };
    }
    case "commit": {
      if (!input.ref) {
        return { ok: false, reason: "commit validation requires a commit hash ref" };
      }
      if (!input.repoPath) {
        return { ok: false, reason: "commit validation requires repoPath" };
      }
      try {
        const out = run(`git -C ${shellEscape(input.repoPath)} rev-parse --verify ${shellEscape(input.ref)}^{commit}`);
        return { ok: true, evidence: out };
      } catch {
        return { ok: false, reason: `commit not found: ${input.ref}` };
      }
    }
    case "test": {
      if (!input.ref) {
        return { ok: false, reason: "test validation requires a command ref" };
      }
      if (!input.repoPath) {
        return { ok: false, reason: "test validation requires repoPath" };
      }
      try {
        run(input.ref, input.repoPath);
        return { ok: true, evidence: `test passed: ${input.ref}` };
      } catch {
        return { ok: false, reason: `test command failed: ${input.ref}` };
      }
    }
    default:
      return { ok: false, reason: "unsupported validation source" };
  }
}

function shellEscape(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}
